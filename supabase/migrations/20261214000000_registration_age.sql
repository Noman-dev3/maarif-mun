-- Keep historical registrations valid. The register function requires age on new submissions.
alter table public.registrations add column if not exists age smallint check (age between 1 and 120);

-- Only change the original FAQ answer, preserving any custom edits and ordering.
update public.site_content
set data = jsonb_set(data, '{faqs}', (
  select jsonb_agg(case when item->>'a' = 'Yes. Choose “Delegation” as the registration type, or request the liaison pack on WhatsApp and submit a roster for the whole delegation.'
    then jsonb_set(item, '{a}', to_jsonb('Yes. Delegations register exclusively via WhatsApp. Message the Secretariat with your institution name and expected delegation size to request the liaison pack.'::text))
    else item end order by ord)
  from jsonb_array_elements(data->'faqs') with ordinality as faq(item, ord)
))
where id = 'main' and data->'faqs' @> '[{"a":"Yes. Choose “Delegation” as the registration type, or request the liaison pack on WhatsApp and submit a roster for the whole delegation."}]'::jsonb;

-- Re-run after switching the function to pick up submissions made during deployment.
update public.registrations
set age = substring(experience from '^\[MMUN-age=([0-9]{1,3})\]')::smallint,
    experience = nullif(btrim(regexp_replace(experience, '^\[MMUN-age=[0-9]{1,3}\]', ''), E'\n '), '')
where age is null and experience ~ '^\[MMUN-age=([1-9][0-9]?|1[01][0-9]|120)\](\n|$)';
