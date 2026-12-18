-- Keep the participant details as they were at the time of entry.
alter table public.event_entries add column participant_snapshot jsonb;

create function public.snapshot_mun_attendance() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  select jsonb_build_object('ref',r.ref,'name',m.name,'institution',r.institution,
    'committee',m.committee,'seat',m.seat,'team',r.delegation->>'name')
  into new.participant_snapshot
  from public.event_passes p
  join public.registrations r on r.id=p.registration_id
  cross join lateral jsonb_to_recordset(coalesce(r.delegation->'members',
    jsonb_build_array(jsonb_build_object('name',r.full_name,'committee',r.committee,
      'seat',case when r.committee='Observer' then 'General access' else r.seat end))
  )) as m(name text, committee text, seat text)
  where p.code=new.code and p.fingerprint=encode(sha256(convert_to(
    array_to_json(array[r.id::text,r.ref::text,m.name,m.committee,m.seat])::text,'UTF8')),'hex')
  limit 1;
  return new;
exception when others then
  -- A reporting failure should never prevent admission.
  raise warning 'Attendance snapshot unavailable (%)',sqlstate;
  return new;
end $$;
revoke all on function public.snapshot_mun_attendance() from public,anon,authenticated;
create trigger snapshot_mun_attendance before insert on public.event_entries
for each row execute function public.snapshot_mun_attendance();

create function public.mun_daily_attendance(report_day date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(
    coalesce(participant_snapshot,'{"name":"Participant details unavailable"}'::jsonb) ||
    jsonb_build_object('time',to_char(scanned_at at time zone 'Asia/Karachi','HH24:MI:SS'))
    order by participant_snapshot->>'committee', scanned_at, code
  ),'[]'::jsonb)
  from public.event_entries where event_day=report_day;
$$;
revoke all on function public.mun_daily_attendance(date) from public,anon,authenticated;
grant execute on function public.mun_daily_attendance(date) to service_role;
