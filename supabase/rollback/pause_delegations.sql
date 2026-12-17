-- Emergency stop. Existing payments and all ledger rows remain intact.
begin;
create or replace function public.pause_delegations() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Delegation registration paused'; end $$;
revoke all on function public.pause_delegations() from public, anon, authenticated;
create or replace trigger pause_delegations before insert on public.registrations
 for each row when (new.delegation is not null) execute function public.pause_delegations();
commit;
-- To resume after validation, drop trigger pause_delegations on public.registrations.
