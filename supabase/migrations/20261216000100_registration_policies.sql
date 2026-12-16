-- Existing registrations predate the acknowledgements and retain their original terms.
alter table public.registrations
  add column if not exists policies_accepted_at timestamptz,
  add column if not exists policy_version text,
  add column if not exists accepted_policies jsonb;
