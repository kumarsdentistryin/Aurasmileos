-- A Karnataka clinic must not silently inherit Tamil Nadu as patient state.
-- Existing rows are left untouched; only the database default is removed.
ALTER TABLE "Patient" ALTER COLUMN "state" DROP DEFAULT;
