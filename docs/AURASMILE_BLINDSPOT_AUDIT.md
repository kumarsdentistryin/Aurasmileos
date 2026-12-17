# AuraSmile OS — Blind-Spot & Failure-Mode Audit (post-fix pass)

**Date:** 2026-12-10 · **HEAD:** `0532ff2` · **Method:** read-only. Assumed done per owner: Batch A, B1–B5/B8–B11, C1, E1/E2, F1/F3 (spot-verified: webhook fail-closed, survey auth+scope, error boundaries exist, fake offline-sync deleted, CI present, typecheck passes). Findings below are residuals/new edges only. C2/C3/C4/D-batches were NOT in the assumed-done set and appear where relevant.

**Headline:** cross-tenant direct reads are clean (no P0). The remaining P0s concentrate in (a) money paths adjacent to the C1 fix, (b) a public-booking overlap hole, (c) an inventory commit-on-error bug, and (d) three production-runtime traps that break a fresh Vercel deploy or a normal new clinic.

---

## P0 — Cross-tenant: none direct. Residual FK-injection siblings are P1 (below).

## P0 — Data-loss / money / clinical edges

1. **Gateway settle never binds amount/balance/invoice-state → double-settle double-charge.**
   `lib/payment-gateways/settle.ts:89,116-121,150-157`; `prisma/schema.prisma:1158` (`gatewayOrderId` @@index, not unique). Two reserved orders (₹11,800 each) both paid → both settle: `paidAmount=23,600` on ₹11,800 invoice, balance clamped 0. Nothing invalidates order1 when order2 created (`app/api/payments/create-order/route.ts:57`, `public-order/route.ts:82`).

2. **Concurrent verify+webhook duplicate COMPLETED payments.** `lib/payment-gateways/settle.ts:89-148` default isolation, findFirst-then-insert, no unique constraint; reservation best-effort (`create-order/route.ts:90-103` logs failure, proceeds). Both insert ₹11,800 COMPLETED → revenue reports overstate by ₹11,800.

3. **Invoice PUT marks PAID with zero payments (no CAS).** `app/api/invoices/[id]/route.ts:134-140,250-281`. PENDING ₹11,800 → PUT `{status:"PAID"}` allowed, `paidAmount` stays 0; outstanding report (`app/api/billing/reports/route.ts:320-324`) drops the debt. Inverse: PARTIALLY_PAID → CANCELLED orphans collected cash.

4. **Payment-plan pay trusts client amount + stale snapshot.** `app/api/payment-plans/[id]/pay/route.ts:35-133`. `{amount:1}` pays a ₹50,000 schedule and marks it PAID; `amount:-5000` accepted (payment −5,000, schedule PAID free); concurrent pays of different schedules overwrite each other via pre-tx snapshot at `:37,116`; same-schedule double-pay orphans first Payment. No idempotency lookup despite `transactionId` stored.

5. **Phantom down payment (C2 leftover).** `app/api/payment-plans/route.ts:168-182,221-257`. Down payment excluded from schedules, never posted as Payment, invoice never credited. ₹11,800 invoice, DP ₹1,800, 2×₹5,000 paid → plan COMPLETED, invoice still shows ₹1,800 balance PARTIALLY_PAID — collectible twice or pocketed with no receipt.

6. **Refund: non-transactional, no gateway call, lost updates.** `app/api/payments/[id]/refund/route.ts:39-112`; `initiateRefund` defined in `razorpay.ts:115`/`phonepe.ts:142`/`paytm.ts:190`, zero production callers. Concurrent refunds of two payments on one invoice → last-writer-wins invoice (refunded patient re-billable); gateway refunds never initiated (books say refunded, card never refunded); partial refund terminal (remainder unrefundable, `:53-67`).

7. **Public booking: no doctor-overlap check.** `app/api/public/[slug]/book/route.ts:149-189`. Only same-patient+exact-time dedupe. Two OTP patients book same doctor 10:00 (and 10:15 inside a 10:00–10:30) → all 201 SCHEDULED. Concurrent requests race `appointmentNo` generation (`:169-175`) → unique-violation 500 instead of clean rejection.

