alter table public.executive_access add column scanner_id uuid unique;
update public.executive_access set scanner_id=gen_random_uuid()
where (display_name, designation) in (('Hammad','President'),('Waleed','Secretary-General'),('Ibrahim','Director-General'));
