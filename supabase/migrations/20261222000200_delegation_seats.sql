-- Only new individual registrations are subject to delegation reservations.
create function public.guard_delegation_seats() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.site_content sc
    cross join lateral jsonb_array_elements(sc.data->'committees') c
    cross join lateral jsonb_array_elements(c->'seats') s
    where sc.id='main' and c->>'id'=new.committee
      and s->>'name'=new.seat and s->>'delegationOnly'='true'
  ) then
    raise exception 'seat unavailable for individual registration';
  end if;
  return new;
end $$;
revoke execute on function public.guard_delegation_seats() from public, anon, authenticated;
create trigger guard_delegation_seats before insert on public.registrations
for each row when (new.delegation is null and new.committee <> 'Observer')
execute function public.guard_delegation_seats();
