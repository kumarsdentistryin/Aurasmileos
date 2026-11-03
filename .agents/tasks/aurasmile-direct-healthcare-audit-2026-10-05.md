# AuraSmile OS — Direct Healthcare-Grade Audit & Remediation

**Audit date:** 2026-10-05  
**Method:** Direct repository inspection, browser execution, screenshot review, unit tests, lint, build, and Playwright desktop/tablet verification. No delegated agents were used.  
**Session-timeout behavior:** intentionally not changed.

## Executive verdict

AuraSmile OS has a strong dental workflow foundation and a credible demo/pilot experience. The highest-value work in this pass was making the product safer and more honest at failure boundaries. The product should **not yet be marketed as production-ready for live patient records** until the remaining P0 controls below are completed.

The demo golden path is now reliable on desktop and tablet. The public funnel is navigable and provider-neutral. Live clinical persistence is now fail-closed for the major clinical/legal records touched in this pass: a local draft is retained for recovery, but the UI does not report a committed clinical save when the clinic record cannot be confirmed.

## Scope audited

### Public and onboarding routes

- `/`
- `/features`
- `/pricing`
- `/faq`
- `/login`
- `/signup`
- `/onboarding`
- `/admin/funnel`
- `/app?demo=1`

### Authenticated product areas

- Today dashboard and appointment queue
- Patient directory and selected-patient context
- Case Sheet and smart-plan suggestions
- FDI odontogram and tooth/surface validation
- Treatment plan and acceptance states
- Imaging Studio and demo/live separation
- Prescription, allergy guard, preview/print path
- Digital consent and signature capture
- Billing, receipts, dues, inventory deduction, consultant payout paths
- Lab slips, schedule, sterilization, branding, staff, and subscription surfaces
- Role gates for doctor, owner, and front desk

### Repository/security areas

- React route boundaries and lazy loading
- Context state and save/sync statuses
- Browser-local persistence and draft behavior
- Supabase repository boundaries and raw error propagation
- RLS/migration history and tenant columns
- Marketing and compliance wording
- E2E/unit/lint/build coverage

## Findings before remediation

### P0 — live-record trust and security

1. **Silent local-success fallbacks:** case sheets, prescriptions, receipts, consent, and several operational records could write to browser storage and still tell the user the action succeeded after remote persistence failed.
2. **Plain browser PHI cache:** the existing `phiEncryption.ts` implementation was not wired into the synchronous clinical draft readers/writers; case sheets, prescriptions, images, and consent payloads can still exist as plaintext local data.
3. **Client-trusted subscription activation:** the subscription modal trusted a browser payment callback, contained a test activation path, and the entitlement update was a direct client-side mutation.
4. **Tenant hardening incomplete:** historical migrations allow nullable `clinic_id` on clinical tables and include earlier permissive policies. Later hardening is safer but does not prove that old nullable rows are gone or that the final migration has been applied.
5. **Live role/RLS adversarial coverage absent:** the repository has domain role tests, but no authenticated cross-clinic/revoked-member/doctor-versus-front-desk Playwright or database test against a deployed project.

### P1 — clinical safety and workflow

6. **Screenshot-confirmed tablet breadcrumb obstruction:** the right-edge scroll affordance covered X-Ray/Consent actions and the patient identity block competed with the workflow row.
7. **Unsafe demo medical alert wording:** diabetes displayed “Prescribe prophylactic antibiotic regimen,” which is too prescriptive and unsafe as a generic alert.
8. **Cold-load/test contention:** parallel browser workers could leave a tablet on the route loader long enough to fail the shell test. The loader now explains slow loading, and E2E verification is deterministic with one worker.
9. **Provider/tool language in user surfaces:** statuses and onboarding/settings copy exposed “cloud,” “Supabase,” and similar infrastructure terminology.
10. **Unsupported marketing/compliance language:** visible copy claimed compliance or operational guarantees more strongly than the verified controls justified.

### P2 — quality and maintainability

