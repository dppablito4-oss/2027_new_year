-- Avoid global lock contention in quota checks and explicitly allow ny2027_add_heart through the beta gate.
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
  insert into ny2027_private.quotas as q (bucket, expires_at, hits)
  values (key_hash, now() + p_window, 1)
  on conflict (bucket) do update
    set hits = case when q.expires_at <= now() then 1 else q.hits + 1 end,
        expires_at = case when q.expires_at <= now() then now() + p_window else q.expires_at end
    where q.expires_at <= now() or q.hits < p_limit;
  if not found then
    raise sqlstate 'PT429' using message = 'Demasiadas solicitudes. Intenta de nuevo más tarde.';
  end if;
  delete from ny2027_private.quotas
  where bucket in (
    select bucket
    from ny2027_private.quotas
    where expires_at <= now()
    order by expires_at
    limit 32
    for update skip locked
  );
end;
$$;
revoke all on function ny2027_private.consume(text, integer, interval) from public, anon, authenticated;

do $migration$
begin
  if to_regprocedure('public.check_beta_request()') is not null
    and to_regprocedure('fontex_beta.check_request()') is not null then
    create or replace function public.check_beta_request()
    returns void
    language plpgsql
    security invoker
    set search_path = ''
    as $function$
    begin
      if current_setting('request.method', true) = 'POST'
        and ltrim(current_setting('request.path', true), '/') in (
          'rpc/ny2027_create',
          'rpc/ny2027_read',
          'rpc/ny2027_add_heart'
        ) then
        return;
      end if;

      perform fontex_beta.check_request();
    end;
    $function$;
  end if;
end;
$migration$;

notify pgrst, 'reload schema';