8. **Inventory batch-failure commits the decrement (return ≠ rollback).** `app/api/inventory/transactions/route.ts:205-235`. Item 100→90 commits; batch CAS (remainingQty 5 < qty 10) fails → `return {status:400}` inside `$transaction` **commits**. 10 units vanish, no StockTransaction row, batch/item forever disagree. Repeatable stock drain with zero audit.

## P1 — Money/clinical residuals

9. **Razorpay `authorized` settles as paid; amount/order binding absent on verify.** `lib/payment-gateways/razorpay.ts:83-94` (captured OR authorized), `app/api/payments/verify/route.ts:74-84`, `settle.ts:118-121`. Authorize-then-failed-capture → invoice PAID, no funds; `payment.order_id` never checked vs supplied orderId.

10. **Settle resurrects REFUNDED payments.** `lib/payment-gateways/settle.ts:100-148`; webhook `app/api/webhooks/payment/[provider]/route.ts:91-93`. Only COMPLETED short-circuits; delayed webhook after refund flips REFUNDED→COMPLETED and re-credits invoice. Refund erased.

11. **public-verify: no link expiry/used recheck; amount fallback to full link amount.** `app/api/payments/public-verify/route.ts:44-104` (vs `public-order/route.ts:61-72` which checks); fallback `:93` uses link-creation balance snapshot; link marked used outside settle tx `:100-104`. Expired link settles; ₹100 partial order can settle ₹11,800 credit; two links on one invoice both payable (compounds P0-1).

12. **Manual PUT completes PENDING payments without gateway proof; negative balance stored.** `app/api/payments/[id]/route.ts:99-136,167-182`. Pending online row force-completed after cash payment → `paidAmount=23,600`, `balanceAmount=-11,800` (no clamp `:119`); invoice updated before payment, outside tx.

13. **Payment DELETE destroys REFUNDED records; deleting PENDING breaks webhook mapping.** `app/api/payments/[id]/route.ts:229-240`. Refund history erased from reports; deleted reserved row → later capture webhook finds nothing, returns 200, money taken, invoice never settled.

14. **Invoice PUT item replacement non-tx + unvalidated.** `app/api/invoices/[id]/route.ts:142-149,173-207,232-281`. Negative qty/price accepted on PUT (POST validates); crash between deleteMany/createMany leaves zero items + old totals; race with payment recording → `balanceAmount=-4,000`. POST residual: `items[].treatmentId` unchecked (`app/api/invoices/route.ts:327-336`; PUT fixed at `[id]:219-230`).

15. **GST rates/discounts client-trusted (C3 leftover).** `app/api/invoices/route.ts:190-191,281-282`; `app/api/invoices/[id]/route.ts:151-156,181-184`; `lib/tax/providers/india-gst.ts:30-32`; `lib/billing-utils.ts:266-289`. `cgstRate:0/sgstRate:0` → ₹100,000 invoices without 18% GST; negative rates bill below pre-tax price; PUT negative discount (₹−5,000 on ₹10,000) → total ₹17,700 vs correct ₹11,800.

16. **Number generators break permanently at 10,000/month.** `lib/billing-utils.ts:402-428,431-457,460-486`. `parseInt(slice(-4))+1` + lexical `desc`: after `…-9999` and `…-10000` exist, generator forever recomputes 10000 → unique violation → all invoice/payment/claim creation 500s until month rollover. Also global across hospitals (no `hospitalId` filter) — see P1-24 leak.

17. **Paise drift: totals from unrounded floats, components rounded separately.** `lib/billing-utils.ts:326-375`; `app/api/invoices/route.ts:333`; `app/api/invoices/[id]/route.ts:244`. Verified: invoice components display ₹21.78 while `totalAmount=21.77`; `unitPrice=10.005×2` stores amount 20.01 against row 2×10.01=20.02. Needs >2dp input or odd-cent discount splits (both API-reachable).

18. **Invoice DELETE races payment recording; hard-deletes financial rows non-tx.** `app/api/invoices/[id]/route.ts:365-393`. Pre-read "no completed payments" → payment commits in window → deleteMany deletes COMPLETED payment + invoice. ₹11,800 cash with zero records.

19. **Payment idempotency scoped too narrowly.** `app/api/invoices/[id]/payments/route.ts:109-142`; `Payment.transactionId` no unique/index (`schema.prisma:1120-1159`). Same UPI txnId on a second invoice credits twice; pay→refund→retry same key re-credits (lookup requires COMPLETED).