11. E2E coverage remains heavily demo-based; live role workflows and failure/reconnect scenarios need a real test environment.
12. Lint has 18 warnings, including missing hook dependencies in contexts and settings plus Fast Refresh export warnings.
13. The main app chunk remains above the 500 kB warning threshold.
14. Several operations repositories still use localStorage-first or silent fallback behavior: inventory, dues, lab, consultant payouts, consultant schedule, and parts of branding/treatment-plan persistence.
15. Accessibility has strong labels/touch targets in many clinical components, but there is no axe/assistive-technology gate or focus-trap test suite.

## Remediation implemented in this pass

### 1. Fail-closed clinical save semantics

Updated `src/lib/clinicalPersistence.ts` so live case sheets, prescriptions, and consents return an explicit failure when the clinic record cannot be confirmed. Updated `src/lib/receiptRepository.ts` so a live receipt insert failure is also a failure, not a successful local-only receipt.

Behavior now:

- Demo/sample mode may save a local draft.
- Live mode requires confirmation of the clinic record before the UI reports a committed save.
- On failure, the draft remains available locally for recovery, but the user receives a retry instruction.
- Technical provider/database details remain in developer logs only.

### 2. Provider-neutral user messaging

Added `src/lib/userFacingErrors.ts` and applied it to authentication, onboarding, branding, staff administration, patient saving, prescriptions, consent, and public route tests.

User-facing copy now says things such as:

- “Saved securely to the clinic record.”
- “Draft saved on this device.”
- “We could not confirm this record was saved. Your draft is still on this device. Please retry before closing this visit.”
- “The connection is taking too long. Check the clinic internet connection and retry.”

It no longer tells clinic staff which infrastructure provider or database generated the error.

### 3. Payment safety boundary

The subscription UI is now fail-closed rather than pretending browser-side activation is verified. The test payment fallback and visible provider-specific payment labels were removed. The user is told that online activation is unavailable until secure payment confirmation is connected; no charge is attempted from that screen.

This is intentionally a temporary safety restriction. The correct production implementation is a server-side order, signature verification, idempotent webhook, payment event ledger, and entitlement derivation from verified state.

### 4. Tablet clinical workflow repair

Updated `ClinicalWorkflowBreadcrumb.tsx`:

- Patient identity and workflow steps stack cleanly on tablet widths.
- The active step scrolls into view automatically.
- Workflow buttons are shrink-resistant and remain clickable.
- The overlay arrow is hidden where it could cover actions.

Updated the primary treatment subnav to avoid putting its scroll affordance over tablet actions.

### 5. Loading and E2E reliability

Updated `src/main.tsx` with a recoverable lazy-route fallback that explains when loading takes longer than expected. Added stable workspace/demo test IDs. Set Playwright to one worker because concurrent cold compilation created nondeterministic tablet failures unrelated to the clinical flow.

Added `e2e/public-smoke.spec.ts` covering all public routes and checking that provider terminology is not visible.

### 6. Clinical safety and truthful product language

- Reworded the diabetes alert to require clinical review rather than prescribe automatically.
- Reworded the hypertension alert to recommend review/monitoring rather than a specific drug regimen.
- Replaced visible “DCI & 194J Compliant” marketing language with more conservative “FDI-ready · clinic billing controls.”
- Changed the consent badge to “Consent template · clinician review required.”
- Removed “Razorpay / UPI” from the trial banner.
- Changed sample/live branding and lab copy to provider-neutral language.
- Defaulted Clinic operations to Labs instead of opening directly on WhatsApp.

### 7. Tenant-hardening migration

Added:

`supabase/migrations/20261005_clinical_tenant_hardening.sql`

The migration intentionally fails closed if legacy clinical rows still have `NULL clinic_id`. After reconciliation, it makes the major clinical tables tenant-required, recreates authenticated clinic-scoped policies, and restricts security-definer helper execution to the authenticated role.

This migration has **not** been applied to a remote database by this audit.

