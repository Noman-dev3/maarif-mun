alter table public.registrations add column if not exists confirmation_source text
  check (confirmation_source in ('cash','whatsapp','upload'));
grant update (confirmation_source) on public.registrations to authenticated;
