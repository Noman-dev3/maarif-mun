-- Run this BEFORE deploying the register, contact and admin functions. Safe to run twice.
begin;

-- ───────── one active registration per inbox
-- email_key is the normalised address (Gmail dots and +tags removed), written by the register function.
alter table public.registrations add column if not exists email_key text;

-- Existing rows: only the strongest, then oldest, active registration of each address claims the key,
-- so duplicates that are already in the table do not block this migration.
with keyed as (
  select id, status, created_at,
    case when lower(email) ~ '@(gmail|googlemail)\.com$'
      then replace(split_part(split_part(lower(email), '@', 1), '+', 1), '.', '') || '@gmail.com'
      else lower(email) end as k
  from public.registrations
  where status in ('pending_payment','proof_submitted','paid')
), ranked as (
  select id, k, row_number() over (partition by k order by
    case status when 'paid' then 0 when 'proof_submitted' then 1 else 2 end, created_at) as n
  from keyed
)
update public.registrations r set email_key = ranked.k
from ranked
where ranked.id = r.id and ranked.n = 1 and r.email_key is null
  and not exists (select 1 from public.registrations x where x.email_key = ranked.k and x.status in ('pending_payment','proof_submitted','paid'));

create unique index if not exists registrations_active_email on public.registrations (email_key)
  where status in ('pending_payment','proof_submitted','paid');

-- ───────── emailed verification codes (edge functions only)
create table if not exists public.email_codes (
  email_key text primary key, code_hash text not null, expires_at timestamptz not null,
  attempts integer not null default 0, sends integer not null default 1,
  first_sent_at timestamptz not null default now(), last_sent_at timestamptz not null default now(), ip_hash text);
create index if not exists email_codes_ip on public.email_codes (ip_hash, last_sent_at);
alter table public.email_codes enable row level security;   -- no policies on purpose
revoke all on public.email_codes from public, anon, authenticated;
grant select, insert, update, delete on public.email_codes to service_role;

-- Limits: one code a minute and 5 a day per address, 15 addresses an hour per connection, 300 codes a day overall
-- (keeps the Gmail sending allowance free for real registrations).
create or replace function public.request_email_code(p_key text, p_ip text, p_hash text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.email_codes;
begin
  perform pg_catalog.pg_advisory_xact_lock(726001);
  delete from public.email_codes where first_sent_at < now() - interval '1 day';
  select * into r from public.email_codes where email_key = p_key;
  if found and r.last_sent_at > now() - interval '1 minute' then return 'cooldown'; end if;
  if found and r.sends >= 5 then return 'limit'; end if;
  if (select count(*) from public.email_codes where ip_hash = p_ip and email_key <> p_key and last_sent_at > now() - interval '1 hour') >= 15 then return 'limit'; end if;
  if (select coalesce(sum(sends), 0) from public.email_codes) >= 300 then return 'limit'; end if;
  insert into public.email_codes (email_key, code_hash, expires_at, ip_hash) values (p_key, p_hash, now() + interval '15 minutes', p_ip)
  on conflict (email_key) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at,
    attempts = 0, sends = public.email_codes.sends + 1, last_sent_at = now(), ip_hash = excluded.ip_hash;
  return 'ok';
end $$;

create or replace function public.check_email_code(p_key text, p_hash text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.email_codes;
begin
  select * into r from public.email_codes where email_key = p_key for update;
  if not found or r.expires_at < now() then return 'expired'; end if;
  if r.attempts >= 5 then return 'locked'; end if;
  if r.code_hash = p_hash then return 'ok'; end if;
  update public.email_codes set attempts = attempts + 1 where email_key = p_key;
  return 'wrong';
end $$;
revoke execute on function public.request_email_code(text, text, text), public.check_email_code(text, text) from public, anon, authenticated;
grant execute on function public.request_email_code(text, text, text), public.check_email_code(text, text) to service_role;

-- ───────── content corrections (exact matches only, so dashboard edits are kept)
do $$
declare d text; c text[];
begin
  select data::text into d from public.site_content where id = 'main';
  if d is null then return; end if;
  foreach c slice 1 in array array[
    ['Fifteen members, one veto and the primary duty for international peace and security.', 'Five permanent members hold the veto. All share one duty: international peace and security.'],
    ['Thirty members, one veto and the primary duty for international peace and security.', 'Five permanent members hold the veto. All share one duty: international peace and security.'],
    ['Agenda slot A — to be confirmed by the Secretariat', 'To be announced'],
    ['Agenda slot B — to be confirmed by the Secretariat', 'To be announced'],
    ['Geopolitics & Global Security - Revealed live', 'Geopolitics & Global Security — revealed live'],
    ['AI & Technological Threats— Revealed live', 'AI & Technological Threats — revealed live'],
    ['Faculty advisers meet the Secretariat on the next day.', 'Faculty advisers meet the Secretariat.'],
    ['Committee reports and closing remarks.\nRecognition on the Floor & Group Photographs', 'Committee reports, closing remarks, awards and group photographs.'],
    ['Closing & Award Ceremony', 'Closing & Awards Ceremony'],
    ['Recognition for the floor closes the conference.', 'Delegates are recognised at the closing ceremony.'],
    ['A Formal dinner for delegates on Day 3.', 'A formal dinner for delegates on the final evening.']
  ] loop d := replace(d, c[1], c[2]); end loop;
  update public.site_content set data = d::jsonb where id = 'main' and data is distinct from d::jsonb;
end $$;

commit;
