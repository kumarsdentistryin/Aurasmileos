# AuraSmile OS — Second-Opinion Enterprise Audit (V2)

**Date:** 2026-12-10 · **HEAD:** `1e801a4` · **Stack:** Next.js 16.4, React 19, Prisma 7, Better Auth, Tailwind 4, Radix/shadcn
**Scale:** 85 Prisma models · 207 API routes · 118 pages · ~388k LOC (incl. generated) · 225 Vitest files / 4,693 tests · 52 Playwright specs (~481 tests)

## Overall verdict: **NO-GO for production clinical reliance as shipped. Strong skeleton, three load-bearing cracks.**

The foundations are genuinely good — Decimal money, a global audit extension, a well-designed gateway-settlement flow, Serializable appointment creation, thoughtful Postgres… except the install path is still MySQL. Underneath: the prescription safety gate does not exist, money mutations are non-transactional, "offline sync" deletes instead of syncing, three exploitable security holes are each small fixes, and the documented Docker install cannot migrate. None of this needs a rewrite. All of it needs sequencing.

| Dimension | Grade | Basis |
|---|---|---|
| Security / tenancy | C+ | A− discipline, three F-grade holes (below) |
| Clinical safety | D | No allergy gate, deciduous teeth unchartable, Rx hard-deletable |
| Financial integrity | C− | Decimal at rest; every manual path non-atomic |
| Frontend UX | D+ | Buried charting, dead nav config, 3 chart components, invisible toasts |
| Accessibility | C− | Radix base good; unlabeled icon buttons, colour-only status, 32px targets |
| Performance | D+ | 89% client components; full 5,497-string i18n shipped per page; images unoptimized |
| Ops / installability | D | Postgres code on a MySQL install stack; no CI in repo; 206 unit tests red |
| Test suite | C | Broad handler coverage, all mocked DB; 206 failures; ~184 e2e failures admitted in config |

## Verification performed (this audit, live runs)

| Gate | Result |
|---|---|
| `npm run typecheck` | ✅ pass (0 errors) |
| `npm run lint` | ⚠️ 0 errors, **211 warnings** (set-state-in-effect, purity) |
| `npm test` | ❌ **206 failed / 4,487 passed** (21 files, 18 uncaught errors) — e.g. `appointment-form.test.tsx` mocks lack `getDoctorName` after component evolved |
| `npm run build` | ✅ builds all 118 routes |
| Node on this machine | v22.16.0 vs `engines: ^22.22.2 \|\| >=24.15.0` — works, but below declared floor |

---

## P0 — fix before any real clinic relies on this

### Security
1. **Forged Razorpay webhooks settle invoices free.** `webhookSecret` is never settable (no writer, no settings field); verification falls back to HMAC with `''` — a key anyone can compute (`app/api/webhooks/payment/[provider]/route.ts:102`, `lib/payment-gateways/razorpay.ts:98-101`). Exploit: start checkout, abandon, POST forged `payment.captured`.
2. **Unauthenticated cross-clinic survey disclosure.** Auth commented out, no `hospitalId` scope (`app/api/communications/surveys/[id]/responses/route.ts:86-106`); POST also unauthenticated with spoofable `patientId`.
3. **Plaintext SMTP/SMS credentials readable by any role** incl. `LAB_TECH`, and writable (`app/api/settings/communications/route.ts:9,70`; payment secrets are encrypted — comms secrets are not).

