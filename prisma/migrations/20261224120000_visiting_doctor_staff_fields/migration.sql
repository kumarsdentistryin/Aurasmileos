-- Additive, backward-compatible migration for Owner-Doctors & Visiting/Consulting Doctors
DO $$
BEGIN
  CREATE TYPE "StaffEngagementType" AS ENUM ('FULL_TIME', 'PART_TIME', 'VISITING', 'CONSULTANT');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "PatientVisibility" AS ENUM ('ALL', 'ASSIGNED_ONLY');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Staff" ALTER COLUMN "userId" DROP NOT NULL;

ALTER TABLE "Staff"
  ADD COLUMN IF NOT EXISTS "registrationCouncil" TEXT,
  ADD COLUMN IF NOT EXISTS "signaturePath" TEXT,
  ADD COLUMN IF NOT EXISTS "engagementType" "StaffEngagementType" NOT NULL DEFAULT 'FULL_TIME',
  ADD COLUMN IF NOT EXISTS "isPracticingDoctor" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "patientVisibility" "PatientVisibility" NOT NULL DEFAULT 'ALL',
  ADD COLUMN IF NOT EXISTS "consultationFee" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "defaultSharePercent" DECIMAL(5,2);

-- Backfill existing practicing doctors and solo owner-admins.
UPDATE "Staff" s
SET "isPracticingDoctor" = true
FROM "User" u
WHERE s."userId" = u."id"
  AND u."role" IN ('DOCTOR', 'ADMIN')
  AND s."isPracticingDoctor" = false;
