-- Ambassador applications and referral attribution, additive migration.
create table public.ambassadors (
 id uuid primary key default gen_random_uuid(),
 first_name text not null check (length(first_name) between 1 and 60),
 last_name text not null check (length(last_name) between 1 and 60),
 email text not null check (length(email)<=254),
 whatsapp text not null check (length(whatsapp)<=32),
 school text not null check (length(school) between 2 and 160),
 grade text not null check (length(grade) between 1 and 40),
 maarif boolean not null, instagram_consent boolean not null default false,
 outreach text not null default '', estimate int check (estimate between 0 and 1000),
 status text not null default 'pending' check (status in ('pending','approved','declined','suspended')),
 code text, token_hash text, ip_hash text, created_at timestamptz not null default now(),
 approved_at timestamptz
);
alter table public.ambassadors enable row level security;
revoke all on public.ambassadors from public,anon,authenticated;
grant select,insert,update on public.ambassadors to service_role;
create unique index ambassador_email on public.ambassadors(lower(email));
create index ambassador_ip on public.ambassadors(ip_hash,created_at);
create function public.ambassador_code_key(v text) returns text language sql immutable strict set search_path='' as $$
 select regexp_replace(regexp_replace(upper(v),'[^A-Z0-9]','','g'),'^AMB','')
$$;
revoke all on function public.ambassador_code_key(text) from public,anon,authenticated;
grant execute on function public.ambassador_code_key(text) to service_role;
create unique index ambassador_unique_code on public.ambassadors(public.ambassador_code_key(code)) where code is not null;
alter table public.registrations add column ambassador_code_input text check(length(ambassador_code_input)<=80), add column ambassador_id uuid references public.ambassadors(id);
create index registration_ambassador on public.registrations(ambassador_id);
create table public.ambassador_settings (id text primary key check(id='main'), cutoff_at timestamptz not null, count_maarif boolean not null);
insert into public.ambassador_settings values ('main','2027-01-20T23:59:59+05:00',true);
alter table public.ambassador_settings enable row level security;
revoke all on public.ambassador_settings from public,anon,authenticated;
grant select,update on public.ambassador_settings to service_role;
create function public.attribute_ambassador() returns trigger language plpgsql security definer set search_path='' as $$
begin
 new.ambassador_id:=null;
 if new.committee<>'Observer' and new.ambassador_code_input is not null then
  select a.id into new.ambassador_id from public.ambassadors a
    where a.status='approved' and public.ambassador_code_key(a.code)=public.ambassador_code_key(new.ambassador_code_input)
    and public.ambassador_code_key(a.code)<>'';
 end if;
 return new;
end $$;
revoke all on function public.attribute_ambassador() from public,anon,authenticated;
create trigger attribute_ambassador before insert on public.registrations for each row execute function public.attribute_ambassador();
-- Return only aggregate and masked participant information; callable by service role only.
create function public.ambassador_progress(p_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$
with setting as (select * from public.ambassador_settings where id='main'),
members as (
 select p.student_name,p.committee,r.status,r.amount,r.confirmation_source,r.verified_at,r.created_at,r.reg_type,
 (r.status='paid' and r.amount>0 and coalesce(r.confirmation_source,'')<>'waiver' and r.verified_at<=s.cutoff_at
 and (s.count_maarif or r.reg_type<>'School Delegate')) qualifies
 from public.registrations r join public.participants p on p.registration_id=r.id
 join public.ambassadors a on a.id=r.ambassador_id cross join setting s
 where r.ambassador_id=p_id and p.active and r.committee<>'Observer'
 and lower(regexp_replace(trim(p.student_name),'[[:space:]]+',' ','g'))<>
 lower(regexp_replace(trim(a.first_name||' '||a.last_name),'[[:space:]]+',' ','g'))
), counts as (select count(*) registered,count(*) filter(where qualifies) paid from members)
select jsonb_build_object('registered',registered,'paid',paid,'tier',case when paid>=21 then 1 when paid>=14 then 2 when paid>=7 then 3 else 0 end,
'next',case when paid>=21 then 0 when paid>=14 then 21-paid when paid>=7 then 14-paid else 7-paid end,
'lastPaid',(select max(verified_at) from members where qualifies),
'delegates',coalesce((select jsonb_agg(jsonb_build_object('name',split_part(student_name,' ',1)||' '||left(regexp_replace(student_name,'^.* ','') ,1)||'.','status',status)) from members),'[]'::jsonb)) from counts;
$$;
revoke all on function public.ambassador_progress(uuid) from public,anon,authenticated;
grant execute on function public.ambassador_progress(uuid) to service_role;

create function public.ambassador_lookup(p_code text) returns jsonb language sql stable security invoker set search_path='' as $$ select jsonb_build_object('id',id,'name',first_name||' '||last_name) from public.ambassadors where status='approved' and public.ambassador_code_key(code)=p_code limit 1 $$; revoke all on function public.ambassador_lookup(text) from public,anon,authenticated; grant execute on function public.ambassador_lookup(text) to service_role;
create table public.ambassador_lookup_limits(ip_hash text primary key,window_start timestamptz not null,requests int not null);
alter table public.ambassador_lookup_limits enable row level security;
revoke all on public.ambassador_lookup_limits from public,anon,authenticated;
create function public.ambassador_lookup_allowed(p_ip text) returns boolean language plpgsql security definer set search_path='' as $$
declare n int;begin
insert into public.ambassador_lookup_limits values(p_ip,now(),1) on conflict(ip_hash) do update set requests=case when ambassador_lookup_limits.window_start<now()-interval '1 minute' then 1 else least(ambassador_lookup_limits.requests+1,31) end,window_start=case when ambassador_lookup_limits.window_start<now()-interval '1 minute' then now() else ambassador_lookup_limits.window_start end returning requests into n;return n<=30;end $$;
revoke all on function public.ambassador_lookup_allowed(text) from public,anon,authenticated;
grant execute on function public.ambassador_lookup_allowed(text) to service_role;