### Clinical safety
4. **Prescription allergy gate is dead code.** API selects no allergies/medical history (`app/api/patients/route.ts:69-80`); UI reads flat `patient.allergies` that never arrives; printed Rx allergy line never renders. Server does zero dosage/allergy/interaction validation; the only "check" is an opt-in LLM panel that fails open (`{safe:true}` on parse error) and is blind to history/meds.
5. **Prescriptions hard-deletable, numbers recycled.** DELETE erases issued Rx (audit snapshot survives, record doesn't); numbering is max+1 so deleting newest reuses its number (`app/api/prescriptions/route.ts:116-125`). Same pattern: treatments, plans, appointments.
6. **Odontogram rejects primary teeth** (adult-only 11–48 whitelist; UI renders 32 adult teeth) — a child's abscessed 74 cannot be charted. UI offers `EXTRACTION_NEEDED`/`VENEER` that Prisma rejects (500 on save) while patient chart omits `ABSCESS`/`PERIODONTAL`. Three chart components, three vocabularies, three colour systems; the best one (`odontogram.tsx`, paediatric mode, per-tooth aria-labels) is imported nowhere.
7. **"Offline sync" does not sync.** Banner Dismiss executes `localStorage.removeItem`; no replay exists. Writers store `{id, at}` with no action type; `saveVisitChart` hardcodes condition `CARIES` and Rx dosage `"As directed"`, accepts invalid FDI (19, 29…), and never clears PHI from localStorage after success. **Delete it or build it honestly — current copy ("queued until network is back") is false.**

### Money
8. **Every manual money path is non-transactional read-modify-write** (payment, refund, installment-pay): crash or double-click = divergent ledger; two concurrent ₹10,000 payments on a ₹10,000 balance both record. Partial refund marks whole payment REFUNDED and blocks future refunds; accountant can force PENDING→COMPLETED with no gateway verification; installment accepts ₹1 against ₹10,000 dues.
9. **GST integrity:** client-set rates/discounts unbounded (negative discount *increases* total); invoice can go PENDING→PAID with `paidAmount=0`; issued invoices hard-deletable; numbering queries across hospitals and wraps at 9999; place-of-supply guessed from defaulted `Patient.state="Tamil Nadu"`; float arithmetic → ₹0.01 drift between components.
10. **Payment plans:** down payment stored but never posted (patient "pays in full," invoice still shows balance); interest charged once, not amortised; rounding can produce **negative final installment**; no unique constraint prevents two ACTIVE plans per invoice.
11. **Settlement DB guarantee missing:** `gatewayOrderId` indexed, not unique; no isolation level; amount never bound to reserved order; Razorpay `authorized` (not captured) counts as paid; public-verify doesn't recheck link expiry (also see P0-1).

### Installability / ops
12. **Database split-brain:** schema + runtime are PostgreSQL (`prisma/schema.prisma:14-16`, `@prisma/adapter-pg`) but `migration_lock.toml`, all 11 migrations, `docker-compose.yml` (mysql:8.4), `.env.example`, and `scripts/backup.sh` (mysqldump) are MySQL. A fresh `docker compose up` per docs cannot migrate or connect; existing MySQL clinics have no migration path. My own check confirmed the mismatch.
13. **No CI in repo** (no `.github/`, despite README badges for CI/CodeQL), husky wired but no `.husky/` hooks committed, `playwright.config.ts:29-31` admits ~184 failing e2e specs, visual baselines gitignored. Seed creates `Admin@123` with **no production guard** (`prisma/seed.ts:68`).

---

## P1 — hardening (grouped, all evidence-backed in sub-audits)

**Security/RBAC:** unauthenticated device ingestion (anyone with a device id injects readings, flips status ONLINE); unsigned OAuth `state` in calendar callbacks → bind attacker's calendar to victim staff; 184 `requireAuthAndRole()` call-sites pass no role list — verified unrescued: patient update/deactivate, payment create/verify/link, bulk SMS/email send, AI chat financial intents, full report export; public booking has no proof of phone ownership; cron cleanup authenticates `Bearer undefined` when `CRON_SECRET` unset; cross-tenant FK injection via body-supplied `treatmentId`/`referredPatientId`; settlement amount not bound to reserved order; signup/invite endpoints unthrottled; only **26/207** route files validate with zod, only **7/207** rate-limit; CORS `*` + credentials; no CSP/HSTS in Next headers (Caddy covers self-host only).

**Clinical:** reschedule path double-books (exact-time equality check only, no transaction — create path is exemplary, copy it); clinic timezone ignored in date columns (UTC server mis-dates 5.5h/day of IST); wait-time shows fictitious 0; lab status any→any via two routes; chart edits reset `diagnosedDate`, hard DELETE contradicts "soft delete" comment; sterilization PASS-by-default, expiry never blocks use, inventory lost-update race (two chairs consume 6+6 from stock 10 → both write 4); treatment doctorId client-supplied (anyone attributed to anyone); plan items replaced non-transactionally; tooth numbers unvalidated free strings.

**Frontend/UX (doctor feedback mapped):** charting buried (Today ghost "Chart" button → Overview tab → "Open chart" → modal-per-tooth that **defaults to CARIES**); no smart-plan/chip UI exists in this codebase — Dr Prem's requested editable diagnosis/plan/advice chips were never ported (what exists is safe-but-manual Textareas; AI assist output can't even insert into fields); Rx "PDF" is `window.print()`; plan items become static after adding (edit = delete + re-add); Sonner toasts in 6 files but no `<Toaster/>` mounted — save confirmations invisible; **zero** `error.tsx`/`not-found.tsx`; subItems in nav config defined but never rendered (whole modules URL-only, `/staff/invites` has no page); three competing primary colours (Aegean/teal/slate-950 per screen); Today board `min-w-[1080px]` breaks tablets; `h-8` targets 201× vs own 44px rule; patient header = 10+ same-weight actions incl. destructive Erase next to Book; dark-mode controls are no-ops under forced light theme; `images.unoptimized`, 0 `next/image`, only 2 `next/dynamic` in app.

**Ops:** 7 of 8 crons have no shipped scheduler (reminders silently never run on Docker default); outbox can strand rows in QUEUED forever (claim-before-send, no sweeper); BullMQ worker not in Docker image (docs admit it — trap for operators); no SIGTERM handling; 23 list routes still uncapped (`?limit=100000`); 52 sites return raw error messages to clients; 87 Cascade / 0 Restrict in schema; missing FK indexes (`InvoiceItem`, `PrescriptionMedication`, `PurchaseOrderItem`, `Waitlist`…) — painful specifically on Postgres; no coverage thresholds; 125 test files `@ts-nocheck` and tests excluded from typecheck; "integration/database" tests fully mocked (real tenant isolation never proven against a DB); one tautological deployment test asserts hard-coded MySQL strings while schema is Postgres; backups unencrypted, unscheduled, same-machine.