20. **Duplicate ACTIVE payment plans + unbounded interest (C2 leftover).** `app/api/payment-plans/route.ts:157-182,221-257`; no unique on invoice (`schema.prisma:2724-2728`). Concurrent creates → two ACTIVE plans (₹23,600 scheduled on ₹11,800 debt); `interestRate:-100` → all schedules 0.00, plan completes free; `1000` → Decimal overflow 500.

21. **Plan waive/cancel races pay; waive-all completes plan, debt untouched.** `app/api/payment-plans/[id]/route.ts:147-220`. Waive updates by id with no status guard/no tx; pay+waive same installment concurrently → money kept AND installment "waived". Collections sees ₹0 while invoice still duns patient ₹118,000.

22. **Insurance claims: amounts unbounded vs invoices, editable after SETTLED, double-claiming.** `app/api/insurance-claims/route.ts:189-253`; `app/api/insurance-claims/[id]/route.ts:182-222`. ₹10,000 invoices → claim/approved/settled ₹99,999,999 via defaults; same invoices re-linked to second claim (UPDATE at `:249-252` no already-claimed check). Reports inflate by ~₹1e8 fictitious receivable.

23. **Pre-auth: any→any status, unbounded approvedAmount, annual max never consumed.** `app/api/pre-authorizations/[id]/route.ts:71-87`; `route.ts:76-108`; `app/api/patients/[id]/insurance/route.ts:145-155`. DENIED → PUT APPROVED ₹90,000,000 accepted; `usedAmount/remainingAmount` have no writer in claim/pre-auth flow — ₹50,000 annual max unenforced end-to-end. Negative `estimatedCost` accepted; cross-hospital `treatmentPlanId` satisfies FK.

24. **Loyalty double-spend + minting.** `app/api/loyalty/route.ts:96-120`. Balance check outside tx (100 pts, two concurrent −60 → −20 balance); no unique on `referenceId` (replay); sign inferred from `points<0` only → `{type:"REDEMPTION", points:+100000}` mints points.

25. **Prescription supersede targets another patient's Rx.** `app/api/prescriptions/route.ts:238-264`. Lookup `{id, hospitalId}` only; prior Rx (different patient, same hospital) gets false SUPERSEDED stamp + audit entry. Integrity hole in the one remaining mutation path on issued Rx.

26. **Treatment cost client-trusted; ADMIN edits COMPLETED clinical fields; complete-endpoint bypass.** `app/api/treatments/route.ts:284` (`cost:-5000` stored; `cost:0` silently→basePrice; flows into unbilled-treatments invoice suggestions `app/api/billing/unbilled-treatments/route.ts:92` → ₹1.00 invoice for ₹50,000 procedure); `app/api/treatments/[id]/route.ts:132-199` (ADMIN skips completed-edit block, rewrites diagnosis/findings on COMPLETED); `app/api/treatments/[id]/complete/route.ts:41-61` (PLANNED→COMPLETED direct, fabricated startTime).

27. **Treatment plans: any→any status, client consent flag, non-tx item destruction.** `app/api/treatment-plans/[id]/route.ts:121-183`. PUT `{status:"COMPLETED", consentGiven:true, items:[bogus procedureId]}`: items deleted, createMany FK-fails **after** delete → plan item-less with stale estimatedCost; other-hospital procedure id links and counts ₹0. No tx across delete→create→update (`:185`).

28. **Appointment residual double-book paths** (main POST/PUT overlap logic verified sound):
    (a) Status-only resurrection: `app/api/appointments/[id]/route.ts:112-113,161-167,204-225` — PUT `{status:"SCHEDULED"}` on CANCELLED appt whose slot was rebooked skips overlap check (no scheduling fields); no transition map (COMPLETED→SCHEDULED allowed).
    (b) Chair 0 excluded from chair-overlap: `[id]/route.ts:172,185` — reschedule into chair 0 checks doctor only.
    (c) Check-in overwrites cancellation: `app/api/appointments/[id]/check-in/route.ts:20-55` — update by id, no status CAS; concurrent cancel+checkin → CHECKED_IN over CANCELLED over a rebooked slot.
    (d) AI executors: `lib/ai/command-executors.ts:195-227,317-342` — exact-time equality only, 10:30 passes against 10:00+60m; reschedule writes `RESCHEDULED` which main booking excludes from occupancy → double-book.
    (e) Data import: `app/api/data-import/commit/route.ts:515-530` — direct create, `row.status` trusted, zero overlap check.

