-- Deploy before the new client. Anonymous recipients know one exact link.
create schema if not exists ny2027_private;
revoke all on schema ny2027_private from public;
grant usage on schema ny2027_private to anon, authenticated;

create table if not exists ny2027_private.quotas (
  bucket bytea primary key,
  expires_at timestamptz not null,
  hits integer not null
);
alter table ny2027_private.quotas enable row level security;
revoke all on ny2027_private.quotas from public, anon, authenticated;
create index if not exists ny2027_quota_expiry on ny2027_private.quotas (expires_at);

-- Best-effort abuse limits. Only retain a digest of the network key and scope.
create or replace function ny2027_private.consume(p_scope text, p_limit integer, p_window interval)
returns void language plpgsql set search_path = '' as $$
declare
  headers jsonb := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  visitor text := coalesce(auth.uid()::text, headers->>'cf-connecting-ip',
    nullif(split_part(headers->>'x-forwarded-for', ',', 1), ''), headers->>'x-real-ip');
  key_hash bytea;
begin
  if visitor is null then
    raise exception 'Falta identificar el origen de la solicitud';
  end if;
  key_hash := sha256(convert_to(p_scope || ':' || visitor, 'UTF8'));
  delete from ny2027_private.quotas where expires_at <= now();
  insert into ny2027_private.quotas as q (bucket, expires_at, hits)
  values (key_hash, now() + p_window, 1)
  on conflict (bucket) do update set hits = q.hits + 1 where q.hits < p_limit;
  if not found then
    raise sqlstate 'PT429' using message = 'Demasiadas solicitudes. Intenta de nuevo más tarde.';
  end if;
end;
$$;
revoke all on function ny2027_private.consume(text, integer, interval) from public, anon, authenticated;

-- These private routines deliberately mediate unauthenticated, link-based access.
create or replace function ny2027_private.read_card(p_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'slug', slug, 'recipient_name', recipient_name, 'sender_name', sender_name,
    'theme', theme, 'horizon', horizon, 'pre_greeting', pre_greeting,
    'unlock_at', unlock_at, 'server_now', now(), 'locked', unlock_at > now()
  ) || case when unlock_at <= now() then jsonb_build_object(
    'headline', headline, 'letter_body', letter_body, 'wishes', wishes, 'hearts', hearts
  ) else '{}'::jsonb end
  from public.ny2027_dedications where slug = lower(trim(p_slug));
$$;

create or replace function ny2027_private.create_card(p_card jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  new_slug text := p_card->>'slug';
  wishes_list jsonb := coalesce(p_card->'wishes', '[]'::jsonb);
begin
  if length(p_card::text) > 18000 or jsonb_typeof(wishes_list) <> 'array'
    or jsonb_array_length(wishes_list) > 10 or exists (
      select 1 from jsonb_array_elements(wishes_list) as w
      where jsonb_typeof(w) <> 'string' or length(w #>> '{}') not between 1 and 140
    ) then
    raise exception 'Revisa la carta y los deseos';
  end if;
  perform ny2027_private.consume('create', 30, interval '10 minutes');
  insert into public.ny2027_dedications (
    slug, recipient_name, sender_name, relationship, pre_greeting, headline,
    letter_body, wishes, theme, horizon, unlock_at
  ) values (
    new_slug, p_card->>'recipient_name', p_card->>'sender_name', p_card->>'relationship',
    p_card->>'pre_greeting', p_card->>'headline', p_card->>'letter_body', wishes_list,
    p_card->>'theme', p_card->>'horizon',
    case when p_card->'open_now' = 'true'::jsonb then now() else '2027-01-01 05:00:00+00'::timestamptz end
  );
  return jsonb_build_object('slug', new_slug);
end;
$$;

create or replace function ny2027_private.heart(p_slug text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  card_slug text := lower(trim(p_slug));
  total integer;
begin
  if not exists (select from public.ny2027_dedications where slug = card_slug and unlock_at <= now()) then
    raise exception 'Carta no disponible';
  end if;
  perform ny2027_private.consume('heart:' || card_slug, 5, interval '1 minute');
  update public.ny2027_dedications set hearts = hearts + 1
  where slug = card_slug and unlock_at <= now() returning hearts into total;
  return total;
end;
$$;

create or replace function public.ny2027_read(p_slug text)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select ny2027_private.read_card(p_slug); $$;

create or replace function public.ny2027_create(p_card jsonb)
returns jsonb language sql security invoker set search_path = ''
as $$ select ny2027_private.create_card(p_card); $$;

create or replace function public.ny2027_add_heart(p_slug text)
returns integer language sql security invoker set search_path = ''
as $$ select ny2027_private.heart(p_slug); $$;

revoke execute on function ny2027_private.read_card(text), ny2027_private.create_card(jsonb),
  ny2027_private.heart(text), public.ny2027_read(text), public.ny2027_create(jsonb),
  public.ny2027_add_heart(text) from public;
grant execute on function ny2027_private.read_card(text), ny2027_private.create_card(jsonb),
  ny2027_private.heart(text), public.ny2027_read(text), public.ny2027_create(jsonb),
  public.ny2027_add_heart(text) to anon, authenticated;
notify pgrst, 'reload schema';
