-- Apply once the web client uses ny2027_read and ny2027_create.
alter table public.ny2027_dedications enable row level security;
revoke all on public.ny2027_dedications from public, anon, authenticated;
drop policy if exists ny2027_dedications_select_public on public.ny2027_dedications;
drop policy if exists ny2027_dedications_insert_public on public.ny2027_dedications;
notify pgrst, 'reload schema';
