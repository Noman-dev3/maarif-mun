-- Private details are deliberately separate from the public/pass/export roster.
create table public.delegation_member_contacts (
  registration_id uuid not null references public.registrations(id) on delete cascade,
  committee text not null check (committee in ('UNSC','UNHRC','WHO','UNW','FIFA','PNA','CC')),
  member_name text not null,
  cnic text not null check (cnic ~ '^[0-9]{13}$'),
  email text not null check (length(email) between 5 and 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  whatsapp text not null check (whatsapp ~ '^\+[1-9][0-9]{9,14}$'),
  created_at timestamptz not null default now(),
  primary key (registration_id, committee),
  unique (registration_id,cnic)
);
alter table public.delegation_member_contacts enable row level security;
revoke all on public.delegation_member_contacts from public, anon, authenticated;
grant select on public.delegation_member_contacts to authenticated;
grant select,insert,update,delete on public.delegation_member_contacts to service_role;
create policy delegation_contact_admin_read on public.delegation_member_contacts
for select to authenticated using ((select public.is_admin('admin')));
-- Service role only. All allocations and private data are inserted in one transaction.
create function public.register_delegation_with_contacts(p_registration jsonb, p_contacts jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  input public.registrations%rowtype;
  saved public.registrations%rowtype;
  inserted integer;
begin
  input := jsonb_populate_record(null::public.registrations,p_registration);
  if input.delegation is null or input.committee <> 'Delegation' or jsonb_typeof(p_contacts) is distinct from 'array' or jsonb_array_length(p_contacts) <> 7 then
    raise exception 'invalid delegation contacts';
  end if;
  insert into public.registrations
  (ambassador_code_input,delegation,maarif_student_number,policies_accepted_at,policy_version,accepted_policies,
  ref,age,full_name,email,email_key,whatsapp,institution,category,reg_type,committee,seat,experience,status,hold_expires_at,amount,currency,access_token_hash,ip_hash)
  values (input.ambassador_code_input,input.delegation,input.maarif_student_number,input.policies_accepted_at,input.policy_version,input.accepted_policies,
  input.ref,input.age,input.full_name,input.email,input.email_key,input.whatsapp,input.institution,input.category,input.reg_type,input.committee,input.seat,input.experience,input.status,input.hold_expires_at,input.amount,input.currency,input.access_token_hash,input.ip_hash)
  returning * into saved;
  insert into public.delegation_member_contacts(registration_id,committee,member_name,cnic,email,whatsapp)
  select saved.id,c.committee,m->>'name',c.cnic,c.email,c.whatsapp
  from jsonb_to_recordset(p_contacts) c(committee text,cnic text,email text,whatsapp text)
  join jsonb_array_elements(saved.delegation->'members') m on m->>'committee'=c.committee;
  get diagnostics inserted = row_count;
  if inserted <> 7 then raise exception 'invalid delegation contacts'; end if;
  return to_jsonb(saved);
end $$;
revoke all on function public.register_delegation_with_contacts(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.register_delegation_with_contacts(jsonb,jsonb) to service_role;