29. **Inventory residual:** ledger `previousStock/newStock` from pre-lock read under default isolation doesn't foot under concurrency (`app/api/inventory/transactions/route.ts:166-198,237-258`); `supplierId` unverified (cross-hospital FK links); client `unitPrice` verbatim (`-500` on PURCHASE 100 → totalPrice −50,000 valuation distortion).

30. **Decimal(10,2) ceiling reachable → 500s, worse on PUT.** `app/api/invoices/route.ts:232-239,272-336`; `app/api/payment-plans/route.ts:180-182`. Qty 100,000 × ₹99,999,999.99 → overflow 500 (legit >₹10cr corporate invoice unissuable); PUT replaces items first, then totals update throws → new items under old totals persist.

## P1 — Cross-tenant residuals (FK pass fixed one sibling, missed the other; prerequisite: attacker knows victim cuid — realistic for ex-staff; staff cuids are public via public-doctors)

31. **Lab-order PUT patient+vendor unchecked.** `app/api/lab-orders/[id]/route.ts:192-193` (POST verified at `route.ts:187-209`). Read-back leaks victim patient name/phone/email (`[id]/route.ts:38-46`) + vendor commercial details (`:28-37`).

32. **Document PATCH treatmentId unchecked.** `app/api/patients/[id]/documents/[documentId]/route.ts:132-134` (POST verifies `:159-171`). Read-back leaks victim treatment procedureNotes (`documents/route.ts:58-70`).

33. **Invoice POST `items[].treatmentId` unchecked** — see #14 (`app/api/invoices/route.ts:329` vs PUT fixed `[id]:209-230`).

34. **Form submission patientId unchecked → PDF leak.** `app/api/forms/route.ts:84-94` stores body patientId (template verified `:74-82`); `app/api/forms/[id]/pdf/route.ts:38-49` resolves patient by bare id → victim name/phone/DOB.

35. **Inventory item categoryId/preferredSupplierId unchecked** (POST+PUT). `app/api/inventory/items/route.ts:202,220`; `app/api/inventory/items/[id]/route.ts:187-190`. Read-back leaks supplier name/phone/email (`:29-32,97-99`).

