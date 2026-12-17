// Only run in a disposable, empty PostgreSQL instance.
const {Client}=require('pg'),assert=require('node:assert/strict'),fs=require('fs')
const db=new Client({host:'127.0.0.1',port:56437,user:'postgres',database:'postgres'})
const q=async(s,args)=>(await db.query(s,args)).rows
;(async()=>{
 await db.connect()
 assert.equal((await q("select to_regclass('public.registrations') t"))[0].t,null)
 const schema=fs.readFileSync('supabase/schema.sql','utf8')
 await q(`create role authenticated;create role anon;create schema auth;
 create function auth.uid() returns uuid language sql as 'select md5(''owner'')::uuid';
 create function public.is_admin(text) returns boolean language sql as 'select current_setting(''test.owner'')=''yes''';
 create table admins(user_id uuid,email text);insert into admins values(auth.uid(),'owner@example.org');
 `+schema.slice(schema.indexOf('create table public.site_content'),schema.indexOf('create table public.contact_messages'))+`
 create function touch() returns trigger language plpgsql as $$begin new.updated_at=clock_timestamp();return new;end$$;
 create trigger touch before update on registrations for each row execute function touch();
 insert into registrations(ref,full_name,email,whatsapp,institution,category,reg_type,committee,seat,status,access_token_hash,amount) values('test','Test Student','test@example.org','','School','Delegate','Private Delegate','WHO','Italy','proof_submitted','fake',4500);`)
 await q(fs.readFileSync('supabase/migrations/20261217000000_teams.sql','utf8'))
 await q('begin;'+fs.readFileSync('supabase/sql/owner_fees.sql','utf8')+'commit;')
 const read=async()=> (await q("select id,updated_at::text v,amount::text,status,confirmation_source from registrations"))[0]
 const initial=await read()
 await q("grant select on registrations to authenticated;grant usage on schema auth to authenticated;set role authenticated; set test.owner='no'")
 const insert=async(kind,due=0,v)=>q("insert into fee_adjustments(registration_id,kind,payable,expected_version,reason)values($1,$2,$3,$4,'In person')",[initial.id,kind,due,v??(await read()).v])
 await assert.rejects(insert('waiver'),/Owner required/)
 await q("set test.owner='yes'")
 await insert('half')
 assert.equal(Number((await read()).amount),2250)
 assert.equal((await read()).status,'proof_submitted')
 await assert.rejects(insert('waiver',0,initial.v),/Refresh/)
 await assert.rejects(insert('custom',4600),/Invalid/)
 await insert('custom',3000)
 await insert('full')
 assert.equal(Number((await read()).amount),4500)
 await insert('waiver')
 const r=await read()
 assert.equal(r.status,'paid');assert.equal(r.confirmation_source,'waiver');assert.equal(Number(r.amount),0)
 await assert.rejects(insert('full'),/Refresh/)
 assert.equal((await q('select * from fee_adjustments where original=4500')).length,4)
 await q("set test.owner='no'")
 assert.equal((await q('select * from fee_adjustments')).length,0)
 console.log("Owner fees, privacy, stale updates, manual verification and waiver passed")
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.end())
