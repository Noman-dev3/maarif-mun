-- Allow the owner-managed secrets store to hold the SMTP app password.
-- SMTP credentials remain server-only; secret_status exposes only a masked presence indicator.

create or replace function public.secret_status() returns table(name text, is_set boolean, hint text, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select n.name, s.value is not null,
    case when s.value is null then null else '••••' || right(s.value, 4) end,
    s.updated_at
  from (values ('SMTP_PASSWORD'),('RESEND_API_KEY'),('TURNSTILE_SECRET')) n(name)
  left join public.secrets s on s.name = n.name
  where public.is_admin('admin');
$$;

create or replace function public.set_secret(p_name text, p_value text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin('owner') then raise exception 'not allowed'; end if;
  if p_name not in ('SMTP_PASSWORD','RESEND_API_KEY','TURNSTILE_SECRET') then raise exception 'unknown secret'; end if;
  if p_value is null or length(p_value) = 0 then
    delete from public.secrets where name = p_name;
  else
    insert into public.secrets(name, value, updated_at, updated_by)
    values (p_name, p_value, now(), auth.uid())
    on conflict (name) do update
      set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  end if;
  insert into public.audit_log(actor, actor_email, action, entity, entity_id)
  values (auth.uid(), auth.jwt()->>'email',
    case when p_value is null or p_value = '' then 'secret.removed' else 'secret.updated' end,
    'secret', p_name);
end $$;
