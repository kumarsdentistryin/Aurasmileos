-- AuraSmile OS - Manual Tenant Reconciliation Script
-- Run this BEFORE applying 20261005_clinical_tenant_hardening.sql
-- This script identifies and helps reconcile legacy rows with NULL clinic_id

-- STEP 1: Identify orphaned clinical records
SELECT 
  'clinical_case_sheets' as table_name,
  COUNT(*) as orphan_count,
  ARRAY_AGG(id) as sample_ids
FROM clinical_case_sheets 
WHERE clinic_id IS NULL
LIMIT 5

UNION ALL

SELECT 
  'clinical_prescriptions' as table_name,
  COUNT(*) as orphan_count,
  ARRAY_AGG(id) as sample_ids
FROM clinical_prescriptions 
WHERE clinic_id IS NULL
LIMIT 5

UNION ALL

SELECT 
  'clinical_consents' as table_name,
  COUNT(*) as orphan_count,
  ARRAY_AGG(id) as sample_ids
FROM clinical_consents 
WHERE clinic_id IS NULL
LIMIT 5

UNION ALL

SELECT 
  'clinical_receipts' as table_name,
  COUNT(*) as orphan_count,
  ARRAY_AGG(id) as sample_ids
FROM clinical_receipts 
WHERE clinic_id IS NULL
LIMIT 5;

-- STEP 2: Try to infer clinic_id from patient relationships
-- This assumes the patient table has clinic_id populated
UPDATE clinical_case_sheets
SET clinic_id = patients.clinic_id
FROM patients
WHERE clinical_case_sheets.patient_id = patients.id
  AND clinical_case_sheets.clinic_id IS NULL
  AND patients.clinic_id IS NOT NULL;

UPDATE clinical_prescriptions
SET clinic_id = patients.clinic_id
FROM patients
WHERE clinical_prescriptions.patient_id = patients.id
  AND clinical_prescriptions.clinic_id IS NULL
  AND patients.clinic_id IS NOT NULL;

UPDATE clinical_consents
SET clinic_id = patients.clinic_id
FROM patients
WHERE clinical_consents.patient_id = patients.id
  AND clinical_consents.clinic_id IS NULL
  AND patients.clinic_id IS NOT NULL;

UPDATE clinical_receipts
SET clinic_id = patients.clinic_id
FROM patients
WHERE clinical_receipts.patient_id = patients.id
  AND clinical_receipts.clinic_id IS NULL
  AND patients.clinic_id IS NOT NULL;

-- STEP 3: Create reconciliation queue for remaining orphans
-- This creates a manual queue for rows that cannot be auto-reconciled
INSERT INTO public.tenant_reconciliation_queue (
  source_table,
  source_row_id,
  patient_id,
  patient_name,
  status,
  notes
)
SELECT 
  'clinical_case_sheets',
  id,
  patient_id,
  patient_name,
  'PENDING',
  'Could not auto-infer clinic_id from patient relationship'
FROM clinical_case_sheets
WHERE clinic_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.tenant_reconciliation_queue (
  source_table,
  source_row_id,
  patient_id,
  patient_name,
  status,
  notes
)
SELECT 
  'clinical_prescriptions',
  id,
  patient_id,
  patient_name,
  'PENDING',
  'Could not auto-infer clinic_id from patient relationship'
FROM clinical_prescriptions
WHERE clinic_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.tenant_reconciliation_queue (
  source_table,
  source_row_id,
  patient_id,
  patient_name,
  status,
  notes
)
SELECT 
  'clinical_consents',
  id,
  patient_id,
  patient_name,
  'PENDING',
  'Could not auto-infer clinic_id from patient relationship'
FROM clinical_consents
WHERE clinic_id IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO public.tenant_reconciliation_queue (
  source_table,
  source_row_id,
  patient_id,
  patient_name,
  status,
  notes
)
SELECT 
  'clinical_receipts',
  id,
  patient_id,
  patient_name,
  'PENDING',
  'Could not auto-infer clinic_id from patient relationship'
FROM clinical_receipts
WHERE clinic_id IS NULL
ON CONFLICT DO NOTHING;

-- STEP 4: Verify reconciliation status
SELECT 
  CASE 
    WHEN COUNT(*) = 0 THEN '✅ SAFE TO APPLY HARDENING MIGRATION'
    ELSE '⚠️  BLOCKED: ' || COUNT(*) || ' orphaned rows require manual reconciliation'
  END as status,
  COUNT(*) as remaining_orphans
FROM (
  SELECT 1 FROM clinical_case_sheets WHERE clinic_id IS NULL
  UNION ALL
  SELECT 1 FROM clinical_prescriptions WHERE clinic_id IS NULL
  UNION ALL
  SELECT 1 FROM clinical_consents WHERE clinic_id IS NULL
  UNION ALL
  SELECT 1 FROM clinical_receipts WHERE clinic_id IS NULL
) orphans;

-- STEP 5: Show reconciliation queue for manual review
SELECT 
  source_table,
  COUNT(*) as count,
  status
FROM tenant_reconciliation_queue
GROUP BY source_table, status
ORDER BY source_table;

-- INSTRUCTIONS:
-- 1. Run this script in Supabase SQL Editor
-- 2. Review the reconciliation queue in tenant_reconciliation_queue table
-- 3. For each orphaned row, determine the correct clinic_id:
--    a. If the row belongs to a specific clinic, manually set clinic_id
--    b. If the row is test/demo data, delete it
--    c. If the row cannot be assigned, mark status = 'QUARANTINED' in queue
-- 4. Re-run this script to verify all orphans are resolved
-- 5. Once COUNT(*) = 0, apply 20261005_clinical_tenant_hardening.sql
