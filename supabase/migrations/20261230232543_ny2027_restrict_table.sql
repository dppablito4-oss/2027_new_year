-- Apply once the web client uses ny2027_read and ny2027_create.
alter table public.ny2027_dedications enable row level security;
revoke all on public.ny2027_dedications from public, anon, authenticated;
drop policy if exists ny2027_dedications_select_public on public.ny2027_dedications;
drop policy if exists ny2027_dedications_insert_public on public.ny2027_dedications;
-- Keep default-deny explicit even if future grants change.
drop policy if exists ny2027_rpc_only on public.ny2027_dedications;
create policy ny2027_rpc_only on public.ny2027_dedications as restrictive
  for all to anon, authenticated using (false) with check (false);
drop policy if exists ny2027_quota_internal on ny2027_private.quotas;
create policy ny2027_quota_internal on ny2027_private.quotas as restrictive
  for all to anon, authenticated using (false) with check (false);
notify pgrst, 'reload schema';
