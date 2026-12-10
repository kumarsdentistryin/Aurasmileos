# Data Breach & Incident Response Runbook (DPDP Act)

## 1. Containment (0–1 Hour)
- Rotate compromised secrets in Vercel (`NEXTAUTH_SECRET`, `SETTINGS_ENCRYPTION_KEY`, `CRON_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `DATABASE_URL`).
- Revoke active sessions or disable affected user accounts in `User` (`isActive = false`).
- Check `AuditLog` for anomalous `EXPORT`, `DELETE`, or cross-tenant access attempts.

## 2. Assessment (1–6 Hours)
- Identify affected `hospitalId`(s) and data categories (demographics, clinical notes, billing, documents).
- Preserve Vercel runtime logs and Supabase Postgres audit logs.

## 3. Notification (Within Statutory Timelines)
- Notify the Data Protection Board of India and affected clinics/patients as required under the Digital Personal Data Protection (DPDP) Act.
- Provide affected patients with their `Export JSON` / `Erase record` options.
