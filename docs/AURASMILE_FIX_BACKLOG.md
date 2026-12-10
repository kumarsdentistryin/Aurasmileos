# AuraSmile OS — Fix Backlog (assignable to AI agent)

Source: `docs/AURASMILE_AUDIT_V2.md` (HEAD `1e801a4`). Work top-to-bottom within each batch.
Rules for the agent: read the listed files first; smallest diff that passes acceptance; no drive-by refactors; run `npm run typecheck`, targeted tests for touched areas, lint on touched files; never claim done without running it. If a DB migration is needed, add it under `prisma/migrations/` with a dated name and note it in the PR/commit.

---

## BATCH A — Security stop-the-bleeding (do first, all small)

- [ ] **A1 [P0] Razorpay webhook secret actually works**
  Files: `app/api/webhooks/payment/[provider]/route.ts:102`, `lib/payment-gateways/index.ts:35`, `lib/payment-gateways/razorpay.ts:98-101`, `app/api/settings/billing/gateway/route.ts` (writer).
  Do: add `webhookSecret` to `PaymentGatewayConfig` settings write/read APIs (AES-encrypted like other gateway secrets, masked on read); fail closed (reject webhook, log error) when secret is unset/empty — remove `|| ''` fallback.
  Accept: forged webhook with known-empty/guessed secret is rejected in a test; legit signed webhook settles; unset secret → 401/503, never settles.

- [ ] **A2 [P0] Survey responses auth + tenant scope**
  File: `app/api/communications/surveys/[id]/responses/route.ts:86-106` (GET auth commented out 89-93; POST 14-69 unauthenticated, spoofable `patientId`).
  Do: require auth + role (ADMIN/RECEPTIONIST) on GET; scope query with the survey's `hospitalId` + session hospital check. POST: rate-limit; derive patient from token/session or validate patient belongs to survey's hospital; never trust body `patientId` blindly.
  Accept: unauthenticated GET → 401; doctor from clinic B GETs clinic A survey responses → 403/404; test added.

- [ ] **A3 [P0] Comms credentials: role-gate + encrypt**
  Files: `app/api/settings/communications/route.ts:9,70,54-57,101,122,151`; `app/api/settings/route.ts:17,48-52` (GET returns all raw settings, no role restriction).
  Do: restrict GET/POST to ADMIN (follow existing role pattern in `lib/api-helpers.ts`); encrypt `smtp_password`/`sms.apiKey` at rest using `lib/encryption.ts` (same as gateway secrets); mask on read; `/api/settings` GET must not return secret values to non-admins (preferably never return raw secrets).
  Accept: LAB_TECH/RECEPTIONIST GET → 403; stored value in DB is ciphertext; settings still apply (email/SMS test or unit test).

- [ ] **A4 [P1] Cron cleanup fail-open**
  File: `app/api/cron/cleanup/route.ts:23` — authenticates literal `Bearer undefined` when `CRON_SECRET` unset.
  Do: copy fail-closed pattern from `app/api/cron/outbox/route.ts:19` (`!secret || !process.env.CRON_SECRET` → reject). Also make all cron secret comparisons constant-time (`lib/api-helpers.ts` / `crypto.timingSafeEqual` helper).
  Accept: with env unset, `Bearer undefined` and `Bearer ` → 401; correct secret works.

- [ ] **A5 [P1] Unauthenticated device ingestion**
  File: `app/api/devices/data/route.ts:11-47`.
  Do: require device API key (per-device secret stored hashed on `Device`) or clinic session JWT; rate-limit; cap `data` JSON size; validate payload shape with zod.
  Accept: POST without key → 401; unknown device id → 404 without creating data.

- [ ] **A6 [P1] Calendar OAuth state signing + token encryption**
  Files: `app/api/integrations/google-calendar/auth/route.ts:23-28`, `google-calendar/callback/route.ts:25-27,46-68`, `outlook-calendar/callback/route.ts:25-27,46-68`.
  Do: sign `state` (HMAC, short expiry) server-side; verify signature + expiry + that state user == authenticated session user in callback; encrypt stored OAuth tokens.
  Accept: tampered/expired state rejected; callback without matching session cannot bind tokens to another user.

- [ ] **A7 [P1] Public booking phone verification**
  File: `app/api/public/[slug]/book/route.ts:61-76,125` (books on phone-exists alone; `type as any`, no zod/past-date check).
  Do: send OTP to phone and require verified code before booking (reuse `lib/patient-auth.ts` OTP machinery); zod-validate body incl. no past dates.
  Accept: booking without verified OTP rejected; past-date booking rejected with 4xx.

