-- Allow public dedication RPCs through the shared app's PostgREST hook.
-- Copies without the Fontex beta hook already use the RPC grants directly.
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
          'rpc/ny2027_read'
        ) then
        return;
      end if;

      perform fontex_beta.check_request();
    end;
    $function$;
  end if;
end;
$migration$;