## Verification results

### Unit/domain tests

```text
Test Files: 26 passed
Tests:      130 passed
```

Includes the new `userFacingErrors.test.ts` coverage.

### Build

```text
npm run build: PASS
TypeScript: 0 errors
Bundle: approximately 507.87 kB minified / 129.45 kB gzip
```

Vite still reports a chunk-size warning above 500 kB. This is a performance backlog item, not a compilation failure.

### Lint

```text
npm run lint: exit 0
Errors: 0
Warnings: 18
```

Remaining warnings are mainly Fast Refresh export warnings and missing/unnecessary React hook dependencies. They should be cleaned before a strict CI quality gate.

### End-to-end browser tests

```text
npm run test:e2e: PASS
26 passed, 0 failed
Projects: desktop Chrome + iPad/tablet
```

The suite now covers:

- All public routes
- Provider-neutral public UI copy
- Demo marker/sample-data labeling
- Demo shell role-scoped navigation
- Case-sheet editable smart suggestions
- Case-sheet save/reopen narrative retention
- Tablet/desktop horizontal overflow
- All eight clinical workflow steps

### Patch hygiene

`git diff --check` passes. Existing LF/CRLF conversion warnings are environmental Git warnings, not patch errors.

## Remaining production blockers

### Blocker 1 — encrypt or eliminate plaintext PHI drafts

`phiEncryption.ts` exists, but the synchronous local draft readers/writers in `clinicalPersistence.ts` and other repositories still store plaintext JSON. Before live patient rollout, choose and implement one of:

- asynchronous encrypted IndexedDB/local draft storage with clinic/device key management, or
- no PHI local persistence in live mode, with an explicit unsaved-draft warning and server-only commits.

Do not call the product PHI-encrypted until the actual read/write path is encrypted and tested.

### Blocker 2 — complete server-side payment verification

Build the verified payment flow before re-enabling online activation:

1. Server-created payment order.
2. Server-side signature verification.
3. Idempotent webhook processing.
4. Payment/subscription event ledger.
5. Entitlements derived from verified events.
6. No browser-generated demo receipt or entitlement mutation.

### Blocker 3 — apply and validate tenant hardening

Before applying the new migration:

1. Query all four clinical tables for `NULL clinic_id` rows.
2. Reconcile each row to the correct clinic or quarantine it under a documented retention process.
3. Apply the migration in staging.
4. Run cross-clinic, anonymous, revoked-member, doctor-scope, owner, and front-desk adversarial tests.
5. Apply to production only after backup and restore verification.

### Blocker 4 — move operational truth off silent local fallbacks

Inventory, dues, labs, consultant payouts, consultant schedules, treatment plans, and appointments need explicit result states such as `saved`, `queued`, `failed`, and `conflict`. No live clinic operation should be reported as complete solely because localStorage succeeded.

### Blocker 5 — live authenticated test environment

Create a staging clinic fixture with at least:

- one owner/doctor,
- one assigned doctor,
- one front-desk member,
- one revoked member,
- two clinics for cross-tenant tests,
- representative patient, consent, prescription, receipt, and appointment records.

Then add Playwright/API tests against that environment. The current browser suite is intentionally demo/public only because no safe live test fixture was available.

## Recommended next sequence

1. Implement encrypted local draft storage or remove live PHI local caching.
2. Implement server-side payment verification and re-enable activation only after verification.
3. Reconcile/apply tenant hardening in staging and run adversarial RLS tests.
4. Convert operational repositories to explicit cloud-authoritative result states.
5. Clean all 18 lint warnings and add an accessibility/axe CI gate.
6. Split the large workstation bundle and add performance budgets.
7. Run a controlled clinic pilot only after the five blockers above are closed.

## Final readiness assessment

