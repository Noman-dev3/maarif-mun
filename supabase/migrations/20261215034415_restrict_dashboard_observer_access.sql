-- This project is provisioned. No browser account may bootstrap ownership.
revoke all on function public.admin_setup_needed() from public, anon, authenticated;
create or replace function public.admin_setup_needed() returns boolean
language sql stable security invoker set search_path = '' as $$ select false $$;

-- Only the caller's own role is needed before MFA enrolment.
create or replace function public.my_admin_role() returns text
language sql stable security definer set search_path = '' as $$
  select a.role from public.admins a where a.user_id = auth.uid() and a.role in ('owner','admin')
$$;
create or replace function public.is_admin(min_role text default 'viewer') returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins a join auth.sessions s on s.user_id = a.user_id
    where a.user_id = auth.uid() and s.id::text = auth.jwt()->>'session_id'
      and (s.not_after is null or s.not_after > now())
      and auth.jwt()->>'aal' = 'aal2'
      and a.role in ('admin','owner')
      and (min_role in ('viewer','admin') or (min_role = 'owner' and a.role = 'owner'))
  )
$$;
revoke execute on function public.is_admin(text), public.my_admin_role(), public.secret_status(), public.set_secret(text,text) from public, anon;
grant execute on function public.is_admin(text), public.my_admin_role(), public.secret_status(), public.set_secret(text,text) to authenticated;
alter policy "admins read admins" on public.admins using ((select public.is_admin('admin')));
alter policy "admins read audit" on public.audit_log using ((select public.is_admin('admin')));
alter policy "admins read registrations" on public.registrations using ((select public.is_admin('admin')));
alter policy "admins read messages" on public.contact_messages using ((select public.is_admin('admin')));
alter policy "admins read proofs" on storage.objects using (bucket_id='payment-proofs' and (select public.is_admin('admin')));
alter policy "admins read private" on public.private_settings using ((select public.is_admin('owner')));
alter policy "admins edit private" on public.private_settings using ((select public.is_admin('owner'))) with check ((select public.is_admin('owner')));
drop policy if exists "public read overrides" on public.seat_overrides;
revoke all on public.admins, public.audit_log, public.registrations, public.contact_messages,
  public.seat_overrides, public.secrets, public.private_settings from anon, public;
revoke all on public.secrets from authenticated;
revoke all on public.registrations from authenticated;
grant select, delete on public.registrations to authenticated;
grant update (status, admin_notes, verified_at, verified_by, hold_expires_at) on public.registrations to authenticated;
revoke insert, update, delete, truncate, references, trigger on public.site_content, public.public_settings from anon;
grant select on public.site_content, public.public_settings to anon, authenticated;

-- Expose only committee availability. Observer references and staff notes stay private.
create or replace function public.seat_status() returns table(committee text, seat text, status text)
language sql stable security definer set search_path = '' as $$
  with claims as (
    select r.committee, r.seat, case when r.status = 'paid' then 'taken' else 'pending' end as status
    from public.registrations r
    where r.committee <> 'Observer' and (r.status in ('paid','proof_submitted')
       or (r.status = 'pending_payment' and (r.hold_expires_at is null or r.hold_expires_at > now()))))
  select coalesce(o.committee,c.committee), coalesce(o.seat,c.seat), coalesce(c.status,o.status)
  from claims c full outer join public.seat_overrides o on o.committee=c.committee and o.seat=c.seat
  where coalesce(c.status,o.status) <> 'available'
$$;
revoke execute on function public.seat_status() from public;
grant execute on function public.seat_status() to anon, authenticated;

-- API clients never need table maintenance permissions or any secret characters.
revoke truncate, references, trigger on public.admins, public.audit_log, public.site_content,
  public.public_settings, public.private_settings, public.contact_messages, public.seat_overrides from authenticated;
create or replace function public.secret_status() returns table(name text, is_set boolean, hint text, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select n.name, s.value is not null, case when s.value is not null then 'Configured'::text end, s.updated_at
  from (values ('SMTP_PASSWORD'),('RESEND_API_KEY'),('TURNSTILE_SECRET')) n(name)
  left join public.secrets s on s.name = n.name
  where public.is_admin('owner');
$$;
