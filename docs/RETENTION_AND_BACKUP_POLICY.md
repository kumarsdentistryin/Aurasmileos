# AuraSmile OS — Retention, DPDP & Backup Policy

## 1. Medico-Legal Retention (India)
- **Adult patient & prescription records:** Soft-deleted/archived by default and retained for **7 years** from last clinical encounter.
- **Paediatric records:** Retained until age 21 or **7 years**, whichever is later.
- **Hard erasure:** Permitted only for `ADMIN` role with typed confirmation, explicit reason, export-first prompt, and immutable `AuditLog` entry.

## 2. DPDP Act Compliance
- Patients may request a full JSON export (`/api/patients/[id]/export`) or erasure.
- Erasure anonymizes PII while preserving statutory GST invoice numbers and anonymized ledger totals.

## 3. Backup & Restore Procedure
- **Daily automated backup:** `pg_dump --format=custom --no-owner` encrypted with AES-256 and stored off-site.
- **Monthly restore drill:** Restore into an isolated staging Postgres instance and verify row counts + `prisma migrate status`.
