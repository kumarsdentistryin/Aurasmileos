-- Supabase/Postgres: add chairside clinical-support roles.
-- IF NOT EXISTS makes this safe if a clinic database was already updated
-- manually. New enum values are not used in this migration, so it can run
-- before the application code that assigns them is deployed.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'NURSE';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'DENTAL_ASSISTANT';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'HYGIENIST';
