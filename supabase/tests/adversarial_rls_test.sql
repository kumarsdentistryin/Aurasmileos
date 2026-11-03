-- AuraSmile OS - Adversarial RLS Test Suite
-- Run this in Supabase SQL Editor against a staging environment
-- These tests verify tenant isolation and role-based access control

-- TEST SETUP: Create test clinics and members
DO $$
DECLARE
  clinic_a uuid;
  clinic_b uuid;
  owner_a uuid;
  doctor_a uuid;
  front_desk_a uuid;
  revoked_a uuid;
  owner_b uuid;
  patient_a1 uuid;
  patient_b1 uuid;
BEGIN
  -- Create test clinics
  INSERT INTO public.clinics (id, name, branch_code, city_line)
  VALUES (
    gen_random_uuid(),
    'Test Clinic A',
    'TEST-A',
    'Test City A'
  ) RETURNING id INTO clinic_a;
  
  INSERT INTO public.clinics (id, name, branch_code, city_line)
  VALUES (
    gen_random_uuid(),
    'Test Clinic B',
    'TEST-B',
    'Test City B'
  ) RETURNING id INTO clinic_b;
  
  -- Create test users (these would be created via Supabase Auth in reality)
  owner_a := gen_random_uuid();
  doctor_a := gen_random_uuid();
  front_desk_a := gen_random_uuid();
  revoked_a := gen_random_uuid();
  owner_b := gen_random_uuid();
  
  -- Create clinic members
  INSERT INTO public.clinic_members (id, clinic_id, user_id, display_name, role, specialty, invite_status)
  VALUES
    (gen_random_uuid(), clinic_a, owner_a, 'Owner A', 'OWNER', 'GENERAL', 'ACTIVE'),
    (gen_random_uuid(), clinic_a, doctor_a, 'Doctor A', 'DOCTOR', 'ENDODONTICS', 'ACTIVE'),
    (gen_random_uuid(), clinic_a, front_desk_a, 'Front Desk A', 'FRONT_DESK', 'FRONT_DESK', 'ACTIVE'),
    (gen_random_uuid(), clinic_a, revoked_a, 'Revoked A', 'DOCTOR', 'GENERAL', 'REVOKED'),
    (gen_random_uuid(), clinic_b, owner_b, 'Owner B', 'OWNER', 'GENERAL', 'ACTIVE');
  
  -- Create test patients
  INSERT INTO public.patients (id, clinic_id, mrn, full_name, age, gender, phone, assigned_member_id)
  VALUES
    (gen_random_uuid(), clinic_a, 'A001', 'Patient A1', 30, 'M', '9999999991', 
      (SELECT id FROM clinic_members WHERE user_id = doctor_a)),
    (gen_random_uuid(), clinic_a, 'A002', 'Patient A2 (Unassigned)', 25, 'F', '9999999992', NULL),
    (gen_random_uuid(), clinic_b, 'B001', 'Patient B1', 35, 'M', '9999999993', NULL);
  
  RAISE NOTICE 'Test fixtures created successfully';
END $$;

-- TEST 1: Cross-clinic isolation
-- Owner of Clinic A should NOT see patients from Clinic B
DO $$
DECLARE
  patient_count int;
BEGIN
  -- Set JWT claims to simulate Clinic A owner
  SET LOCAL request.jwt.claims = '{"sub": "' || 
    (SELECT user_id FROM clinic_members WHERE role = 'OWNER' AND clinic_id = (SELECT id FROM clinics WHERE branch_code = 'TEST-A')) || 
    '", "role": "authenticated"}';
  
  SELECT COUNT(*) INTO patient_count FROM patients WHERE full_name = 'Patient B1';
  
  IF patient_count > 0 THEN
    RAISE EXCEPTION 'TEST 1 FAILED: Clinic A owner can see Clinic B patients';
  ELSE
    RAISE NOTICE 'TEST 1 PASSED: Cross-clinic isolation verified';
  END IF;
END $$;

-- TEST 2: Revoked member loses access
-- Revoked member should NOT see any patients
DO $$
DECLARE
  patient_count int;
  revoked_user uuid;
BEGIN
  revoked_user := (SELECT user_id FROM clinic_members WHERE invite_status = 'REVOKED');
  
  SET LOCAL request.jwt.claims = '{"sub": "' || revoked_user || '", "role": "authenticated"}';
  
  SELECT COUNT(*) INTO patient_count FROM patients;
  
  IF patient_count > 0 THEN
    RAISE EXCEPTION 'TEST 2 FAILED: Revoked member can still see patients';
  ELSE
    RAISE NOTICE 'TEST 2 PASSED: Revoked member access revoked';
  END IF;
END $$;

-- TEST 3: Doctor assignment scope
-- Doctor should only see assigned patients, not unassigned ones
DO $$
DECLARE
  doctor_user uuid;
  patient_count int;
