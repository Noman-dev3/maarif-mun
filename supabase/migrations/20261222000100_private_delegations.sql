CREATE OR REPLACE FUNCTION public.sync_participants()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 team boolean:=new.delegation is not null;
 live boolean:=new.status in ('paid','proof_submitted','pending_payment');
 school text:=lower(regexp_replace(trim(new.institution),'[[:space:]]+',' ','g'));
 roster jsonb; m jsonb; country text; rooms jsonb;
begin
 perform pg_advisory_xact_lock(775103);
 if tg_op='UPDATE' and (old.delegation is null) <> (new.delegation is null) then raise exception 'invalid transition'; end if;
 if team then
   if new.committee <> 'Delegation' or jsonb_array_length(new.delegation->'members') is distinct from 7 then raise exception 'invalid roster'; end if;
   if coalesce(new.delegation->>'kind','institutional') not in ('private','institutional') then raise exception 'invalid delegation type'; end if;
   if tg_op='UPDATE' and coalesce(old.delegation->>'kind','institutional') <> coalesce(new.delegation->>'kind','institutional') then raise exception 'invalid delegation type change'; end if;
   if live and (new.delegation->>'kind') is distinct from 'private'
     and (select count(*) from public.registrations r where r.id<>new.id and r.delegation is not null and (r.delegation->>'kind') is distinct from 'private' and r.status in ('paid','proof_submitted','pending_payment') and lower(regexp_replace(trim(r.institution),'[[:space:]]+',' ','g'))=school)>=2 then raise exception 'campus limit'; end if;
   if live and new.status<>'paid' and new.hold_expires_at<=now() then raise exception 'hold expired'; end if;
   if tg_op='UPDATE' and new.status='paid' and old.status<>'paid' and old.hold_expires_at<=now() then raise exception 'hold expired'; end if;
   roster:=new.delegation->'members';
   if (select array_agg(x->>'committee' order by x->>'committee') from jsonb_array_elements(roster)x) is distinct from array['CC','FIFA','PNA','UNHRC','UNSC','UNW','WHO'] then raise exception 'invalid committees'; end if;
   select data->'committees' into rooms from public.site_content where id='main' for share;
 else
   roster:=jsonb_build_array(jsonb_build_object('committee',new.committee,'seat',new.seat,'name',new.full_name,'age',new.age,'number',new.maarif_student_number));
 end if;
 if not live then update public.participants set active=false where registration_id=new.id; return new; end if;
 delete from public.participants where registration_id=new.id;
 for m in select value from jsonb_array_elements(roster) loop
   if team then
     if coalesce((m->>'age')::int,0) not between 12 and 20 or length(trim(coalesce(m->>'name','')))<2 or
       (new.reg_type='School Delegate' and coalesce(m->>'number','')!~'[0-9]') then raise exception 'invalid student'; end if;
     if m->>'committee' in ('UNSC','WHO','UNHRC','UNW') then
       country:=coalesce(country,m->>'seat');
       if country<>m->>'seat' then raise exception 'country mismatch'; end if;
     end if;
     if not exists(select 1 from jsonb_array_elements(rooms)c cross join lateral jsonb_array_elements(c->'seats')s where c->>'id'=m->>'committee' and s->>'name'=m->>'seat')
       or exists(select 1 from public.seat_overrides o where o.committee=m->>'committee' and o.seat=m->>'seat' and o.status<>'available') then raise exception 'seat unavailable'; end if;
   end if;
   if (team or tg_op='INSERT' or old.status not in ('proof_submitted','pending_payment','paid')) and exists(
     select 1 from public.participants p where p.active and
     ((nullif(trim(m->>'number'),'') is not null and lower(p.school_number)=lower(trim(m->>'number')))
     or (lower(trim(p.student_name))=lower(trim(m->>'name')) and p.age=(m->>'age')::int and p.campus=school))
   ) then raise exception 'duplicate participant'; end if;
   insert into public.participants values(new.id,m->>'committee',m->>'seat',trim(m->>'name'),(m->>'age')::int,nullif(trim(m->>'number'),''),school,true);
 end loop;
 return new;
end $function$;
