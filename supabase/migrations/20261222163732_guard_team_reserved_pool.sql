create function public.guard_team_reserved_pool() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if jsonb_typeof(new.delegation->'members') is distinct from 'array' then
    raise exception 'seat unavailable for delegation';
  end if;
  if jsonb_array_length(new.delegation->'members') <> 7 or exists (
    select 1 from jsonb_array_elements(new.delegation->'members') m
    where not exists (
      select 1 from public.site_content sc
      cross join lateral jsonb_array_elements(sc.data->'committees') c
      cross join lateral jsonb_array_elements(c->'seats') s
      where sc.id='main' and c->>'id'=m->>'committee'
        and s->>'name'=m->>'seat' and s->>'delegationOnly'='true'
    )
  ) then raise exception 'seat unavailable for delegation'; end if;
  return new;
end $$;
revoke execute on function public.guard_team_reserved_pool() from public, anon, authenticated;
create trigger guard_team_reserved_pool before insert on public.registrations
for each row when (new.delegation is not null)
execute function public.guard_team_reserved_pool();