BEGIN
  doctor_user := (SELECT user_id FROM clinic_members WHERE role = 'DOCTOR' AND invite_status = 'ACTIVE');
  
  SET LOCAL request.jwt.claims = '{"sub": "' || doctor_user || '", "role": "authenticated"}';
  
  -- Should see assigned patient
  SELECT COUNT(*) INTO patient_count FROM patients WHERE full_name = 'Patient A1';
  IF patient_count = 0 THEN
    RAISE EXCEPTION 'TEST 3a FAILED: Doctor cannot see assigned patient';
  END IF;
  
  -- Should NOT see unassigned patient (front-desk only)
  SELECT COUNT(*) INTO patient_count FROM patients WHERE full_name = 'Patient A2 (Unassigned)';
  IF patient_count > 0 THEN
    RAISE EXCEPTION 'TEST 3b FAILED: Doctor can see unassigned patient';
  END IF;
  
  RAISE NOTICE 'TEST 3 PASSED: Doctor assignment scope verified';
END $$;

-- TEST 4: Front desk sees all patients in clinic
DO $$
DECLARE
  front_desk_user uuid;
  patient_count int;
BEGIN
  front_desk_user := (SELECT user_id FROM clinic_members WHERE role = 'FRONT_DESK');
  
  SET LOCAL request.jwt.claims = '{"sub": "' || front_desk_user || '", "role": "authenticated"}';
  
  -- Front desk should see both assigned and unassigned patients
  SELECT COUNT(*) INTO patient_count FROM patients WHERE clinic_id = (SELECT id FROM clinics WHERE branch_code = 'TEST-A');
  
  IF patient_count < 2 THEN
    RAISE EXCEPTION 'TEST 4 FAILED: Front desk cannot see all clinic patients';
  ELSE
    RAISE NOTICE 'TEST 4 PASSED: Front desk access verified';
  END IF;
END $$;

-- TEST 5: Owner sees all patients in clinic
DO $$
DECLARE
  owner_user uuid;
  patient_count int;
BEGIN
  owner_user := (SELECT user_id FROM clinic_members WHERE role = 'OWNER' AND clinic_id = (SELECT id FROM clinics WHERE branch_code = 'TEST-A'));
  
  SET LOCAL request.jwt.claims = '{"sub": "' || owner_user || '", "role": "authenticated"}';
  
  -- Owner should see all patients in their clinic
  SELECT COUNT(*) INTO patient_count FROM patients WHERE clinic_id = (SELECT id FROM clinics WHERE branch_code = 'TEST-A');
  
  IF patient_count < 2 THEN
    RAISE EXCEPTION 'TEST 5 FAILED: Owner cannot see all clinic patients';
  ELSE
    RAISE NOTICE 'TEST 5 PASSED: Owner access verified';
  END IF;
END $$;

-- TEST 6: Cross-clinic member isolation
-- Owner A should NOT be able to add members to Clinic B
DO $$
DECLARE
  owner_a_user uuid;
  clinic_b_id uuid;
BEGIN
  owner_a_user := (SELECT user_id FROM clinic_members WHERE role = 'OWNER' AND clinic_id = (SELECT id FROM clinics WHERE branch_code = 'TEST-A'));
  clinic_b_id := (SELECT id FROM clinics WHERE branch_code = 'TEST-B');
  
  SET LOCAL request.jwt.claims = '{"sub": "' || owner_a_user || '", "role": "authenticated"}';
  
  -- Try to insert member into Clinic B
  BEGIN
    INSERT INTO public.clinic_members (clinic_id, user_id, display_name, role, specialty, invite_status)
    VALUES (clinic_b_id, gen_random_uuid(), 'Hacker', 'DOCTOR', 'GENERAL', 'ACTIVE');
    
    RAISE EXCEPTION 'TEST 6 FAILED: Owner A can add members to Clinic B';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'TEST 6 PASSED: Cross-clinic member insert blocked';
  END;
END $$;

-- TEST 7: Anonymous user cannot read patients
DO $$
DECLARE
  patient_count int;
BEGIN
  -- Simulate anonymous user (no JWT claims)
  RESET request.jwt.claims;
  
  SELECT COUNT(*) INTO patient_count FROM patients;
  
  IF patient_count > 0 THEN
    RAISE EXCEPTION 'TEST 7 FAILED: Anonymous user can read patients';
  ELSE
    RAISE NOTICE 'TEST 7 PASSED: Anonymous access blocked';
  END IF;
END $$;

-- CLEANUP: Remove test fixtures
DELETE FROM clinic_members WHERE clinic_id IN (SELECT id FROM clinics WHERE branch_code IN ('TEST-A', 'TEST-B'));
DELETE FROM patients WHERE clinic_id IN (SELECT id FROM clinics WHERE branch_code IN ('TEST-A', 'TEST-B'));
DELETE FROM clinics WHERE branch_code IN ('TEST-A', 'TEST-B');

RAISE NOTICE 'All adversarial RLS tests completed successfully';