- [ ] **A8 [P1] RBAC on unguarded handlers**
  Add explicit role lists (match `lib/api-helpers.ts` conventions; internal `session.user.role` checks where already the pattern):
  `app/api/patients/[id]/route.ts:102,185` (update + deactivate), `app/api/payments/create-order/route.ts:11`, `verify/route.ts:11`, `link/route.ts:14`, `app/api/communications/sms/route.ts` POST, `email/route.ts` POST, `sms/bulk/route.ts` POST, `app/api/reports/export/route.ts:367`, `app/api/video/token/route.ts:13`, and AI chat financial intents `record_payment`/`create_invoice` in `app/api/ai/chat/route.ts:88` (enforce skill `allowedRoles` on main intent path, as skills do at `:165`).
  Accept: wrong-role calls return 403; add/extend tests per route (wrong role + right role).

- [ ] **A9 [P1] Cross-tenant FK injection**
  Files: `app/api/patients/[id]/documents/route.ts:185` (`treatmentId`), `app/api/invoices/[id]/route.ts:217` (item `treatmentId`), `app/api/referrals/[id]/route.ts` PUT (`referredPatientId`). Copy the correct pattern in `app/api/treatments/route.ts:211-254`.
  Accept: referencing another hospital's FK id → 400/404; test with two-hospital fixture.

- [ ] **A10 [P1] Rate-limit public abuse endpoints**
  Files: `app/api/public/signup/route.ts`, `app/api/public/invite/accept/route.ts`, `app/api/public/verify-email/route.ts:63-101`, survey POST (A2).
  Do: apply `checkRateLimit` (`lib/rate-limit.ts`) per IP/email.
  Accept: burst requests throttled (429); legit single request unaffected.

- [ ] **A11 [P1] CORS + security headers**
  File: `next.config.js:42-48` — `Access-Control-Allow-Origin: *` with `Allow-Credentials: true` on all `/api/*`.
  Do: allowlist known app origin(s) via env; add CSP + HSTS headers for app responses (keep existing nosniff/frame/referrer/permissions).
  Accept: disallowed origin gets no credentialed CORS approval; headers present on `/` and `/api/health`.

---

## BATCH B — Clinical safety (doctor-facing)

- [ ] **B1 [P0] Prescription allergy plumbing (dead banner)**
  Files: `app/api/patients/route.ts:69-80` (select lacks allergies/medicalHistory), `app/(dashboard)/prescriptions/new/page.tsx:315-319` (reads flat `selectedPatient.allergies`), `app/api/prescriptions/[id]/route.ts:34-36`, `app/(dashboard)/prescriptions/[id]/page.tsx:242-246` (prints `patient.allergies`, always undefined).
  Do: include `medicalHistory` (drug/food/material allergies) in patient select; UI reads nested `medicalHistory`; print shows allergy line.
  Accept: fixture patient with drug allergy → banner visible on new-Rx screen AND printed Rx; screenshot/test evidence.

- [ ] **B2 [P0] Server-side prescription safety gate**
  Files: `app/api/prescriptions/route.ts:106,146-156`; `schema.prisma:1033` (`Medication.contraindications` never read); `app/api/ai/clinical/route.ts:185-221` (opt-in LLM check fails open with `{safe:true}`).
  Do: on POST, validate dosage/frequency/route/duration (enums + numeric bounds); block or hard-warn when medication matches patient drug allergy / `contraindications`; never silently drop incomplete med rows (warn listing dropped rows — cf. `new/page.tsx:235-237` filter). LLM check may remain as advisory only, must not be the gate, and must fail closed to "unknown — verify manually", not `safe:true`.
  Accept: penicillin-allergic patient + Amoxicillin → blocked/warning requiring explicit override with reason logged in audit; incomplete row → visible warning, not silent loss.

- [ ] **B3 [P0] Prescription immutability + numbering**
  Files: `schema.prisma:975-999` (no status/revision), `app/api/prescriptions/[id]/route.ts:93,110` (hard DELETE any Rx by any ADMIN/DOCTOR), `app/api/prescriptions/route.ts:116-125` (max+1 numbering reuses numbers).
  Do: remove hard DELETE (void/supersede flow: new Rx with `supersedesId`, old marked superseded remains readable); add status + revision fields; numbering via per-clinic sequence/counter inside transaction (same fix pattern for treatments/plans/appointments numbering — grep `slice(-4)` / max+1 generators).
  Accept: issued Rx cannot be deleted via API; deleting/voiding newest does not reuse its number; correction creates linked revision visible in history.

