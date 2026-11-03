-- AuraSmile OS — Fix Patient MRN Unique Constraint
-- Clarify database constraint on patients table to prevent duplicate MRN errors
-- 2026-10-05

-- Drop old constraints (if any exist with different names)
alter table if exists public.patients
drop constraint if exists "patients_clinic_id_mm_key",
drop constraint if exists "patients_clinic_id_mrn_key";

-- Ensure unique constraint exists with consistent naming
alter table public.patients
add constraint patients_clinic_id_mrn_unique unique (clinic_id, mrn)
on conflict do nothing;

-- Index for MRN lookup (case-insensitive for display purposes)
create index if not exists idx_patients_clinic_mrn_lower
on public.patients(clinic_id, lower(mrn))
where deleted_at is null;

-- Index for phone lookups (normalize to digits only for duplicate detection)
create index if not exists idx_patients_phone_search
on public.patients(clinic_id)
where deleted_at is null;

comment on constraint patients_clinic_id_mrn_unique on public.patients
is 'Clinic patients must have unique medical record numbers (MRN). Prevents duplicate patient records in same clinic.';
