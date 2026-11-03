-- AuraSmile OS — legacy clinical tenant reconciliation queue
-- Run this before 20261005_clinical_tenant_hardening.sql.
-- It records ambiguous rows without guessing their clinic ownership.

create table if not exists public.clinical_tenant_reconciliation_queue (
  id uuid primary key default gen_random_uuid(),
  source_table text not null check (
    source_table in ('clinical_case_sheets', 'clinical_prescriptions', 'clinical_consents', 'clinical_receipts')
  ),
  source_id text not null,
  patient_id text not null,
  patient_mrn text,
  patient_name text,
  source_created_at timestamptz,
  status text not null default 'OPEN' check (status in ('OPEN', 'RESOLVED', 'QUARANTINED')),
  resolved_clinic_id uuid references public.clinics(id),
  resolved_by uuid references auth.users(id),
  resolved_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  unique (source_table, source_id)
);

alter table public.clinical_tenant_reconciliation_queue enable row level security;

create policy "owners read tenant reconciliation queue"
  on public.clinical_tenant_reconciliation_queue for select
  to authenticated
  using (public.is_clinic_owner(resolved_clinic_id));

create policy "owners update tenant reconciliation queue"
  on public.clinical_tenant_reconciliation_queue for update
  to authenticated
  using (public.is_clinic_owner(resolved_clinic_id))
  with check (public.is_clinic_owner(resolved_clinic_id));

insert into public.clinical_tenant_reconciliation_queue (
  source_table, source_id, patient_id, patient_mrn, patient_name, source_created_at
)
select
  'clinical_case_sheets', id, patient_id, null, null, created_at
from public.clinical_case_sheets
where clinic_id is null
on conflict (source_table, source_id) do nothing;

insert into public.clinical_tenant_reconciliation_queue (
  source_table, source_id, patient_id, patient_mrn, patient_name, source_created_at
)
select
  'clinical_prescriptions', id, patient_id, patient_mrn, patient_name, created_at
from public.clinical_prescriptions
where clinic_id is null
on conflict (source_table, source_id) do nothing;

insert into public.clinical_tenant_reconciliation_queue (
  source_table, source_id, patient_id, patient_mrn, patient_name, source_created_at
)
select
  'clinical_consents', id, patient_id, patient_mrn, patient_name, created_at
from public.clinical_consents
where clinic_id is null
on conflict (source_table, source_id) do nothing;

insert into public.clinical_tenant_reconciliation_queue (
  source_table, source_id, patient_id, patient_mrn, patient_name, source_created_at
)
select
  'clinical_receipts', id, patient_id, patient_mrn, patient_name, created_at
from public.clinical_receipts
where clinic_id is null
on conflict (source_table, source_id) do nothing;

create index if not exists clinical_tenant_reconciliation_status_idx
  on public.clinical_tenant_reconciliation_queue(status, source_table);

comment on table public.clinical_tenant_reconciliation_queue is
  'Manual, audited queue for legacy clinical rows without tenant ownership. Never auto-assign these rows.';
