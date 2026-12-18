-- Keep issued credentials and attendance separate from registration records.
create table public.event_passes (
  code uuid primary key default gen_random_uuid(),
  registration_id uuid not null,
  fingerprint text not null unique,
  issued_at timestamptz not null default now()
);
create table public.event_entries (
  code uuid not null references public.event_passes(code),
  scanned_at timestamptz not null default now(),
  event_day date not null default ((now() at time zone 'Asia/Karachi')::date),
  staff_id uuid not null,
  primary key(code,event_day)
);
alter table public.event_passes enable row level security;
alter table public.event_entries enable row level security;
revoke all on public.event_passes,public.event_entries from public,anon,authenticated;
grant select,insert on public.event_passes,public.event_entries to service_role;
