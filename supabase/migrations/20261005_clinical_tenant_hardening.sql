-- AuraSmile OS — clinical tenant hardening
-- Fail closed: reconcile legacy rows with NULL clinic_id before applying this migration.
-- This migration is intentionally not destructive and must be applied after reviewing the audit query.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.clinical_case_sheets WHERE clinic_id IS NULL)
     OR EXISTS (SELECT 1 FROM public.clinical_prescriptions WHERE clinic_id IS NULL)
     OR EXISTS (SELECT 1 FROM public.clinical_consents WHERE clinic_id IS NULL)
     OR EXISTS (SELECT 1 FROM public.clinical_receipts WHERE clinic_id IS NULL) THEN
    RAISE EXCEPTION
      'Clinical tenant hardening blocked: reconcile legacy rows with NULL clinic_id before applying this migration';
  END IF;
END
$$;

ALTER TABLE public.clinical_case_sheets
  ALTER COLUMN clinic_id SET NOT NULL;
ALTER TABLE public.clinical_prescriptions
  ALTER COLUMN clinic_id SET NOT NULL;
ALTER TABLE public.clinical_consents
  ALTER COLUMN clinic_id SET NOT NULL;
ALTER TABLE public.clinical_receipts
  ALTER COLUMN clinic_id SET NOT NULL;

DROP POLICY IF EXISTS "members read case sheets" ON public.clinical_case_sheets;
CREATE POLICY "members read case sheets"
  ON public.clinical_case_sheets FOR SELECT
  TO authenticated
  USING (clinic_id IN (SELECT public.user_clinic_ids()));

DROP POLICY IF EXISTS "members insert case sheets" ON public.clinical_case_sheets;
CREATE POLICY "members insert case sheets"
  ON public.clinical_case_sheets FOR INSERT
  TO authenticated
  WITH CHECK (clinic_id IN (SELECT public.user_clinic_ids()));

DROP POLICY IF EXISTS "members read prescriptions" ON public.clinical_prescriptions;
CREATE POLICY "members read prescriptions"
  ON public.clinical_prescriptions FOR SELECT
  TO authenticated
  USING (clinic_id IN (SELECT public.user_clinic_ids()));

DROP POLICY IF EXISTS "members insert prescriptions" ON public.clinical_prescriptions;
CREATE POLICY "members insert prescriptions"
  ON public.clinical_prescriptions FOR INSERT
  TO authenticated
  WITH CHECK (clinic_id IN (SELECT public.user_clinic_ids()));

DROP POLICY IF EXISTS "members read consents" ON public.clinical_consents;
CREATE POLICY "members read consents"
  ON public.clinical_consents FOR SELECT
  TO authenticated
  USING (clinic_id IN (SELECT public.user_clinic_ids()));

DROP POLICY IF EXISTS "members insert consents" ON public.clinical_consents;
CREATE POLICY "members insert consents"
  ON public.clinical_consents FOR INSERT
  TO authenticated
  WITH CHECK (clinic_id IN (SELECT public.user_clinic_ids()));

DROP POLICY IF EXISTS "members read receipts" ON public.clinical_receipts;
CREATE POLICY "members read receipts"
  ON public.clinical_receipts FOR SELECT
  TO authenticated
  USING (clinic_id IN (SELECT public.user_clinic_ids()));

DROP POLICY IF EXISTS "members insert receipts" ON public.clinical_receipts;
CREATE POLICY "members insert receipts"
  ON public.clinical_receipts FOR INSERT
  TO authenticated
  WITH CHECK (clinic_id IN (SELECT public.user_clinic_ids()));

DROP POLICY IF EXISTS "members update receipts" ON public.clinical_receipts;
CREATE POLICY "members update receipts"
  ON public.clinical_receipts FOR UPDATE
  TO authenticated
  USING (clinic_id IN (SELECT public.user_clinic_ids()))
  WITH CHECK (clinic_id IN (SELECT public.user_clinic_ids()));

-- Security-definer helpers are callable only by the authenticated application role.
REVOKE ALL ON FUNCTION public.user_clinic_ids() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_clinic_owner(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.clinic_member_sees_all(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.my_clinic_member_id(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_access_assigned_row(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.user_clinic_ids() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_clinic_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.clinic_member_sees_all(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_clinic_member_id(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_assigned_row(uuid, uuid) TO authenticated;