- [ ] **B4 [P0] One odontogram, paediatric FDI, taxonomy fix**
  Files: `components/dental-chart/dental-chart.tsx` (patient tab), `components/treatments/dental-chart.tsx:60-71,184` (offers `EXTRACTION_NEEDED`/`VENEER` not in `schema.prisma:782-797` enum; sends `surfaces:"M,O"` string the API ignores), `app/api/dental-chart/route.ts:126-163,177-204` (adult-only whitelist; boolean surface defaults), `lib/treatment-utils.ts:250-259,349-352`. Best existing component `components/dental-chart/odontogram.tsx` (paediatric mode, per-tooth aria-labels) is unused in prod — adopt it as the single chart (selection mode inside treatment editor too).
  Do: support FDI 51–85 + mixed dentition; surface options per tooth type (no occlusal on incisors, add palatal where needed); split taxonomy condition vs treatment vs existing restoration; API validates tooth+surface+condition combos; resolve contradictory active states (CARIES+FILLED+CROWN).
  Accept: chart deciduous 74 abscess end-to-end (UI→API→DB→reopen); invalid combos rejected 4xx not 500; same tooth shows identical vocabulary/colours on patient + treatment screens.

- [ ] **B5 [P0] Kill or honestly build offline sync**
  Files: `components/layout/offline-sync-banner.tsx:5-43` (Dismiss = `localStorage.removeItem`, no replay), `app/(dashboard)/appointments/queue/page.tsx:188-191,219-268,628-643` (writes `{id,at}` only; hardcodes CARIES + "As directed"; PHI never cleared).
  Do (preferred): remove banner + queue writes + quick-chart localStorage Rx entirely; show honest offline error with retry. (Only if product insists: real outbox with typed actions, replay, conflict surfacing, PHI encryption, clear-on-success — separate scoping task, do not half-do.)
  Accept: no code path claims "queued until network is back" unless replay exists; Dismiss never deletes clinical actions; quick-chart no longer fabricates CARIES/dosage.

