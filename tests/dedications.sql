-- Run as postgres in SQL Editor, in one transaction, after both migrations.
begin;
set local request.headers = '{"x-forwarded-for":"192.0.2.1"}';
do $$
declare
  tag text := 'qa-' || replace(gen_random_uuid()::text, '-', '');
  test_card jsonb;
  locked_card jsonb;
begin
  test_card := jsonb_build_object(
    'slug', tag, 'recipient_name', 'QA', 'sender_name', 'QA', 'relationship', 'novios',
    'pre_greeting', 'Hola', 'headline', 'Fin', 'theme', 'electric', 'horizon', 'citadel',
    'letter_body', 'solo QA', 'wishes', jsonb_build_array('paz'), 'open_now', true
  );

  set local role anon;
  perform public.ny2027_create(test_card);
  if public.ny2027_read(tag)->>'letter_body' is distinct from 'solo QA' then
    raise exception 'Open letter not readable';
  end if;
  for i in 1..5 loop
    if public.ny2027_add_heart(tag) is distinct from i then
      raise exception 'Wrong heart count';
    end if;
  end loop;
  begin
    perform public.ny2027_add_heart(tag);
    raise exception 'Heart quota failed';
  exception when sqlstate 'PT429' then null;
  end;

  reset role;
  update public.ny2027_dedications set unlock_at = now() + interval '1 day' where slug = tag;
  set local role anon;
  locked_card := public.ny2027_read(tag);
  if locked_card->>'locked' is distinct from 'true'
    or locked_card ?| array['letter_body', 'headline', 'wishes', 'hearts'] then
    raise exception 'Premature disclosure';
  end if;
  if has_table_privilege('anon', 'public.ny2027_dedications', 'select,insert,update,delete')
    or has_table_privilege('authenticated', 'public.ny2027_dedications', 'select,insert,update,delete') then
    raise exception 'Unexpected direct access';
  end if;
  reset role;
end $$;
rollback;