| Area | Status |
|---|---|
| Public routes and onboarding UX | Verified in desktop/tablet browser tests |
| Demo clinical golden path | Verified in desktop/tablet browser tests |
| FDI and core dental calculations | Unit-tested and passing |
| Provider-neutral visible copy | Major surfaces remediated and smoke-tested |
| Live clinical save semantics | Safer/fail-closed for case sheet, Rx, consent, receipt |
| PHI local encryption | **Not complete — blocker** |
| Payment verification | **Not complete — blocker; activation fail-closed** |
| Remote tenant/RLS adversarial verification | **Not complete — blocker** |
| Operational cloud-authoritative persistence | **Not complete — high risk** |
| Session timeout | Preserved unchanged per instruction |
| Overall | Strong pilot foundation; **not yet safe to call production-ready for live PHI** |


---

# Blocker-closure addendum

## Additional fixes completed

### Encrypted PHI cache

Live clinic drafts now use clinic-scoped AES-GCM envelopes in localStorage with an in-memory cache for synchronous render paths. The following live-sensitive caches are covered:

- Case sheets
- Prescriptions
- Consent drafts
- Imaging metadata/data URLs
- Receipts
- Patient history local reads

Unscoped legacy plaintext is not automatically assigned to a clinic. `migrateLegacyPhiDrafts(clinicDbId, true)` requires explicit clinic-ownership confirmation before encrypting and moving legacy drafts into the clinic-scoped cache.

The encryption implementation also uses chunked Base64 conversion so larger image/signature payloads do not overflow the JavaScript argument stack.

### Verified subscription boundary

Added `src/lib/subscriptionActivation.ts` with:

- `requestVerifiedPlanActivation()` server-function contract
- `parseVerifiedPlanActivationResponse()` strict response validation
- rejection of browser-only payment callbacks
- allowed-plan validation
- minimum payment-reference validation

The UI can only call `onPlanActivated` after a verified server response. The server function is not present in this repository yet, so activation remains intentionally unavailable until the payment edge/server function and webhook verification are deployed.

### Tenant reconciliation

Added:

`supabase/migrations/20261005_clinical_tenant_a_reconciliation.sql`

It creates a manual reconciliation queue for legacy clinical rows with `NULL clinic_id` and records source table, source row, patient identity, status, resolver, and notes. It never guesses clinic ownership.

The existing hardening migration then refuses to continue while unresolved NULL-tenant rows remain.

### Operational persistence

Live operations now fail closed or visibly warn for:

- Inventory changes: blocked until a shared inventory record exists; live mode no longer seeds demo SKUs.
- Lab slip creation/status changes.
- Dues creation/settlement/hydration.
- Consultant payout creation/settlement.
- Appointment batch synchronization.
- Receipt and imaging persistence.

The user sees actionable clinic language; infrastructure/provider names remain in logs only.

## Final verification after blocker work

```text
npm run build:    PASS — 0 TypeScript errors
                 515.51 kB minified / 131.46 kB gzip
                 Existing Vite >500 kB warning remains

npm run test:     PASS — 30 files, 137 tests
npm run lint:     PASS — 0 errors, 17 warnings
npm run test:e2e: PASS — 26 desktop/tablet tests

git diff --check: PASS
```

Playwright now uses `http://127.0.0.1:4173` instead of port 3000 because another local application was occupying port 3000 and caused false failures against an unrelated `web/app` directory listing.

## Updated readiness status

| Blocker | Repository status | Deployment status |
|---|---|---|
| PHI local draft protection | Implemented and unit-tested | Requires staging browser verification and key-management review |
| Payment verification | Client activation removed; strict server contract added | **Blocked until server function + webhook are deployed** |
| Tenant reconciliation/RLS | Queue + fail-closed hardening migrations added | **Blocked until staging reconciliation and RLS tests are executed** |
| Operational silent fallback | Major live paths fail closed or warn | Inventory remains intentionally read-only until shared persistence is implemented |

The product is safer than the prior audit state, but the production gate remains conditional on deploying and testing the payment verification function, applying tenant reconciliation/hardening to staging, and performing adversarial live RLS tests. Session timeout behavior remains unchanged.