**DPDP/AI:** anonymize leaves MedicalHistory/documents/chart intact (incomplete erasure); export omits documents/medical history (incomplete DSAR); no breach-notification workflow; AI context-builder sends name, HIV/pregnancy, allergies, meds to OpenRouter with no de-identification evidenced.

---

## What's genuinely strong — keep, don't rewrite

- **Money at rest:** 0 Float, 126 Decimal fields; tenant-scoped uniques (`[hospitalId, invoiceNo]`).
- **Gateway settlement design** (reserve-at-order, verify-then-trust, timing-safe compare, idempotency intent) — needs P0-1 + unique constraint to be true.
- **Appointment creation:** Serializable tx, overlap math, P2034 retry, typed 409 — the pattern everything else should copy.
- **Global Prisma audit extension** with secret masking + transaction-aware logging; patient soft-delete; OTP design (CSPRNG, HMAC-bound, attempt-capped).
- **Storage/path-traversal defences**, health/ready split, compose secret gating, non-root container, outbox claim-before-send design, backup/restore script quality.
- **Frontend primitives:** Radix/shadcn kit, confirm hook used correctly in 16/16 files, focus rings, `aria-current`, i18n parity (5,497 keys × 3 locales), good skeleton patterns on patient/treatments pages, server-rendered landing.
- 222 indexes; test breadth at handler layer (90 API test files genuinely exercise logic — against mocked DB).

---

## Remediation order (phased)

**Week 1 — stop the bleeding (all small, surgical):**
1. P0-1 webhook secret (make it settable + required; fail closed when unset), P0-2 survey auth+scope, P0-3 comms-secrets RBAC+encryption. Cron cleanup fail-closed while there.
2. Delete/disable fake offline sync + quick-chart localStorage Rx; chart default condition CARIES → none.
3. Mount Sonner Toaster or migrate 6 files to Radix toast; add `error.tsx`/`global-error.tsx`/`not-found.tsx`.
4. Seed production guard; pin `DENTAL_ERP_VERSION` in `.env.production.example` (kill `latest`).

**Weeks 2–3 — patient safety:**
5. Unify on existing `Odontogram` (paediatric FDI 51–85, surface↔tooth compatibility, condition/treatment taxonomy split); delete other two charts; fix API whitelist + surfaces payload mismatch.
6. Prescription safety gate (server-side allergy check from MedicalHistory, dosage bounds, med-row completeness warning); fix dead allergy plumbing (API select + UI field); immutable Rx with revision/supersedes, sequence-based numbering, no hard delete.
7. Editable plan/advice chips per Dr Prem (port the flow: chips suggest, fields always editable, manual text never silently erased, AI assist inserts into fields); real Rx PDF generation; rename `window.print` honestly meanwhile.
8. Transactional money paths (copy appointment-create pattern): payment/refund/installment in Serializable tx with unique idempotency keys; payment-plan down-payment posting + rounding guards; gateway order unique constraint + amount binding + captured-only.

**Weeks 4–6 — installability & scale-out:**
9. Resolve DB split-brain one way (recommend: complete Postgres pivot — compose service, regenerated migrations, pg_dump scripts, env templates, data-migration note for MySQL clinics).
10. Land CI (lint/typecheck/vitest/real-DB migration test/container build), commit husky hooks, burn down or quarantine 184 e2e failures, fix 206 red unit tests (start with mock drift), add coverage thresholds after real-DB suite exists.
11. Ship cron scheduler (compose profile or in-app timer like outbox), outbox QUEUED sweeper, SIGTERM handling, shared pagination helper → 23 uncapped routes, zod schemas for 118 mutating routes, FK indexes listed above.

**Weeks 6–12 — enterprise polish:**
12. Shell: one primary colour, working submenus (~7 top items/role), Today as single home, 44px chairside targets, Header Book CTA, responsive Today lanes (no 1080px min-width).
13. Patient visit golden path: doctor lands on Chart with visit-context header, one Odontogram everywhere, palette-first charting with aria-live save status, dirty-form guards.
14. Perf: server components for list/detail data, per-namespace i18n slicing, dynamic-import recharts/imaging/AI, `next/image` on, lazy QR.
15. A11y sweep to AA (labels lint rule, Radix-only modals, `aria-invalid/describedby`, tooth aria-labels, reduced-motion kill-switch); Indian locales (hi-IN first) + extract hard-coded strings from queue/patient header/shell.
16. DPDP completion: true erasure scope, complete DSAR export, breach workflow, AI de-identification + opt-out.

## Suggested acceptance metrics
- 0 P0s open; unit suite green in CI; e2e failures = 0 or explicitly quarantined with issues.
- Cross-tenant authorization proven against a **real DB** (not mocks) for every `[id]` route.
- Prescription allergy banner renders from MedicalHistory in UI **and** print/PDF — tested with allergic fixture patient.
- Money: `ΣPayments = invoice.paidAmount` invariant under concurrent double-submit test.
- Doctor charting: Today → charted tooth in ≤3 taps, 0 modal forms, autosave visible.
