set local lock_timeout='3s';
create table public.fee_adjustments (
 id bigint generated always as identity primary key,
 registration_id uuid not null references public.registrations(id),
 expected_version timestamptz not null,
 kind text not null check(kind in ('full','half','custom','waiver')),
 original numeric not null, payable numeric not null,
 reason text not null check(length(trim(reason)) between 1 and 300),
 remarks text check(length(remarks)<=600),
 actor uuid not null, approved_by text not null, created_at timestamptz not null
);
create index fee_registration_history on public.fee_adjustments(registration_id,id desc);
alter table public.fee_adjustments enable row level security;
revoke all on public.fee_adjustments from public,anon,authenticated;
grant select,insert(registration_id,expected_version,kind,payable,reason,remarks) on public.fee_adjustments to authenticated;
create policy owner_history on public.fee_adjustments for select to authenticated using ((select public.is_admin('owner')));
create policy owner_change on public.fee_adjustments for insert to authenticated with check ((select public.is_admin('owner')) and actor=(select auth.uid()));
alter table public.registrations drop constraint registrations_confirmation_source_check,
 add constraint registrations_confirmation_source_check check(confirmation_source in ('bank','upload','cash','whatsapp','waiver'));
create function public.record_owner_fee() returns trigger language plpgsql security definer set search_path='' as $$
declare r public.registrations%rowtype;
begin
 if auth.uid() is null or public.is_admin('owner') is not true then raise exception 'Owner required';end if;
 select * into r from public.registrations where id=new.registration_id for update;
 if not found or r.updated_at is distinct from new.expected_version or r.status not in ('pending_payment','proof_submitted') or r.verified_at is not null or r.amount is null or r.amount<=0 or
 ((r.status='pending_payment' or r.delegation is not null) and r.hold_expires_at<=clock_timestamp()) then raise exception 'Refresh registration and check hold';end if;
 new.actor:=auth.uid();
 select email into new.approved_by from public.admins where user_id=new.actor;
 new.created_at:=clock_timestamp();
 new.original:=coalesce((select original from public.fee_adjustments where registration_id=r.id order by id limit 1),r.amount);
 if new.kind='full' then new.payable:=new.original;
 elsif new.kind='half' then new.payable:=round(new.original/2,2);
 elsif new.kind='waiver' then new.payable:=0;
 elsif new.kind='custom' and (new.payable<=0 or new.payable>=new.original or new.payable<>round(new.payable,2)) then raise exception 'Invalid amount';
 end if;
 if new.payable is null or new.payable=r.amount or (new.payable=0 and new.kind<>'waiver') then raise exception 'Invalid or unchanged fee';end if;
 if new.kind='waiver' then
   update public.registrations set amount=0,status='paid',confirmation_source='waiver',verified_by=new.actor,verified_at=new.created_at where id=r.id;
 else
   update public.registrations set amount=new.payable where id=r.id;
 end if;
 return new;
end $$;
revoke execute on function public.record_owner_fee() from public,anon,authenticated;
create trigger owner_fee before insert on public.fee_adjustments for each row execute function public.record_owner_fee();
create function public.guard_fee_confirmation() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.confirmation_source='waiver' and (new.amount is distinct from 0 or new.status not in ('paid','cancelled') or (old.confirmation_source is distinct from 'waiver' and (pg_trigger_depth()<2 or auth.uid() is null or public.is_admin('owner') is not true))) then raise exception 'Invalid waiver';end if;
 if new.status='paid' and old.status<>'paid' and exists(select from public.fee_adjustments where registration_id=new.id) and (auth.uid() is null or public.is_admin('owner') is not true) then raise exception 'Owner confirmation required';end if;
 return new;
end $$;
revoke execute on function public.guard_fee_confirmation() from public,anon,authenticated;
create trigger guard_fee before update of status,confirmation_source,amount on public.registrations for each row execute function public.guard_fee_confirmation();
