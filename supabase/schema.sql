-- MAARIF MUN — database schema (reference copy of the live Supabase project "maarif-mun").
-- The live project already has all of this. Use this file only to rebuild on a NEW Supabase project:
-- run it in the SQL editor, then load seed-content.json into site_content (see README → "Rebuilding the backend").

-- ───────── tables
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade, email text not null, name text, role text not null default 'admin' check (role in ('owner','admin','viewer')), created_at timestamptz not null default now());
create table public.site_content (id text primary key default 'main', data jsonb not null default '{}', updated_at timestamptz not null default now(), updated_by uuid);
create table public.public_settings (id text primary key default 'main', data jsonb not null default '{}', updated_at timestamptz not null default now(), updated_by uuid);
create table public.private_settings (id text primary key default 'main', data jsonb not null default '{}', updated_at timestamptz not null default now(), updated_by uuid);
create table public.secrets (name text primary key, value text not null, updated_at timestamptz not null default now(), updated_by uuid);
create table public.registrations (
  id uuid primary key default gen_random_uuid(), ref text not null unique,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  age smallint check (age between 1 and 120),
  full_name text not null check (char_length(full_name) between 2 and 120), email text not null check (char_length(email) <= 254),
  maarif_student_number varchar(64),
  whatsapp text not null check (char_length(whatsapp) <= 32), institution text not null check (char_length(institution) <= 160),
  policies_accepted_at timestamptz, policy_version text, accepted_policies jsonb,
  category text not null, reg_type text not null, committee text not null, seat text not null,
  experience text check (char_length(experience) <= 2000),
  status text not null default 'pending_payment' check (status in ('pending_payment','proof_submitted','paid','rejected','expired','cancelled')),
  hold_expires_at timestamptz, amount numeric, currency text default 'PKR', access_token_hash text not null, resend_token_hash text,
  proof_path text, proof_submitted_at timestamptz, payment_note text, verified_at timestamptz, verified_by uuid,
  confirmation_source text check (confirmation_source in ('cash','whatsapp','upload')),
  admin_notes text, ip_hash text, email_log jsonb not null default '[]');
create table public.seat_overrides (committee text not null, seat text not null, status text not null check (status in ('available','pending','taken')), note text, updated_at timestamptz not null default now(), updated_by uuid, primary key (committee, seat));
create table public.audit_log (id bigint generated always as identity primary key, at timestamptz not null default now(), actor uuid, actor_email text, action text not null, entity text not null, entity_id text, details jsonb);
create table public.contact_messages (id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), name text not null check (char_length(name) between 2 and 120), email text not null check (char_length(email) <= 254), school text check (char_length(school) <= 160), topic text check (char_length(topic) <= 80), message text not null check (char_length(message) between 10 and 4000), status text not null default 'new' check (status in ('new','read','archived')), ip_hash text);

create index registrations_created on public.registrations (created_at desc);
create index registrations_status on public.registrations (status);
create index registrations_ip on public.registrations (ip_hash, created_at);
create index audit_log_at on public.audit_log (at desc);
create index contact_messages_created on public.contact_messages (created_at desc);
-- one active claim per seat: makes double-booking impossible
create unique index registrations_active_seat on public.registrations (committee, seat) where status in ('pending_payment','proof_submitted','paid');

alter table public.admins enable row level security;
alter table public.site_content enable row level security;
alter table public.public_settings enable row level security;
alter table public.private_settings enable row level security;
alter table public.secrets enable row level security;          -- no policies on purpose: only edge functions (service role) read it
alter table public.registrations enable row level security;
alter table public.seat_overrides enable row level security;
alter table public.audit_log enable row level security;
alter table public.contact_messages enable row level security;

-- ───────── functions
create or replace function public.is_admin(min_role text default 'viewer') returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid()
    and coalesce(auth.jwt()->>'aal','') = 'aal2'   -- two-step verification required for all data access
    and (case a.role when 'owner' then 3 when 'admin' then 2 else 1 end) >= (case min_role when 'owner' then 3 when 'admin' then 2 else 1 end));
