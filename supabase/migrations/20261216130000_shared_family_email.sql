-- The same verified inbox may hold several independent registrations.
-- Leave unique seat and payment reference indexes in place.
drop index if exists public.registrations_active_email;

-- Consume the code while holding the row lock, so concurrent submissions
-- cannot reuse one verification code for two children.
create or replace function public.check_email_code(p_key text, p_hash text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.email_codes;
begin
  select * into r from public.email_codes where email_key = p_key for update;
  if not found or r.expires_at < now() then return 'expired'; end if;
  if r.attempts >= 5 then return 'locked'; end if;
  if r.code_hash = p_hash then
    delete from public.email_codes where email_key = p_key;
    return 'ok';
  end if;
  update public.email_codes set attempts = attempts + 1 where email_key = p_key;
  return 'wrong';
end $$;
revoke execute on function public.check_email_code(text, text) from public, anon, authenticated;
grant execute on function public.check_email_code(text, text) to service_role;
