-- Store what was actually collected on the visit receipt.
-- Older rows: unpaid means nothing collected; any other mode means the full total.

alter table public.clinical_receipts
  add column if not exists collected_paise int,
  add column if not exists balance_paise int;

update public.clinical_receipts
set
  collected_paise = case when paid_via = 'UNPAID' then 0 else total_paise end,
  balance_paise = case when paid_via = 'UNPAID' then total_paise else 0 end
where collected_paise is null or balance_paise is null;

alter table public.clinical_receipts
  alter column collected_paise set default 0,
  alter column balance_paise set default 0;

alter table public.clinical_receipts
  alter column collected_paise set not null,
  alter column balance_paise set not null;
