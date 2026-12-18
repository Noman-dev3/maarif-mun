create table public.executive_access (
 email text primary key, display_name text not null, designation text not null check(designation in ('Director-General','President','Secretary-General')),
 sent_at timestamptz not null default '-infinity', code_digest text, session_digest text unique, valid_until timestamptz
);
alter table public.executive_access enable row level security;
revoke all on public.executive_access from public,anon,authenticated;
grant select,update on public.executive_access to service_role;