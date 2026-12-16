-- Earlier registrations have no school number. New Maarif entries are validated by register.
alter table public.registrations add column if not exists maarif_student_number varchar(64);