36. **Treatment-plan PUT procedureId stored despite scoped lookup.** `app/api/treatment-plans/[id]/route.ts:150-180` (POST rejects unknowns). Read-back leaks victim procedure incl. `basePrice`, pre/post instructions (`:35-53`). (Also #27 non-tx.)

37. **SMS/email templateId stored unchecked; history joins template.** `app/api/communications/sms/route.ts:39-46`→`lib/services/sms.service.ts:114-124,410-414`; email `route.ts:87-96`→`email.service.ts:182-189,348-352`; bulk `sms/bulk/route.ts:35-43`. Victim template name/subject/content returned. Lower-payload same-class: stock-transaction `supplierId` (`transactions/route.ts:255`), patient-insurance `providerId` paths (`patients/[id]/insurance/route.ts:65-87`).

38. **Global billing sequences leak platform volume.** `lib/billing-utils.ts:408-420,437-449,466-478` — no `hospitalId` filter (uniqueness is per-hospital, `schema.prisma:1096,1154,1195`). Any billing user reads platform-wide monthly counts from own invoice number and polls for real-time competitor volume. (Same generators break at 10k — #16.)

39. **OTP-send patient oracle, probed before rate-limit.** `app/api/patient-portal/auth/send-otp/route.ts:45-55` returns distinct 404 "No patient account found" vs 200; throttle at `:61-70` runs after existence check → unlimited unauthenticated phone-at-clinic enumeration.

40. **Data-import staff-email oracle.** `app/api/data-import/validate/route.ts:219-234`; `commit/route.ts:373-381` — `user.findMany({email in […]})` unscoped; reports "already exists" for any platform user → confirms third-party staff account existence pre-commit.

## P0 — Production runtime traps (Vercel)

41. **Fresh Postgres cannot be migrated; Vercel deploy creates no tables (D1 leftover).** `prisma/schema.prisma:15` postgresql vs `prisma/migrations/migration_lock.toml:3` mysql + all migration SQL MySQL dialect (`prisma/migrations/20260127152236_multi_tenancy/migration.sql:2`); `vercel.json:1-4` no migrate build step; `package.json:42` build = `next build`, `:56` postinstall = `prisma generate` only. New Supabase → migrate deploy fails or (skipped) empty DB → every query "relation does not exist". Identical mismatch in `docker-compose.yml:60,81`.

42. **Every onboarded clinic's `workingHours` crashes portal + public slots (500).** Writers store per-day `{monday:{open,close,closed}}` (`app/onboarding/page.tsx:45-53,162`; `settings/clinic/page.tsx:88-95`; `prisma/seed.ts:49-57`). Crashers replace defaults wholesale then deref: `app/api/patient-portal/slots/route.ts:35-42→91-94` and `app/api/public/[slug]/slots/route.ts:44-51→103-106` call `.split` on missing `lunchStart`. Portal book page silently shows no slots (`app/portal/book/page.tsx:92-94`). Correct merge exists only in `app/api/appointments/slots/route.ts:47-66`. Tests pass because they use legacy shape — production data shape crashes.

43. **`NEXTAUTH_SECRET` unset kills whole app at import; probes stay green.** `lib/auth.ts:78` (Better Auth throws with no resolvable secret); imported by `proxy.ts:3` → every matched route dies, while `/api/health` and `/api/ready` (`app/api/ready/route.ts:18`, DB-only) return 200. Split-brain: setting only `BETTER_AUTH_SECRET` fixes staff login but `lib/patient-auth.ts:18` throws (OTP 500), `lib/oauth-state.ts:26` throws, mobile signing encodes `undefined` (`lib/api-helpers.ts:36`, `app/api/auth/mobile-token/route.ts:93`, `lib/i18n/request.ts:106`).

## P1 — Production runtime traps

44. **`ENCRYPTION_KEY` unset/mistyped breaks gateway settings/checkout/webhooks; secrets silently vanish.** `lib/encryption.ts:7-15` throws unless 64-hex; uncaught `decrypt()` at `lib/payment-gateways/index.ts:44,50,57` and gateway settings GET `app/api/settings/billing/gateway/route.ts:37-42`; `decryptSecret` swallows to `''` (`lib/settings/secrets.ts:34-40`) → SMTP/SMS/calendar secrets silently "not configured". Trigger: empty value copied from `.env.production.example:80` or rotation. `/api/ready` stays 200.

45. **Birthday automation trigger is MySQL SQL on Postgres.** `app/api/cron/automations/route.ts:67-72` — `$queryRawUnsafe` with `?`, `MONTH()/DAY()`, `isActive = 1`. Every run errors, hidden by per-automation catch (`:257-265`). No birthday patient ever matched.

46. **PDF data-import calls pdf-parse v1 API on v2 package.** `lib/import/parsers.ts:119-121` vs `package.json:114` (`pdf-parse ^2.4.5` exports named `PDFParse` only). Settings→Import PDF → `pdfParse is not a function`. CSV/XLSX fine.

47. **Uploads >4.5 MB die at Vercel edge despite 10–20 MB app limits.** No server actions exist → `next.config.js:59-61` `bodySizeLimit:'10mb'` is dead config. Handlers allow `patients/[id]/documents/route.ts:151` 10MB, `staff/[id]/documents/route.ts:19` 10MB, `patient-portal/upload-photo/route.ts:39` 10MB, `data-import/upload/route.ts:10` 20MB, all whole-file `arrayBuffer()` in memory → platform 413 before friendly errors. X-ray/scan uploads break in production only.

48. **Cron/AI routes unbounded, no `maxDuration`, no outbound timeouts.** Zero `runtime`/`maxDuration`/`AbortSignal` in repo. Sequential all-hospital loops: `app/api/cron/briefing/route.ts:26,93-101`, `collections/route.ts:54,92-128`, `recall/route.ts:39-80`, `reminders/route.ts:23-93`, `inventory/route.ts:30,51-58` (findMany without `take`); un-timed fetches in `lib/ai/providers/openrouter.ts:26`, SMTP `lib/services/email.service.ts:127-138`, SMS `lib/services/sms.service.ts:214,258,284,324`, gateways `lib/payment-gateways/razorpay.ts:31`, Daily `lib/services/video.service.ts:32`. >1 hospital or one hanging upstream → Vercel 504 mid-loop; partial side effects persist, reruns duplicate notifications (no dedupe `collections:98-109`, `recall:93-113`).

49. **Prisma pool `max:1` serializes all traffic through one connection.** `lib/prisma.ts:32` (`max: isLocal?5:1`, 10s acquire `:34`); dashboard stats fires 21 parallel queries (`app/api/dashboard/stats/route.ts:47,345`) + per-request auth (`lib/auth.ts:221-227`) and i18n (`lib/i18n/request.ts:35-45`) queries; Serializable txs hold the connection (`app/api/appointments/route.ts:299-374`). Concurrent morning load on one warm instance → pool-acquire timeouts → 500s.

50. **Default storage = local disk, broken on Vercel.** `lib/storage/index.ts:38` defaults `local`; `.env.production.example:96` ships `STORAGE_DRIVER="local"`; `lib/storage/local.ts:31,62-63` writes `process.cwd()/uploads` (read-only FS → upload 500). `/tmp` loses files across invocations → DB rows 404. No startup warning.

51. **No cron runs on Vercel as shipped; 2 crons POST-only vs Vercel GET.** `vercel.json:1-4` no crons declared; `app/api/cron/cleanup/route.ts:22` + `automations/route.ts:21` are POST-only (Vercel Cron sends GET → 405); outbox relies on `instrumentation.ts:8-9`→`setInterval().unref()` (`lib/services/outbox-scheduler.ts:61-63`), unreliable on frozen/recycled instances. Reminders/recall/collections silently never execute.

52. **`REDIS_URL` set on Vercel strands mail/SMS in QUEUED forever.** `lib/queue/index.ts:56-62` queues and returns; worker is standalone tsx (`package.json:43`) Vercel never runs. Independently outbox claims PENDING→QUEUED (`lib/services/outbox.service.ts:83-84,171-179`) before dispatch and only re-selects PENDING (`:77-81,134-138`) — no QUEUED sweeper. Enqueue throw or killed function = message stranded permanently.

53. **`NEXTAUTH_URL` unset → localhost links in prod emails/OAuth + literal `undefined/...` URLs.** Fallback group: `lib/auth.ts:79`, `lib/email-helpers.ts:13` (invite/verify/reset links), `lib/services/google-calendar.ts:26`/`outlook-calendar.ts:32`. No-fallback group: `app/api/payments/link/route.ts:90`, `lib/payment-gateways/phonepe.ts:47,49,152`, `paytm.ts:66`, admin webhook URL at `app/api/settings/billing/gateway/route.ts:46,162` (paste into Razorpay → webhooks never arrive). `NEXT_PUBLIC_APP_URL` rescues only group 1 and is in neither example file.

54. **Env vars used in code, missing from both example files:** `NEXT_PUBLIC_APP_URL`; `APP_ALLOWED_ORIGINS` (`next.config.js:12`; only `configuredOrigins[0]` emitted as ACAO `:20` — extra origins silently fail CORS); `GOOGLE_CALENDAR_CLIENT_ID/SECRET` (`lib/services/google-calendar.ts:17,21`), `OUTLOOK_CALENDAR_CLIENT_ID/SECRET` (`outlook-calendar.ts:23,27`); `DIRECT_URL` (`prisma.config.ts:22`) + `POSTGRES_PRISMA_URL`/`POSTGRES_URL` (`lib/prisma.ts:11-13`) — only-`POSTGRES_URL` leaves CLI without datasource, only-pooler-URL runs migrations through pooler; `BEDROCK_AWS_REGION` alias (`lib/ai/providers/bedrock.ts:15`); `DAILY_API_KEY` (dev example only); AWS creds for S3 on Vercel (prod example `:103` says omit for instance roles — Vercel has none); `BETTER_AUTH_SECRET`/`AUTH_SECRET` fallback (#43). Conversely `DB_CONNECTION_LIMIT` (`.env.production.example:39`) referenced by zero code. OIDC split: server gates on `OIDC_ISSUER` (`lib/auth.ts:51-52`), button on build-time `NEXT_PUBLIC_OIDC_ENABLED` (`lib/auth-client.ts:14`) — either alone = dead/absent SSO, no error.

55. **No boot-time env validation anywhere.** `instrumentation.ts:2-9` only starts outbox timer; `/api/ready` checks DB only. Missing `ENCRYPTION_KEY`/`CRON_SECRET`/`NEXTAUTH_URL`/S3 creds/half-OIDC (`lib/auth.ts:63-64` passes `''`) deploy "healthy", fail per-feature at runtime.

56. **Deactivated user/clinic keeps web access till session expiry (≤8h).** `lib/api-helpers.ts:82-112` web branch never rechecks `isActive` (mobile branch does `:50`); check runs at login only (`lib/auth.ts:184-186`); dashboard layout checks neither (`app/(dashboard)/layout.tsx:36-43`). Trigger: deactivate staff/clinic mid-session → full API access continues.

57. **Server-local (UTC) time vs clinic wall-clock in slot logic.** Past-tests use server `getHours()/toDateString()` (`app/api/appointments/slots/route.ts:168-173`, `public/[slug]/slots:127-132`, `patient-portal/slots:115-120`); `Hospital.timezone` never selected there; dashboard "today" = `startOfDay(now)` server-local (`app/api/dashboard/stats/route.ts:37-42`); no `TZ` in `vercel.json` (masked in tests by `tests/setup.ts:124`). IST clinic on Vercel → past evening slots bookable, day boundaries shifted 5.5h.

58. **Rate limits per-instance without Redis.** `lib/rate-limit.ts:67` in-memory fallback; Better Auth limits (`lib/auth.ts:132-144`) no `secondaryStorage`. Default Vercel deploy (no `REDIS_URL`) → throttles multiply by instance count, reset on cold start. (Compounds #39.)

59. **Better Auth adapter still told `provider:'mysql'`.** `lib/auth.ts:77` vs PG schema — adapter keys PG behaviour (insensitive transforms, UUID/array support) off that flag; case-variant email lookups and OIDC account-linking by verified email (`lib/auth.ts:124-126`) miss existing PG rows.

60. **New-clinic reports render `NaN%`.** `app/(dashboard)/reports/page.tsx:369,395` raw `(x/totalPatients)*100` with `totalPatients=0` → `formatPercentage` (`:254-256`) prints `NaN%`. First-run only.

61. **Stale session cookie → `/login ↔ /dashboard` infinite redirect loop.** `proxy.ts:62` trusts cookie presence, bounces to `/dashboard` (`:68-70`); dashboard layout finds no session, bounces to `/login` without clearing cookie (`app/(dashboard)/layout.tsx:10-12`); login page never clears it. Trigger: server-side session revoke/expiry, password reset (`lib/auth.ts:97`), user/hospital deleted. → `ERR_TOO_MANY_REDIRECTS` until manual cookie clear.

62. **Non-admin invitee permanently dead-ends in onboarding.** `app/(dashboard)/layout.tsx:41-43` sends every role to `/onboarding` when incomplete; onboarding POST requires ADMIN (`app/api/onboarding/route.ts:34,43-47`). Staff invited before owner finishes setup → every dashboard route bounces to a form they can never submit (403). Permanent until owner completes.

---

## Verified safe (assumptions spot-checked + hunter-confirmed core paths)
Manual invoice payments (C1 Serializable/idempotent core, `app/api/invoices/[id]/payments/route.ts:113-236`) — residuals #19 only · Webhook signature fail-closed + reserved-amount settlement (`webhooks/payment/[provider]/route.ts:105-132`) — residuals #9/#10 · Reserved-order invoice binding (`settle.ts:96-98`) · Appointment create/PUT overlap core (#28 residuals excepted) · Prescription allergy gate + immutable DELETE-405 + counter numbering (`prescriptions/route.ts:161-236`) — residual #25 only · Inventory CAS quantities + expiry block (#8/#29 excepted) · Direct cross-tenant reads across ~90 sampled handlers/pages (search/stats/reports/CRM/AI/portal/crons/uploads all hospital-scoped) — FK-sibling residuals #31–37 only · Proxy role gates fail-closed; probes excluded from matcher; empty-clinic UI guards in queue/appointment-new/portal-book.