- [ ] **B6 [P1] Editable diagnosis/plan/advice (Dr Prem) + chart-first flow**
  Files: `components/treatments/treatment-editor.tsx:549-601,606-614`, `components/treatments/treatment-assist.tsx:506-534` (AI output display-only, can't insert), `treatment-plan-editor.tsx:433-452,593-594` (items static after add; notes not rendered), `treatment-editor.tsx:109-112` (COMPLETED hard-locked in UI for all roles, no amendment path).
  Do: smart-plan/advice chips (Warm Saline Rinse, Soft Diet, Follow-up 7d, Crown Prep Next) that *suggest into editable fields* — tapping never erases typed text, no duplicates, undo per chip; AI assist gets "insert" into fields; plan items editable inline (edit ≠ delete+re-add); amendment flow for completed records (new revision with reason, per B3 pattern); doctor arriving from Today lands on chart (see E3).
  Accept: type text → tap chip → text preserved + suggestion appended visibly → edit → save → reopen shows edited text; tests for chip-append/no-erase.

- [ ] **B7 [P1] Real prescription PDF**
  Files: `app/(dashboard)/prescriptions/[id]/page.tsx:106-108` (`window.print()` labelled as PDF), `lib/services/pdf-generator.ts` (form HTML, unescaped `data.signature:39`).
  Do: generate a true PDF (server-side, reuse existing pdf tooling) for download; escape/sanitize all interpolated fields (incl. signature) in HTML->PDF path; fix age calc (365.25 avg off-by-one, `:143-148`).
  Accept: "Download PDF" yields a valid PDF (magic bytes) in Chrome/Edge with correct patient/doctor/drugs/allergy line; tampered signature field cannot inject HTML into output.

- [ ] **B8 [P1] Treatment attribution + lifecycle**
  Files: `app/api/treatments/route.ts:187-189,222-227` (body `doctorId` unchecked beyond existence), `app/api/treatments/[id]/route.ts:133-171` (any→any status; ADMIN edits cost on COMPLETED invoiced treatment), `[id]/complete/route.ts:40-61` (fabricates start=end).
  Do: derive/validate provider = session staff or DOCTOR/ADMIN active record; enforce status transition map PLANNED→IN_PROGRESS→COMPLETED/CANCELLED; block cost edits after invoicing (credit-note/amendment path instead); TreatmentPlan PUT in one transaction (`app/api/treatment-plans/[id]/route.ts:139-185`), preserve item status when omitted, require consentGivenBy/At.
  Accept: attributing to receptionist rejected; PLANNED→COMPLETED direct rejected; crash-safety of plan PUT covered by tx test.

- [ ] **B9 [P1] Sterilization + inventory integrity**
  Files: `app/api/sterilization/logs/route.ts:75-89,86` (result defaults PASS; cycle № outside tx), `instruments/[id]/route.ts:55-68` (FAIL→AVAILABLE manual PUT), `app/api/inventory/transactions/route.ts:181-231` (absolute newStock write = lost update; no batch ownership/expiry check).
  Do: result required explicit, validate params per method, biological fail ⇒ FAIL; cycle numbering in tx; FAIL instruments unusable until reprocess logged; inventory deduction with conditional decrement (`updateMany where stock>=qty` or Serializable) + batch belongs-to-item/hospital check + expired batch blocked; allow LAB_TECH to log sterilization (remove exclusion `logs/route.ts:48`) with operator = session user.
  Accept: concurrent deductions test (6+6 from 10) never over-commits; expired batch deduction rejected.

- [ ] **B10 [P1] Lab order + chart audit correctness**
  Files: `app/api/lab-orders/[id]/status/route.ts:63-83` and `app/api/lab-orders/[id]/route.ts:184` (two any→any status writers); `app/api/dental-chart/[id]/route.ts:123,159-162` (hard DELETE vs "soft delete" comment); `dental-chart/route.ts:206` (edit resets diagnosedDate); `lib/audit-log.ts:148-150` (200-char clip).
  Do: single status writer with transition map CREATED→SENT→RECEIVED→FITTED (+DELIVERED distinct), role-gated; chart entries soft-deleted only, edits create new entry preserving onset date, add `recordedBy` (schema).
  Accept: CREATED→FITTED rejected; deleted chart entry still retrievable via audit/history.

- [ ] **B11 [P1] Appointment reschedule + timezone + wait-time**
  Files: `app/api/appointments/[id]/route.ts:106,132-163` (PUT: exact-time equality only, no tx, unchecked doctorId) vs correct create `app/api/appointments/route.ts:298-376`; `lib/clinic-date.ts:5-13`, `lib/date-column.ts:7-9` (process-local YMD ignores `Hospital.timezone`, schema:43); `check-in/route.ts:47` (waitTime stored 0, queue shows stored value).
  Do: PUT uses same overlap+Serializable pattern with duration/chair/doctor; all date columns computed in clinic timezone (copy `lib/services/google-calendar.ts:144-266`); wait time computed live from checkedInAt.
  Accept: reschedule into occupied slot → 409; 00:30 IST booking on UTC server dates correctly; waiting patient shows real elapsed wait.

---

## BATCH C — Money integrity

- [ ] **C1 [P0] Transactional manual payment/refund/installment + idempotency**
  Files: `app/api/invoices/[id]/payments/route.ts:137-198` (3 non-tx steps), `app/api/payments/[id]/refund/route.ts:39-112` (partial refund marks whole payment REFUNDED; blocks future refunds; resurrects CANCELLED invoice), `app/api/payments/[id]/route.ts:111-167,230-240` (PENDING→COMPLETED without gateway verification/balance check; REFUNDED deletable), `app/api/payment-plans/[id]/pay/route.ts:35-112` (any amount marks PAID).
  Do: each in Serializable tx (copy appointment-create pattern): re-read balance inside tx, conditional update, create payment + update invoice atomically; idempotency key per request (unique column); partial refund = separate refund record, payment stays COMPLETED with refundAmount, remainder refundable; installment pay requires amount == schedule amount (or explicit partial with remaining balance tracked); remove force-complete path or gate ADMIN+reason+verified gateway status; no delete of payments (void with reason).
  Accept: concurrent double-submit test → exactly one payment, `ΣPayments = paidAmount`; crash-injection between steps leaves consistent ledger; ₹1 installment pay rejected.

- [ ] **C2 [P0] Payment-plan math**
  File: `app/api/payment-plans/route.ts:157-215`; schema `PaymentPlan:2701-2729` (no unique active plan per invoice).
  Do: post downPayment as real Payment + reduce balance at creation; per-period interest (amortised schedule) replacing flat one-time markup; validate interestRate ≥0 bounded, downPayment ≥0 ≤ balance; rounding-safe schedule (last installment absorbs remainder, never negative, minimum-principal guard); unique partial index / tx check for one ACTIVE plan per invoice.
  Accept: ₹10,000 − ₹2,000 DP + 4×0% → invoice ₹2,000 paid by DP, plan sums ₹8,000, final state COMPLETED with zero balance; ₹0.03/60-inst case cannot go negative.

- [ ] **C3 [P0] GST/invoice integrity**
  Files: `app/api/invoices/route.ts:188-197,256-317` (client rates/discount unbounded; negative discount raises total via `lib/billing-utils.ts:266-289`), `app/api/invoices/[id]/route.ts:174-256,359-370` (PUT negative qty accepted; item replacement non-tx; hard delete issued invoice), status PENDING→PAID with paidAmount 0 (`:230-242`), numbering cross-hospital + 9999 wrap (`lib/billing-utils.ts:408-427`), IGST guess (`lib/tax/providers/india-gst.ts:12-37`, `Patient.state` default "Tamil Nadu" schema:524), penny drift (`lib/billing-utils.ts:326-372`).
  Do: server-side rate table per clinic config (client sends selections, not rates); validate discount 0..subtotal, qty>0, price≥0; single rounding strategy (round line → subtotal → tax → total, assert components sum); PAID only via payment path; issued invoices immutable (credit notes), delete only DRAFT; sequences per hospital (DB sequence/counter in tx); tax determination from explicit clinic+patient state with required-field validation, no silent default.
  Accept: negative discount/999% CGST rejected; Σitems=subtotal and cgst+sgst+subtotal=total to the paise on fuzz cases; paid-without-payment state unreachable.

- [ ] **C4 [P0] Gateway settlement guarantees** (after A1)
  Files: `lib/payment-gateways/settle.ts:78-166,90-121,150-157`, `schema.prisma:1143-1159` (`gatewayOrderId` index not unique), `lib/payment-gateways/razorpay.ts:85-101` (`authorized` counts as paid), `app/api/payments/public-verify/route.ts:44-104` (no link usedAt/expiresAt recheck; link marked used after settle outside tx).
  Do: `gatewayOrderId` unique where not null; Serializable tx in settle; reject amount ≠ reserved amount (flag overpay explicitly, don't clamp silently); only `captured` settles (authorized → pending); link expiry/used rechecked inside settle tx, mark-used atomically with settlement; gateway refund actually called from refund route (C1) or manual-refund removed for gateway payments.
  Accept: concurrent verify+webhook double-settle impossible (unique violation handled idempotently = one success); authorized-only payment does not mark invoice paid; expired link verify rejected.

---

## BATCH D — Installability, CI, reliability

- [ ] **D1 [P0] Resolve Postgres/MySQL split-brain (pick Postgres — code already there)**
  Files: `prisma/schema.prisma:14-16` (postgresql) vs `prisma/migrations/migration_lock.toml` (mysql) + all `prisma/migrations/*/migration.sql` (MySQL dialect), `docker-compose.yml:25,60,81` (mysql:8.4), `.env.example:7-11`, `scripts/backup.sh:46-53` (mysqldump), dead `lib/database-url.ts` (MariaDB parser, zero importers).
  Do: Postgres service in compose (+ healthcheck), regenerate migrations from current schema (`prisma migrate diff` → new baseline, keep old MySQL migrations folder clearly archived/renamed with README note), `pg_dump`/`pg_restore` backup scripts, update `.env*` templates + docs + README stack table; delete or repurpose `lib/database-url.ts`; write MySQL→Postgres data-migration note for existing clinics (or state unsupported explicitly).
  Accept: fresh `docker compose -f docker-compose.yml up` on empty machine → migrations apply → app boot → login works; `scripts/backup.sh` round-trips a dump.

- [ ] **D2 [P0] Seed guard + CI + red-suite burn-down**
  Files: `prisma/seed.ts:24,68,104,137` (`Admin@123` etc., no NODE_ENV check), no `.github/` (README badges claim CI/CodeQL), `package.json:66` husky with no `.husky/`, `playwright.config.ts:29-31` (~184 failing e2e), vitest: 206 failing tests at HEAD `1e801a4`.
  Do: seed refuses when `NODE_ENV=production` unless `ALLOW_DEMO_SEED=1`; passwords from env; add `.github/workflows/ci.yml` (lint, typecheck, vitest, build, real-Postgres migration apply on ephemeral service); commit husky hooks via lint-staged config; fix 206 unit failures (start: mock drift e.g. `getDoctorName` in `tests/components/appointment-form.test.tsx`) — or quarantine individually with linked issues, no blanket skips; e2e: fix or `test.fixme` each of ~184 with issue refs; remove tautological `tests/deployment/deployment-config.test.ts` assertions, replace with real file reads.
  Accept: CI green on main; `NODE_ENV=production npm run db:seed` refuses; failing counts trend to 0 with named exceptions only.

- [ ] **D3 [P1] Scheduler + outbox + shutdown**
  Files: `vercel.json` (no crons), `app/api/cron/reminders/route.ts:23-84` (unbounded scan, N+1), `lib/services/outbox.service.ts:77-201` (QUEUED rows stranded if enqueue throws), `lib/queue/*` (worker not in Docker image per `.env.production.example:124-125`), zero SIGTERM handlers.
  Do: ship scheduling for the 7 orphan crons (compose service with curl loop or external cron docs + `vercel.json` crons for Vercel path); paginate cron scans; outbox stale-QUEUED sweeper (requeue after timeout); SIGTERM/SIGINT graceful shutdown (close Prisma/Redis/timers); document "Redis unset = inline" default loudly where BullMQ docs live.
  Accept: fresh Docker install sends a due reminder with zero manual cron setup; killed-mid-enqueue row recovers to PENDING and sends once; SIGTERM drains cleanly.

- [ ] **D4 [P1] API platform sweep**
  Do: shared pagination helper (`lib/api-helpers.ts`) applied to 23 uncapped routes incl. `treatments:44`, `payments:27`, `prescriptions:22`, `staff:23` (?limit cap matching patients fix in 5727824); zod schemas for remaining ~118 mutating routes (prioritise patients/invoices/payments/prescriptions/treatments) — reject unknown enum values, bounds, lengths; stop returning raw `error.message` to clients (52 sites — map to generic + log server-side), unify success/error shapes gradually.
  Accept: `?limit=100000` capped everywhere (test); invalid enum payloads → 400 with field errors on migrated routes.

- [ ] **D5 [P1] DB hardening**
  Files: `prisma/schema.prisma` — 87 Cascade / 0 Restrict; missing FK indexes: `InvoiceItem.invoiceId/treatmentId`, `PrescriptionMedication`, `PurchaseOrderItem`, `Waitlist.patientId/doctorId/procedureId`, `AppointmentReminder.appointmentId`, `LabOrder.labVendorId`, `Treatment.procedureId`, `InventoryItem.categoryId`, `Document.treatmentId`.
  Do: add `@@index` on FK columns (Postgres does NOT auto-index FKs); change Hospital/Invoice cascades to Restrict (tenant/finance deletion protection) with migration; invoice delete → void flow (see C3) making manual deleteMany unnecessary.
  Accept: migration applies on D1 stack; `EXPLAIN` sanity on patient timeline query uses indexes.

- [ ] **D6 [P1] Real-DB tests for auth + tenant isolation**
  Files: `tests/integration/complete-workflows.test.ts`, `tests/database/*` (all mock Prisma), `tests/api/auth-better-auth.test.ts` (header admits manual verification), `vitest.config.ts:13-18` (no coverage thresholds), 125 test files `@ts-nocheck`, tsconfig excludes tests.
  Do: add testcontainers/ephemeral-Postgres suite: signup→login→session, cross-hospital [id] access matrix for top routes, migration apply-from-empty; set coverage thresholds (start low, ratchet); remove `@ts-nocheck` progressively (worst offenders first), include tests in a scoped typecheck.
  Accept: CI runs real-DB suite; cross-tenant tests would fail if any A9-style hole regresses.

- [ ] **D7 [P1] Observability + startup validation + backup automation**
  Files: `lib/logger.ts:15-34` (narrow redaction), `instrumentation.ts`, `app/api/ready/route.ts` (good, but compose healthcheck only uses `/api/health`), `.env.production.example:63,80` (empty NEXTAUTH_SECRET/ENCRYPTION_KEY fail lazily), `scripts/backup.sh:53,109` (unencrypted, same-machine, unscheduled).
  Do: boot-time env validation (fail fast listing missing); widen log redaction (apiKey/secret/token/body/PHI fields) + request/correlation IDs; compose healthcheck → `/api/ready`; encrypted backups (age/gpg) + documented offsite schedule (cron example) + retention; pin `DENTAL_ERP_VERSION` (remove `latest` default, `docker-compose.yml:53,63`).
  Accept: boot with empty ENCRYPTION_KEY exits with clear error; healthcheck reflects DB-down as unhealthy; backup file is encrypted and restore-verified in D1 test.

---

## BATCH E — Frontend / UX (after B6 chart unification)

- [ ] **E1 [P0] Feedback that actually appears + error boundaries**
  Files: Sonner callers in 6 files with no `<Toaster/>` mounted (`app/layout.tsx:97`, `components/providers.tsx:21-28`); swallowed failures `queue/page.tsx:149-173`, `treatments/page.tsx:220-235`; 0 `error.tsx`/`not-found.tsx` in 118 pages.
  Do: mount one toast system (delete other call sites); failures toast + `logger`/console with recovery action; add `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`, per-segment `loading.tsx` (replace single generic dashboard skeleton).
  Accept: patient-form save confirmation visible; any page throw renders branded recovery screen, not Next default.

- [ ] **E2 [P0] Navigation that reaches everything**
  Files: `config/nav.ts:143-396` defines `subItems` but `sidebar.tsx:106-169`/`mobile-sidebar.tsx:81-112` never render them; `/staff/invites` (`nav.ts:274`) has no page; `/crm` duplicated with role-different labels; Header lacks Book/New-Patient CTA (`header.tsx:49-63`).
  Do: render working flyout submenus or restructure to ≤7 top items/role (Today, Appointments, Patients, Clinical▾, Front desk▾, Practice▾, Settings); fix/remove dead hrefs; deduplicate `/crm`; Header primary CTA "New appointment"; single home = queue page (kill `/dashboard` redirect hop, `dashboard/page.tsx:5`).
  Accept: every route in `config/nav.ts` reachable in ≤2 clicks by its role; no dead links (link-check test).

- [ ] **E3 [P1] Today board + patient header golden path**
  Files: `queue/page.tsx:451-458,571-572,395-737` (ghost Chart button last; `min-w-[1080px]` breaks tablets; h-8 targets), `patients/[id]/page.tsx:205,462-642` (default Overview tab; 10+ equal-weight actions incl. Erase record `:490-597`; tab labels vanish <sm).
  Do: responsive lanes (4col→2×2→1col); Chart = primary action, lands doctor directly on chart tab with visit-context header (appointment/complaint/chair); ≥44px chairside targets (raise Button `sm/icon` sizes in `components/ui/button.tsx:19-22` to 44px for clinical contexts — design-system rule `design-system/MASTER.md:17`); patient header: primary actions grouped, Erase → Settings danger zone; tabs keep text labels at all widths.
  Accept: tablet 1024px no horizontal scroll; Today→charted tooth ≤3 taps; destructive action not in primary row.

- [ ] **E4 [P1] One visual system**
  Files: `app/globals.css:310` (--primary Aegean) vs teal shell (`sidebar.tsx:125-159`) vs slate-950 CTAs (`queue/page.tsx:395`, `login/page.tsx:191`); 1,932 raw palette classes, 70 hex values, 9 h1 grammars, per-domain rainbow status configs (`lib/appointment-utils.ts:10-99`, `lib/treatment-utils.ts:14-233`).
  Do: pick ONE primary (recommend Aegean token); define `--status-*` tokens consumed by Badge/lanes/lists; retire rainbow utils; single `PageHeader` component; kill dead dark-mode machinery or un-force theme (`providers.tsx:22` forcedTheme light vs Settings Appearance card `settings/page.tsx:139-147`); fix Settings version string (says 1.0.0, package 4.0.0).
  Accept: primary button looks identical on login/Today/patient/billing; status colours consistent across screens (visual spot-check list).

- [ ] **E5 [P1] A11y AA sweep**
  Evidence: `aria-label` 46 total, `aria-live` 0, skip-link 0; unlabeled icon buttons (`appointments/page.tsx:581-583`, `calendar-view.tsx:414-419`); hand-rolled modals without focus trap (`command-bar.tsx:52-86`, `mobile-sidebar.tsx:43-44`, inventory modals); colour-only chart status (`dental-chart.tsx:140-188`); `h-8`×201.
  Do: migrate hand-rolled overlays to Radix Dialog; tooth buttons `aria-label="16, caries, mesial occlusal"` (pattern exists in unused `odontogram.tsx:93`); icon-button label lint rule; form errors `aria-invalid`+`aria-describedby`; global reduced-motion covering pulse/spin/blur; dirty-form `beforeunload` on Rx/treatment editors.
  Accept: axe-core pass (suite exists in `tests/accessibility` — make it gate) on golden-path pages; keyboard-only charting possible.

- [ ] **E6 [P1] Performance architecture**
  Files: 199/223 prod files `'use client'`; `next.config.js:13-15` images unoptimized + 0 `next/image`; 2 `next/dynamic` total; root layout ships full 5,497-string i18n catalogue (`app/layout.tsx:88-94`); recharts static in 1,140-line reports page (`reports/page.tsx:29-43`); `qrcode` in invoice client bundle.
  Do: server components fetch data for list/detail pages, client islands only for interactive parts; slice i18n per namespace; `dynamic()` recharts/imaging/AI/command-bar; enable image optimization, replace `<img>` logos/avatars; lazy-load QR at checkout. (Copy ExcelJS server-only pattern `lib/export-utils.ts:38`.)
  Accept: Reports/Today route JS measurably reduced (report before/after); `next/image` used for logos; pay page no longer imports all 3 catalogues.

- [ ] **E7 [P2] i18n completion for India**
  Files: hard-coded English in landing (549 lines), Today lanes (`queue/page.tsx:77-96,330-458`), patient header actions, shell/breadcrumb/search labels; locales only en-IN/en-US/de-DE.
  Do: extract golden-path strings to messages (parity maintained); add `hi-IN` first, then ta/te/mr/bn per market priority — before further European locales.
  Accept: Today + patient header fully localizable; locale parity test green with new locale.

---

## BATCH F — Compliance (DPDP / AI)

- [ ] **F1 [P1] Complete DPDP erasure + DSAR**
  Files: `app/api/patients/[id]/anonymize/route.ts:27-48` (leaves MedicalHistory/documents/chart/forms; audit snapshots retain identifiers `lib/audit-log.ts:294-302`), `app/api/patients/[id]/export/route.ts:17-22` (omits documents/medical history).
  Do: anonymize scrubs identifiers across all patient-linked tables + files (storage objects) while keeping invoice integrity via tokens; export includes documents + medical history + chart; audit log stores pseudonymised refs post-erasure (legal-hold exception documented in code).
  Accept: after anonymize, no name/phone/email/DOB/findable in DB or storage for that patient; export bundle complete (manifest test).

- [ ] **F2 [P1] AI PHI minimisation**
  Files: `lib/ai/context-builder.ts:63-82,120-126` (name, HIV/pregnancy, allergies, meds → OpenRouter), `app/api/data-import/ai-mapping/route.ts` (sample rows sent).
  Do: strip direct identifiers (name/phone/MRN) before any LLM hop — pass tokenised patient ref; clinical attributes only when feature needs them; per-clinic opt-out honored; log purpose/model in audit.
  Accept: captured outbound payload in test contains no name/phone; opt-out clinic → no AI calls with patient context.

- [ ] **F3 [P2] Breach/incident workflow + enumeration oracles**
  Evidence: no breach workflow anywhere (`breach` grep = 0 in app/lib); enumeration at `send-otp/route.ts:50-55`, `public/[slug]/book/route.ts:67-76`, `public/signup/route.ts:39-44`.
  Do: document + tool a breach record (detect/contain/notify timeline, DPDP 72h readiness); uniform responses on existence-oracle endpoints ("if registered, SMS sent").
  Accept: runbook exists in docs/; oracle endpoints return indistinguishable responses (test).

---

## Suggested agent assignment order
A1–A4 → A5–A11 → B5 (delete fake sync) → B1+B2 → B4 → B3 → B6/B7 → C1–C4 → D1 (Postgres) → D2 (CI+seed) → B8–B11 → D3–D7 → E1–E7 → F1–F3.
Rationale: security holes and fake-sync are one-day fixes with outsized risk; clinical-safety before money only because Rx/charting produce the records money attaches to; Postgres pivot before CI real-DB tests (D6) so CI tests the shipping stack.