$$;
create or replace function public.my_admin_role() returns text language sql stable security definer set search_path = public as $$
  select role from public.admins where user_id = auth.uid(); $$;
create or replace function public.admin_setup_needed() returns boolean language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.admins); $$;
create or replace function public.expire_holds() returns integer language plpgsql security definer set search_path = public as $$
declare n integer; begin
  update public.registrations set status = 'expired', updated_at = now()
  where status = 'pending_payment' and hold_expires_at is not null and hold_expires_at < now();
  get diagnostics n = row_count; return n; end $$;
create or replace function public.seat_status() returns table(committee text, seat text, status text)
language sql stable security definer set search_path = public as $$
  with claims as (
    select r.committee, r.seat, case when r.status = 'paid' then 'taken' else 'pending' end as status
    from public.registrations r
    where r.status = 'paid' or r.status = 'proof_submitted'
       or (r.status = 'pending_payment' and (r.hold_expires_at is null or r.hold_expires_at > now())))
  select coalesce(o.committee, c.committee), coalesce(o.seat, c.seat), coalesce(o.status, c.status)
  from claims c full outer join public.seat_overrides o on o.committee = c.committee and o.seat = c.seat
  where coalesce(o.status, c.status) <> 'available';
$$;
create or replace function public.secret_status() returns table(name text, is_set boolean, hint text, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select n.name, s.value is not null, case when s.value is null then null else '••••' || right(s.value, 4) end, s.updated_at
  from (values ('SMTP_PASSWORD'),('RESEND_API_KEY'),('TURNSTILE_SECRET')) n(name) left join public.secrets s on s.name = n.name
  where public.is_admin('admin');
$$;
create or replace function public.set_secret(p_name text, p_value text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin('owner') then raise exception 'not allowed'; end if;
  if p_name not in ('SMTP_PASSWORD','RESEND_API_KEY','TURNSTILE_SECRET') then raise exception 'unknown secret'; end if;
  if p_value is null or length(p_value) = 0 then delete from public.secrets where name = p_name;
  else insert into public.secrets(name, value, updated_at, updated_by) values (p_name, p_value, now(), auth.uid())
       on conflict (name) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid(); end if;
  insert into public.audit_log(actor, actor_email, action, entity, entity_id)
    values (auth.uid(), auth.jwt()->>'email', case when p_value is null or p_value = '' then 'secret.removed' else 'secret.updated' end, 'secret', p_name);
end $$;
create or replace function public.tg_audit() returns trigger language plpgsql security definer set search_path = public as $$
declare d jsonb; j jsonb;
begin
  if tg_table_name = 'registrations' then
    if new.status is distinct from old.status then
      d := jsonb_build_object('from', old.status, 'to', new.status, 'ref', new.ref, 'seat', new.committee || ' · ' || new.seat);
      insert into public.audit_log(actor, actor_email, action, entity, entity_id, details)
        values (auth.uid(), auth.jwt()->>'email', 'registration.status', 'registration', new.ref, d);
    elsif new.admin_notes is distinct from old.admin_notes then
      insert into public.audit_log(actor, actor_email, action, entity, entity_id)
        values (auth.uid(), auth.jwt()->>'email', 'registration.notes', 'registration', new.ref);
    end if;
    new.updated_at := now(); return new;
  end if;
  if auth.uid() is not null then
    j := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
    insert into public.audit_log(actor, actor_email, action, entity, entity_id)
      values (auth.uid(), auth.jwt()->>'email', tg_table_name || '.' || lower(tg_op), tg_table_name,
              coalesce(j->>'id', (j->>'committee') || ' · ' || (j->>'seat')));
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if tg_table_name in ('site_content','public_settings','private_settings','seat_overrides') then
    new.updated_at := now(); new.updated_by := auth.uid(); end if;
  return new;
end $$;

revoke execute on function public.is_admin(text), public.my_admin_role(), public.set_secret(text, text), public.secret_status() from anon;
revoke execute on function public.expire_holds(), public.tg_audit() from public, anon, authenticated;

create trigger audit_registrations before update on public.registrations for each row execute function tg_audit();
create trigger audit_content before update on public.site_content for each row execute function tg_audit();
create trigger audit_public_settings before update on public.public_settings for each row execute function tg_audit();
create trigger audit_private_settings before update on public.private_settings for each row execute function tg_audit();
create trigger audit_seats before insert or delete or update on public.seat_overrides for each row execute function tg_audit();

-- ───────── policies
create policy "admins read admins" on public.admins for select to authenticated using (is_admin('viewer'));
create policy "public read content" on public.site_content for select to anon, authenticated using (true);
create policy "admins edit content" on public.site_content for update to authenticated using (is_admin('admin')) with check (is_admin('admin'));
create policy "public read settings" on public.public_settings for select to anon, authenticated using (true);
create policy "admins edit settings" on public.public_settings for update to authenticated using (is_admin('admin')) with check (is_admin('admin'));
create policy "admins read private" on public.private_settings for select to authenticated using (is_admin('admin'));
create policy "admins edit private" on public.private_settings for update to authenticated using (is_admin('admin')) with check (is_admin('admin'));
create policy "admins read registrations" on public.registrations for select to authenticated using (is_admin('viewer'));
create policy "admins edit registrations" on public.registrations for update to authenticated using (is_admin('admin')) with check (is_admin('admin'));
create policy "owners delete registrations" on public.registrations for delete to authenticated using (is_admin('owner'));
create policy "public read overrides" on public.seat_overrides for select to anon, authenticated using (true);
create policy "admins write overrides" on public.seat_overrides for all to authenticated using (is_admin('admin')) with check (is_admin('admin'));
create policy "admins read audit" on public.audit_log for select to authenticated using (is_admin('viewer'));
create policy "admins read messages" on public.contact_messages for select to authenticated using (is_admin('viewer'));
create policy "admins update messages" on public.contact_messages for update to authenticated using (is_admin('admin')) with check (is_admin('admin'));

-- ───────── storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('site', 'site', true, 5242880, array['image/png','image/jpeg','image/webp','image/svg+xml','image/gif','application/pdf']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/png','image/jpeg','image/webp','application/pdf'])
on conflict (id) do nothing;
create policy "admins upload site files" on storage.objects for insert to authenticated with check (bucket_id = 'site' and is_admin('admin'));
create policy "admins update site files" on storage.objects for update to authenticated using (bucket_id = 'site' and is_admin('admin'));
create policy "admins delete site files" on storage.objects for delete to authenticated using (bucket_id = 'site' and is_admin('admin'));
create policy "admins read proofs" on storage.objects for select to authenticated using (bucket_id = 'payment-proofs' and is_admin('viewer'));
create policy "owners delete proofs" on storage.objects for delete to authenticated using (bucket_id = 'payment-proofs' and is_admin('owner'));

-- ───────── realtime (live dashboard)
alter publication supabase_realtime add table public.registrations, public.contact_messages;

-- ───────── default rows (settings are then edited from the dashboard)
insert into public.site_content (id) values ('main') on conflict do nothing;
insert into public.public_settings (id, data) values ('main', '{"registrationOpen": true, "holdHours": 48, "currency": "PKR", "fees": {}, "qrUrl": "", "accounts": [], "instructions": ""}') on conflict do nothing;
insert into public.private_settings (id, data) values ('main', '{"adminRecipients": [], "fromName": "MAARIF MUN", "fromEmail": "iq.maarifmun@gmail.com", "replyTo": "iq.maarifmun@gmail.com", "smtpHost": "smtp.gmail.com", "smtpPort": 465, "smtpUsername": "iq.maarifmun@gmail.com", "notify": {"newRegistration": true, "proofSubmitted": true}, "templates": {}}') on conflict do nothing;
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
grant update (status, admin_notes, verified_at, verified_by, confirmation_source, hold_expires_at) on public.registrations to authenticated;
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

-- Apply the email verification migration (20261216120000) followed by 20261216130000_shared_family_email.sql.
