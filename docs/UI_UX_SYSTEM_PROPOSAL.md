# AuraSmile OS — UI/UX System Proposal

**Status:** proposal only. Nothing described here has been implemented.
**Companion to:** docs/AURASMILE_PRODUCT_AUDIT.md, which covers engineering architecture, clinical risk and security posture. This document covers the frontend UI/UX system specifically — navigation, information architecture, visual language, the golden clinical workflow, and a ranked migration plan.

**Two standing constraints shape everything below:**

1. CONTEXT.md hard rule 4: *"Sell homepage layout is approved — polish only, no redesign."* src/pages/SellHomePage.tsx (348 lines) and the funnel it belongs to are therefore out of scope for structural change.
2. CONTEXT.md hard rules 1 and 3: do not weaken RLS, and PHI must not be synced to CRM/Plane/listmonk. Navigation visibility in this proposal is a **courtesy**, never an authorization control — the boundary stays in src/lib/doctorScope.ts, the ssigned_member_id query filters, and Supabase RLS.

## 0. Verified baseline

### 0.1 Test suite — passes, with a caveat about the count


pm test → **PASS**, 44 test files / 219 tests, 33.19s.

The 44 is misleading. Only **22 of those files are in the main src/ tree, running 110 tests**. The other 22 are a duplicate git worktree at .kilo/worktrees/band-skull/src/. The cause:

- ite.config.ts:12-15 sets 	est: { globals: true, environment: 'node' } with **no 	est.exclude**, so vitest falls back to its default include and scans everything under the repo root.
- .gitignore (9 lines) does not ignore .kilo.

The worktree copy is also slightly *stale* — its entitlements.test.ts has 10 cases (including a founder-lifetime test) where the main tree's has 9. So the two runs are not identical, and the aggregate number hides it. Add 	est.exclude covering **/.kilo/** as part of Wave 0.

There are **zero UI/render tests**. environment: 'node' with no jsdom, no @testing-library, no *.test.tsx. All 22 files are pure-logic tests in src/domain/__tests__/ (16) and src/lib/__tests__/ (6). Every clinical and financial invariant listed in section 6 is covered by tests; every pixel is not.

### 0.2 Build — passes, single 975 kB chunk


pm run build (	sc && vite build) → **PASS**. 	sc typecheck clean, 1735 modules transformed, 6.39s.

`
dist/index.html                 1.34 kB │ gzip:   0.76 kB
dist/assets/index-DVAv-66n.css  63.56 kB │ gzip:  11.65 kB
dist/assets/index-CQC2kla3.js   975.85 kB │ gzip: 263.14 kB
`

One warning: chunk exceeds 500 kB. There is **no React.lazy anywhere in src/** — the entire workstation, all 10 ops modules and the full FDI odontogram ship in one chunk. For clinic tablets on clinic Wi-Fi this is the single largest performance lever, and section 5 makes route-splitting a Wave 2 dependency rather than a P2 afterthought.

### 0.3 Working tree — 20 dirty files that must be resolved first

There are 20 modified files, all unstaged, totalling 623 insertions / 463 deletions:

`
src/App.tsx
src/components/Billing/ClinicSubscriptionModal.tsx
src/components/CaseSheet/CaseSheet.tsx
src/components/Header/Navbar.tsx
src/components/Home/AuraSmileHomeDashboard.tsx
src/components/Inventory/InventoryManager.tsx
src/components/Odontogram/ConditionPalette.tsx
src/components/Odontogram/Odontogram.tsx
src/components/Odontogram/ToothSvg.tsx
src/components/Patient/PatientBanner.tsx
src/components/Prescription/PrescriptionPad.tsx
src/components/Print/PrintPreviewModal.tsx
src/components/Schedule/DayChairCalendar.tsx
src/components/TreatmentPlan/TreatmentPlanPad.tsx
src/components/ui/QuickChip.tsx
src/index.css
src/lib/__tests__/entitlements.test.ts
src/lib/clinicAuth.ts
src/lib/entitlements.ts
src/styles/motion.css
`

Plus untracked: docs/AURASMILE_PRODUCT_AUDIT.md.

**This is a hard precondition, not a caution.** Wave 0 and Wave 1 in section 5 both need to edit src/index.css, src/styles/motion.css, src/components/Header/Navbar.tsx, src/components/ui/QuickChip.tsx, src/components/Odontogram/ConditionPalette.tsx, src/components/Odontogram/ToothSvg.tsx and src/App.tsx — every one of which is already dirty. Commit or stash first; do not attempt to layer migration work on top of in-flight changes to the same files.

Two items in the dirty set are security-relevant and should be reviewed on their own merits before anything else:

- src/lib/entitlements.ts adds isPermanentFounderClinic(), which grants pro / ctive / no-expiry entitlement when a normalised clinic name or ranch_code **substring-matches** kumarmicroscopic, kumarsmicroscopic, kumardental, kumarsdental or kumarsdentistry. src/lib/clinicAuth.ts threads the resulting entitlement into the session. This is a name-based authorization grant with no cryptographic identity behind it — a clinic that can set its own name inherits lifetime full access. It is out of scope for a UI migration, and it must not be widened, relocated into a UI concern, or copied into any new permission check.
- src/components/CaseSheet/CaseSheet.tsx and src/components/Prescription/PrescriptionPad.tsx convert previously read-only, chip-derived narratives into **editable textareas** that re-serialize back into chiefComplaint, clinicalExaminationNotes, provisionalDiagnosis, 	reatmentPlanSummary[] and dvice. DESIGN.md:45-49 defines a "Chairside Zero-Typing" model where 95% of charting is 1–3 tap chips and free-text is the exception. Making the narrative freely editable is a defensible product decision, but it is a change to clinical input governance and belongs in that review, not in a UI pass.

---

End of section 0.
## 1. Current navigation and usability problems

### 1.1 The workstation has no routes

**Evidence:** `src/main.tsx:27` maps `/app/*` to a single element. All 22 workstation screens are three pieces of `useState` in `src/App.tsx:120-123` — `activeMainTab`, `activeOperatorySubTab`, `activeOpsSubTab`. No URL is written when a tab changes. The only URL influence inside `/app` is `?demo=1` / `?tab=` read once at boot (`src/App.tsx:269-305`), after which `navigate('/app', { replace: true })` discards the query.

**Symptom:** a dentist cannot share "patient 16's chart", bookmark "today's queue", or use the browser back button. Refreshing mid-visit loses the active tab.

**Consequence:** no analytics can distinguish screens, no deep link can support support/training, and the back button is actively dangerous — it exits the app rather than stepping back a level.

### 1.2 Four levels of navigation, both of them horizontal scrollers

**Evidence:** `src/components/Header/Navbar.tsx:155` is a 52px sticky row; `:268-322` is a second 40px row. 92px of chrome. Both are `overflow-x-auto` (`:174`, `:270`). Tab counts: 4 main (`:55-70`), 8 operatory sub-tabs (`:72-81`), 11 ops sub-tabs (`:83-96`).

**Symptom:** on a 1024px clinic tablet the second row scrolls out of view with no affordance, no gradient edge, and no indication that more exists.

**Consequence:** the `Today → Treat → Plan → …` path is four levels of horizontal scrolling on the device where it matters most. `docs/AURASMILE_PRODUCT_AUDIT.md:74` already calls this out: "Horizontal overflow in top navigation is not a sufficient mobile/tablet strategy."

### 1.3 The clinic/ops divider is an array index

**Evidence:** `Navbar.tsx:297` — `const showDivider = idx === 8;` places the visual divider between WhatsApp and Dues purely by array position.

**Symptom:** insert one tab above index 8 and the divider silently moves. There is no test covering it.

### 1.4 An owner-dentist gets a Patients tab that can never open

**Evidence:** `Navbar.tsx:67` grants `crm` to any session role `DOCTOR`. `App.tsx:809-815` bounces *any* `isDoctor` off `crm` back to Today with the message *"Patients directory is front-desk only."* But `isDoctor` (`App.tsx:200`) is true for an owner-dentist as well — ownership is tracked separately at `App.tsx:202` (`isClinicOwner = currentDoctor.doctor.memberRole === 'OWNER'`). Meanwhile `App.tsx:1127` renders `PatientDirectory` for `isFrontDesk || isClinicOwner`.

**Symptom:** an owner-dentist sees a Patients button that always bounces, and is told the feature is front-desk only when they are in fact granted it at `App.tsx:1127`.

**Consequence:** the message is factually wrong, and the owner — the most likely person to want the directory — cannot reach it from nav at all.

### 1.5 Front desk on Treat lands on a blank main, silently

**Evidence:** `App.tsx:258-262` silently bounces front desk off `operatory` to `home`. `App.tsx:1165-1277` gates all 8 operatory panels on `isDoctor && … && treatPatient`, and the `emptyTreat` guard at `App.tsx:989-990` also requires `isDoctor`. Separately, the desk queue's "Check Out & Bill" and "Rx" actions call `handleOpenBilling` / `handleOpenPrescription` **directly** (`App.tsx:764-774`), bypassing `handleMainTabChange`. And `App.tsx:1051` renders `accessNotice` only inside the `activeMainTab === 'home'` branch.

**Symptom:** three distinct failure shapes. A desk user who taps Treat gets bounced with no message. A desk user who taps "Check Out & Bill" is teleported to Today with no message at all. And even if a notice *were* raised on another tab, it would not render.

**Consequence:** the front desk — the person a patient is standing in front of — gets the least feedback of any role.

### 1.6 A second path to an entirely blank `<main>`

**Evidence:** `treatPatient` is `visiblePatients.find(...) ?? null` (`App.tsx:222`). `currentPatientId` is set to `''` at `App.tsx:228` and again at `App.tsx:462`. During that window `visiblePatients.length > 0` but `treatPatient === null`, so `emptyTreat` is false and every panel's `&& treatPatient` guard returns false.

**Symptom:** a white screen with only the nav and footer.

**Consequence:** a transient state renders identically to a bug, and there is nothing to screenshot or report.

### 1.7 Patient context is invisible outside Treat

**Evidence:** `PatientBanner` renders only at `App.tsx:1032-1038` — doctor **and** operatory **and** has a patient. `currentPatientId` is nonetheless set by non-operatory routes: `App.tsx:764` (`handleOpenBilling`), `:770` (`handleOpenPrescription`), `:1130-1138` (`PatientDirectory.onSelectPatient`).

**Symptom:** the patient banner is absent on Today, absent on the Patients directory, absent on dues and WhatsApp dispatch, and absent for front desk on every tab — even when the app has a patient in scope.

**Consequence:** MRN, chair, blood group and medical alerts vanish in exactly the operational screens where a front-desk user is about to bill or message someone. `docs/AURASMILE_PRODUCT_AUDIT.md:70` already asks for this to become a durable clinical context bar.

### 1.8 Focus is destroyed on every navigation

**Evidence:** `App.tsx:1045-1048` sets `key={\`${activeMainTab}-${activeOpsSubTab}-${currentPatientId}\`}` on the content wrapper, so any main/ops tab change or patient change unmounts the whole subtree and focus falls to `<body>`. Repo-wide in `.tsx` files there are **0** `tabIndex`, **0** `onKeyDown`, **0** `onKeyUp`, **0** `autoFocus`. There is no `role="tablist"` / `role="tab"` / `aria-selected` anywhere — `Navbar.tsx:184, 279, 306` use `aria-current="page"` on plain `<button>`s inside a `<nav>`. `role="status"` appears in 10 files; `role="alert"` appears in **zero**.

**Symptom:** keyboard and screen-reader users lose their place on every single navigation.

**Consequence:** the workstation is effectively unusable without a mouse — and the mouse-only teeth chart in 1.16 is the sharpest consequence.

### 1.9 Unsaved work is discarded without warning

**Evidence:** there is **no `beforeunload` handler and no dirty flag anywhere in `src/`**. `CaseSheet` holds its entire draft in component `useState` and hydrates only via `latestCaseSheetForPatient` + `key={treatPatient.id}` (`App.tsx:1195, 1201`); the explicit save is `App.tsx:646-659`. Same pattern for `PrescriptionPad` (`App.tsx:1223`), `ConsentPad` (`App.tsx:1235`) and `TreatmentPlanPad` (`App.tsx:1182`). Separately, `Odontogram` is keyed on the **doctor**, not the patient (`App.tsx:1167`).

**Symptom:** switching operatory sub-tab mid-consultation silently discards the case sheet draft. And because the odontogram is keyed on doctor, its `selectedToothId`, `activeCondition`, `isPediatric` and `resetArmed` state survives a patient switch and applies itself to the new patient's chart.

**Consequence:** real clinical notes can be lost with no warning. The odontogram keying bug additionally means a pediatric dentist switching to an adult patient can land in deciduous mode with a tooth preselected.

### 1.10 Scroll position and sticky-offset breakage

**Evidence:** there is no `scrollTo` or scroll restoration anywhere in `src/`. Neither `html` nor `body` sets `scroll-padding-top`. `motion.css:51-53` (`.workspace-panel`, 180ms rise) replays on every non-operatory tab change.

**Symptom:** switching away from a long scrolled list replays an entry animation while retaining the old scroll offset, so the user lands mid-page in new content. And the 92px sticky chrome swallows any `scrollIntoView` target, including the `href="#handoff-medicine"` / `#handoff-consent"` / `#handoff-bill"` / `#handoff-followup` anchors that `VisitHandoffPad.tsx:91, 108, 129, 151` sets.

### 1.11 The only error channel is an 11px footer line

**Evidence:** `App.tsx:1385-1400` renders `syncNote` at `text-[11px] text-slate-400`, below the fold on every scrollable clinical screen, with no `role="alert"` and no retry. Seven separate writers set it (`App.tsx:429, 466-470, 474, 524, 529-531, 553, 801`). Autosave failure writes a near-identical string to the success path at `App.tsx:524-530` and then `return`s early, dropping the remaining dirty patients silently.

**Worse:** when `syncNote` is null the fallback is the literal string `'Encrypted Clinical Cloud · HIPAA/ABDM Compliant & Synced'` (`App.tsx:1394`) — an unconditional regulatory compliance claim, displayed by default, on every live clinic.

**Consequence:** a failed patient save is effectively invisible, and the app asserts HIPAA/ABDM compliance by default whether or not any sync has ever succeeded.

### 1.12 There are no shared primitives

**Evidence:** `src/components/ui/` contains exactly **two** files — `QuickChip.tsx` (36 lines) and `Skeleton.tsx` (48 lines). In a 41-component codebase there is no Button, Card, Input, Select, Modal, Table, Badge, Tabs, Toast, Tooltip, EmptyState or AlertDialog.

Concretely:

| Duplication | Evidence |
|---|---|
| ~200 hand-written button className strings, ≥8 distinct primary recipes | `AuthStage.tsx:110`; `OnboardingPage.tsx:421`; `AuraSmileHomeDashboard.tsx:1607`; `AuraSmileHomeDashboard.tsx:1438` (**`bg-blue-600`** — the walk-in submit is blue while every sibling is teal); `PrescriptionPad.tsx:377`; `QuickChip.tsx:26-32` |
| Button heights in one toolbar: `min-h-[36px]` → `py-3.5` | `Odontogram.tsx:372`; `QuickChip.tsx:26`; `ConditionPalette.tsx:112`; `TreatmentPlanPad.tsx:280`; `PricingPage.tsx:125` |
| 13 hand-rolled overlays, 9 z-index values, 4 backdrop opacities, 1 Escape handler, 0 focus traps | `DoctorAuthModal.tsx:327` (`z-[90]`, `bg-slate-900/50`, has `role="dialog"`); `AuraSmileHomeDashboard.tsx:1337,1448,1546` (`z-[85]`, `/40`); `AuraSmileHomeDashboard.tsx:1617` (`z-[90]`, `role="alertdialog"`); `ClinicSubscriptionModal.tsx:219` (`z-[120]`, `/60` + `backdrop-blur-xs`); `InventoryManager.tsx:594`, `LabManager.tsx:445`, `ConsultantLedger.tsx:327` (all `z-50`, **no** `role`); `PrintPreviewModal.tsx:40` (`z-[95]`, the only Escape handler at `:23-30`) |
| ≥10 input recipes, incl. `focus:outline-none` with nothing replacing it | `InventoryManager.tsx:621,634,642,663,673,686,696,706,717` (9 fields with no focus indicator at all); `ConsentPad.tsx:217,286` (`ring-blue-500`); `CaseSheet.tsx:422,448,708,724,742` (raw `ring-[#0D7377]`); `AuraSmileHomeDashboard.tsx:1363` + 8 more (`ring-blue-500/30`) |
| 9 `<table>`s, 6 header styles, zero table semantics | `FunnelAdminPage.tsx:98`; `BillingReceiptPad.tsx:565` (bare); `SellHomePage.tsx:195`; `CaseSheet.tsx:576`; `PatientDirectory.tsx:171`; `ConsultantSchedulePanel.tsx:98`; `InventoryManager.tsx:487`; `ClinicOperationsDashboard.tsx:352`; `PrescriptionPad.tsx:518`. No `scope="col"`, `aria-sort`, `<caption>` or `role` anywhere |
| 6 segmented-control implementations | `Navbar.tsx:280,307`; `PatientDirectory.tsx:97-123`; `AuraSmileHomeDashboard.tsx:992-1010`; `ClinicSubscriptionModal.tsx:308,380`; `ProfitabilityCalculator.tsx:186-200` (**blue accent again**); `LabManager.tsx:292` |
| 1 empty-state block copied 4× | `DuesTracker.tsx:78-85`; `LabManager.tsx:210-227`; `InventoryManager.tsx:184-204`; `ConsultantLedger.tsx:182-204` — all `surface-card p-10 text-center max-w-lg mx-auto`, plus two divergent variants at `PatientDirectory.tsx:143-167` and `App.tsx:1147-1163, 1279-1295` |

### 1.13 Dead and conflicting style tokens

Verified in code:

**`shadow-xs` / `shadow-2xs` — 43 dead class usages.** Tailwind is `^3.4.19` (`package.json:26`); `shadow-xs` and `shadow-2xs` were introduced in **v4**. All 43 resolve to nothing. Densest: `PatientDirectory.tsx` (10 uses — 53, 60, 69, 81, 99, 110, 121, 162, 245, 253), `Navbar.tsx:187, 282, 309`, `QuickChip.tsx:28`, `PrintPreviewModal.tsx:62`, `PrescriptionPad.tsx:345, 377, 387`, `CaseSheet.tsx:287, 568`, `StaffAdminPanel.tsx:218, 333, 395`, `PricingPage.tsx:44, 58, 85, 125`.

**`telemetry-tag` — used 16 times, defined nowhere.** `CaseSheet.tsx` (9: 258, 280, 390, 405, 428, 456, 559, 698, 714), `InventoryManager.tsx` (4: 440, 449, 458, 469), `PatientBanner.tsx:115, 118`, `DayChairCalendar.tsx:46`. `src/index.css:112-120` defines `.clinical-label` with the comment *"Clinical metadata label — replaces telemetry-tag"*, but `.clinical-label` is used exactly **once** in the entire codebase (`Odontogram.tsx:530`). Those 16 labels currently render as unstyled inline spans — body size, normal weight, inherited colour — on the clinical record screens, the inventory register, the patient context bar and the chair calendar.

**FDI tooth colours defined twice with different values.**

| Condition | `index.css:36-46` (used by `ToothSvg.tsx:22-45`) | `ConditionPalette.tsx:24-88` (hardcoded `swatch`) |
|---|---|---|
| SOUND | `#FAF9F5` | `#FAF9F5` ✓ |
| CARIES | `#DC2626` | `#B91C1C` ✗ |
| COMPOSITE | `#2563EB` | `#3B6998` ✗ |
| AMALGAM | `#475569` | `#475569` ✓ |
| CROWN | `#D97706` | `#B45309` ✗ |
| RCT | `#0D7377` | `#166534` ✗ |
| EXTRACTION_INDICATED | `#BE123C` | `#9F1239` ✗ |
| MISSING | `#64748B` | `#64748B` ✓ |
| IMPLANT | `#7C3AED` | `#5B4B8A` ✗ |
| FRACTURE | `#EA580C` | `#C2410C` ✗ |

**7 of 10 mismatch.** `ToothSvg.tsx:96-106` adds a *third* source, overriding the CROWN base to `#FEF3C7` and the RCT root to `#DCFCE7`. So the legend chip the dentist reads does not match the tooth they are colouring — a clinical legibility defect, not a cosmetic one. It is also why `ConditionPalette.tsx:118-121` can invert the swatch to white on the selected chip, hiding the diagnostic colour entirely.

**The brand teal has six concurrent spellings.**

| Spelling | Count / example |
|---|---|
| `var(--color-brand)` = `#0D7377` | ~100 sites |
| `bg-teal-600` / `bg-teal-700` | 22 sites — `App.tsx:1158`, `PatientDirectory.tsx:162, 253`, `ConsentPad.tsx:338`, `FunnelAdminPage.tsx:81` |
| raw `bg-[#0D7377]` | `QuickChip.tsx:28, 31`, `PrintPreviewModal.tsx:62`, `PrescriptionPad.tsx:377` |
| legacy alias `var(--color-aegean)` | `CaseSheet.tsx:316`, `PrescriptionPad.tsx:302, 490, 501` |
| `bg-[#0A192F]` navy | `DentalPipelineCRM.tsx:277, 457` (dead file) |
| favicon data-URI teal | `index.html:5` |

Root cause: `tailwind.config.js` is 19 lines whose entire `theme.extend` is a `fontFamily` block plus a `navy` colour palette — and that palette has **zero** usages in any `.tsx`. No CSS variable is registered as a Tailwind theme colour, which is why every brand colour in the product is an arbitrary value like `bg-[var(--color-brand)]`.

**Three documents disagree with the shipped code.** `DESIGN.md:19` specifies Aegean `#0F4C81` as the primary action colour; shipped is `--color-brand: #0D7377` (`index.css:16`). `DESIGN.md:23-35` documents the muted FDI palette but `index.css:36-46` ships the saturated Tailwind values — the `DESIGN.md` table actually matches the hardcoded `ConditionPalette.tsx` swatches, not the variables. `docs/stack-adoptions/02-ui-ux.md:47-56` documents `--motion-duration: 150ms` / `--motion-press-scale: 0.98`; `motion.css:7-13` ships 140ms / 0.97. And `--color-navy-primary` is `#0A141D` (`index.css:14`) while `tailwind.config.js` `navy.primary` is `#0A192F` — two different navies.

**Defined and never used:** `--alert-info-bg` / `--alert-info-text` / `--alert-info-border` (`index.css:57-59`), `--color-brand-ring` (`:19`).

### 1.14 Density and legibility

**Evidence:** active sizes include `text-[9px]` (`PatientDirectory.tsx:205`), `text-[10px]`, `text-[11px]`, `text-[11.5px]` (`QuickChip.tsx:27`), `text-[12px]`. Body copy across the clinical screens sits at 11–12px. `uppercase` + `font-mono` + `tracking-wider` is applied to table headers (`CaseSheet.tsx:577`, `PatientDirectory.tsx:172`), section labels, and the entire `DayChairCalendar` chair grid (`:46, 56`). The `CaseSheet` masthead is a full uppercase mono line (`CaseSheet.tsx:246, 251`), and `InventoryManager.tsx:207` renders its heading as `[ CLINICAL MATERIAL INVENTORY // STOCK REGISTER ]`.

**Consequence:** this is the "industrial brutalist / telemetry" register that `docs/AURASMILE_PRODUCT_AUDIT.md:76` flags, and it misses the brief for this work directly on two counts — excessive uppercase and tiny text — while also contradicting `DESIGN.md`'s own density intent of "calm, glare-free chairside UI for 5000K operatory lighting and gloved hands" (`DESIGN.md:4`).

### 1.15 Hit targets below 44px

| Element | Size | Evidence |
|---|---|---|
| Operatory + ops sub-nav tabs | 32px | `Navbar.tsx:280, 307` |
| Main tabs | 40px | `Navbar.tsx:185` |
| Condition palette chips | 40px | `ConditionPalette.tsx:112` |
| Odontogram voice button | 36px | `Odontogram.tsx:372` |
| "Mark sound" | ~26px | `Odontogram.tsx:541` |
| History filter chips | ~26px | `PatientHistoryTimeline.tsx:143` |
| Dues row actions | ~28px | `DuesTracker.tsx:125, 133` |
| Patient directory row actions | ~24px | `PatientDirectory.tsx:245, 253` |
| Consent "Clear Pad" / "Lock & Record" | ~28px | `ConsentPad.tsx:311, 319` |

### 1.16 The teeth chart is pointer-only

**Evidence:** `ToothSvg.tsx:109-115` (tooth wrapper) and `:183-226` (the five surface polygons) are not focusable and carry no `role` and no `aria-label`. Selection state is conveyed only by `ring-2` / outline styling (`:48, 113, 180`). There is no `tabIndex` or `onKeyDown` anywhere in the file.

**Consequence:** the core clinical artefact of the entire product cannot be operated by keyboard. For the screen a dentist spends the most time in, this is a hard accessibility failure, and it is the sharpest consequence of 1.8.

### 1.17 The consent signature is mouse/touch-only and does not survive rotation

**Evidence:** `ConsentPad.tsx:356-368` is a bare `<canvas>` with no `role`, no `aria-label`, no `tabIndex`, mouse + touch handlers only (`:358-364`). The DPR/context effect has `[]` deps (`:59-76`) so it never re-measures. `getCoordinates` (`:78-92`) reads `touches[0]` only.

**Consequence:** rotate the tablet mid-consent and the signature is misaligned or blank; stylus/`PointerEvent` input is unsupported; there is no keyboard path at all.

### 1.18 Native `alert()` / `confirm()` in clinical and money flows

**Evidence:** `Odontogram.tsx:169` and `PrescriptionPad.tsx:164` (speech recognition unsupported); `InventoryManager.tsx:110, 122, 128, 546` (clear-all-stock, SKU validation, duplicate SKU, delete row); `ClinicSubscriptionModal.tsx:150, 191` (Razorpay SDK load, payment confirmation).

**Consequence:** unstyled, un-trappable, screen-reader-hostile, and inconsistent with the 13 in-app overlays. `docs/AURASMILE_PRODUCT_AUDIT.md:71` already calls for replacing these.

### 1.19 Boot is a bare text splash

**Evidence:** `App.tsx:961-967` renders the literal string `Loading clinic…` centred on the page — no `role="status"`, no `aria-live`, no skeleton, no `aria-busy`. The repo has a `Skeleton` primitive (`src/components/ui/Skeleton.tsx`) used exactly once (`StaffLockScreen.tsx:240-241`).

### 1.20 Funnel inconsistencies

**Evidence:** `PublicShell.tsx:26-49` (header) and `:64-77` (footer) hardcode the same nav link list twice. `/onboarding` and `/admin/funnel` do not use `PublicShell` at all, so those routes have no header, footer or navigation. `OnboardingPage.tsx:58` defines a local `fieldClass` duplicating `authInputClass` exported at `AuthStage.tsx:105`. Google Fonts is fetched twice with different weight sets — `<link>` at `index.html:9-11` and `@import` at `index.css:1` — with no preload and no `font-display` control. `index.html:13` also hardcodes `bg-slate-50` on `<body>` while `index.css:68-75` sets the same background, duplicating it.

### 1.21 A fabricated metric is displayed as fact

**Evidence:** `PatientDirectory.tsx:69-75` renders a stat card labelled **"EMR Charting Completeness"** whose value is the hardcoded literal string `"100% Verified"` (`PatientDirectory.tsx:74`).

**Consequence:** it is computed from nothing, it is presented as a clinical quality assurance metric on the main patients screen, and it will be read by clinic staff as a real measurement. This must not ship. Either compute it from `Patient.dentalChart` completeness or remove the card.

---

End of section 1.
## 2. A simpler information architecture

### 2.1 Principle

Three durable destinations — **Today**, **Patients**, **Clinic** — plus a *contextual* patient workspace that is not a navigation level but the thing those three act on. A dentist should not navigate "to chart a patient"; they should select a patient and *be in their chart*, with clinical tools as a rail inside that context. docs/AURASMILE_PRODUCT_AUDIT.md:69 already recommends exactly this: *"Reduce the information architecture to three primary jobs: Today, Patients, Clinic."*

### 2.2 Target route table

Real URL paths mapped onto components that already exist — no component rewrites required for this step. Mount each existing panel inside a new thin shell keyed on patients/:patientId.

| Route | Renders | Replaces |
|---|---|---|
| /app/today | src/components/Home/AuraSmileHomeDashboard.tsx | ctiveMainTab === 'home' |
| /app/patients | src/components/CRM/PatientDirectory.tsx | ctiveMainTab === 'crm' + !deskCollectPatient |
| /app/patients/:patientId | new patient-workspace shell | — |
| /app/patients/:patientId/chart | src/components/Odontogram/Odontogram.tsx | sub-tab odontogram |
| /app/patients/:patientId/notes | src/components/CaseSheet/CaseSheet.tsx | sub-tab casesheet |
| /app/patients/:patientId/plan | src/components/TreatmentPlan/TreatmentPlanPad.tsx | sub-tab plan |
| /app/patients/:patientId/imaging | src/components/Imaging/ImagingStudio.tsx | sub-tab imaging |
| /app/patients/:patientId/rx | src/components/Prescription/PrescriptionPad.tsx | sub-tab prescriptions |
| /app/patients/:patientId/consent | src/components/Consent/ConsentPad.tsx | sub-tab consent |
| /app/patients/:patientId/bill | src/components/Billing/VisitHandoffPad.tsx | sub-tab illing |
| /app/patients/:patientId/history | src/components/Patient/PatientHistoryTimeline.tsx | sub-tab history |
| /app/clinic/labs \| stock \| sterile \| specialists \| schedule \| staff \| whatsapp \| dues \| estimator \| randing | the existing 10 ops panels | ctiveMainTab === 'operations' + ctiveOpsSubTab |

The resume mechanism already holds most of this state. loadTreatmentSession() / saveTreatmentSession() (src/lib/clinicalPersistence.ts:246-252, localStorage key urasmile.treatmentSession.v1) already stores { patientId, doctorId, branchId, chairId, operatorySubTab, startedAtIso, actions }. The restore logic exists twice — at boot (src/App.tsx:376-395) and on unlock (src/App.tsx:842-868) — and both do the same thing: two setState calls plus the same duplicated 8-value || whitelist chain (:382-391 and :850-859). With real routes these become a single 
avigate() to the remembered path, and the two chains collapse into route matching.

### 2.3 Role view table

Matrix of what each role sees, and the correct behaviour for the three cases that are broken today.

| Destination | DOCTOR (assoc.) | FRONT_DESK | OWNER-dentist | Broken case today |
|---|---|---|---|---|
| Today | own assigned queue | full clinic queue | full queue + floor overview | — |
| Patients | own roster only | full roster | full roster + all actions | 1.4 owner bounce (App.tsx:809) |
| Patient workspace | own patients, full clinical tools | read-only summary + collect/bill | full clinical tools + collect/bill | 1.5 desk bounce (App.tsx:258) |
| Clinic | not shown | all 10 modules | all 10 modules + Plan & Billing | — |
| No patient selected | empty state naming the doctor | n/a | n/a | 1.6 blank main (App.tsx:222) |
| No patients assigned | named empty state + "Back to Today" | n/a | n/a | App.tsx:1147-1163 |

**Security rule, stated explicitly:** navigation visibility is never the authorization boundary. The boundary stays where it is — ilterPatientsForViewer (src/lib/doctorScope.ts:52-67) with iewerSeesFullRoster (:37-40), the server-side ssigned_member_id filters (patientRepository.ts:139-141, ppointmentRepository.ts:64), and Supabase RLS. A route a role can reach whose data resolves to an empty scoped list is *correct*, not a bug. Hiding a nav item is a courtesy, never the control.

### 2.4 Group the 11 clinic sub-tabs into 3 named groups

Stop presenting one 11-item scroller:

- **Clinical ops** — Labs, Stock, Sterile
- **People & schedule** — Specialists, Schedule, Staff, WhatsApp
- **Money & admin** — Dues, Estimator, Branding, Plan & Billing

The current grouping is only implied by the hardcoded divider index at Navbar.tsx:297 (const showDivider = idx === 8;). Also note the mock: false flags on ops tabs (Navbar.tsx:84-92) are entirely inert: opsSubTabs is assigned unfiltered at :128, no tab anywhere has mock: true, so the labelMockAsDemo branch at :295 is dead code and isDemo currently affects only the Demo badge (:198-210). Decide explicitly whether mock-labeling is wanted; if not, delete the flag rather than carry it.

### 2.5 Retire dead UI

- src/components/CRM/DentalPipelineCRM.tsx (609 lines) is imported by nothing. The comment at Navbar.tsx:65 claims it is "demo: DentalPipelineCRM behind same tab" but App.tsx:1128 unconditionally renders PatientDirectory. Candidate for deletion.
- PractoHomeDashboard alias export at AuraSmileHomeDashboard.tsx:1681-1682 — unused.
- **Not dead:** src/components/Patient/FollowUpScheduler.tsx (120 lines) *is* live — imported at VisitHandoffPad.tsx:9 and rendered as step 4 at VisitHandoffPad.tsx:158-162. Do not delete it.

### 2.6 Patient workspace anatomy

Three zones, fixed position:

1. **Context bar** (top, persistent): avatar, name/age/sex, MRN, blood group, chair, severity-ordered medical alerts (as PatientBanner.tsx:28-31 already computes), next visit, and **save state**. Present on every screen where a patient is in scope — not just Treat. Promote the current PatientBanner (PatientBanner.tsx, 148 lines) to a route-level layout element and give it a save-state slot.
2. **Left rail**: Chart · Notes · Plan · Imaging · Rx · Consent · Bill · History — the existing 8 operatory sub-tabs in *clinical sequence*, not the current mixed order (Navbar.tsx:72-81).
3. **Canvas**: the active panel, full width, own scroll.

---

End of section 2.
## 3. One visual direction — "Calm Clinical Workspace"

### 3.1 Principles, tied to this repo

Honour `CONTEXT.md` rule 4 (sell homepage polish only) and `docs/stack-adoptions/00-chosen-stack.md` (adopt principles only, no new animation dependencies, avoid magicui neon). `DESIGN.md:51-55` anti-pattern list is already correct and becomes enforceable rather than aspirational: no neon cyan/teal gradients or pulse orbs, no pure `#000000`, no floating-point money, no circular infinite spinners. The brief for this work adds: no excessive uppercase, no tiny text, no decorative charts, no unnecessary animation, and loading / empty / error / save states on every screen.

### 3.2 Colour

One accent, one neutral ramp, one semantic scale, plus the FDI palette as its own clinical sub-scale. The accent is settled: `--color-brand: #0D7377` (`src/index.css:16`) with `--color-brand-hover: #0A5C5F` (`:17`) and `--color-brand-subtle: #E6F4F4` (`:18`) already work. **Do not re-litigate the hue.** What must change is the six competing spellings collapsing to these three variables.

Single source of truth rule: the `--status-*` variables at `src/index.css:36-46` are the only place FDI condition colour is defined. `src/components/Odontogram/ConditionPalette.tsx` must read `var(--status-*)` through its `swatch` field instead of hardcoded hexes, which closes the legend/teeth mismatch documented in 1.13. Delete the `src/components/Odontogram/ToothSvg.tsx:96-106` overrides so CROWN and RCT use their token values. Collapse the legacy aliases: `--color-aegean` / `--color-aegean-hover` (`src/index.css:22-23`) resolve to `--color-brand` and have 4 call sites to migrate; `--color-sage` / `--color-sage-muted` (`:24-25`) have 2 call sites and should be replaced by `--alert-info-*` or a named `--color-success`.

Register the tokens in `tailwind.config.js` so `bg-brand`, `text-ink-muted`, `border-line` work as real utilities with opacity modifiers. That removes the need for ~100 `bg-[var(--color-brand)]` arbitrary values and makes the theme introspectable. Delete the dead `navy` palette (`tailwind.config.js:19`, zero usages).

### 3.3 Typography

A five-step scale. Nothing below 13px for body and labels; nothing below 12px anywhere; retire `text-[9px]`, `text-[10px]`, `text-[11px]`, `text-[11.5px]`.

| Token | Size | Line height | Weight | Used for |
|---|---|---|---|---|
| `type-display` | 28px / 1.15 | — | 700 | Page titles (funnel only) |
| `type-title` | 18px / 1.3 | — | 700 | Screen and section titles |
| `type-body` | 14px / 1.5 | — | 400 | All body copy, form values |
| `type-label` | 13px / 1.4 | — | 600 | Field labels, table headers, nav |
| `type-numeral` | 14px tabular | — | 500 | FDI ids, WL mm, paise, MRN — `JetBrains Mono` |

Font policy: `Plus Jakarta Sans` for UI, `JetBrains Mono` **only** for clinical numerals (FDI, working length, paise, MRN) per `DESIGN.md:41-43`. Drop `Sora` from clinical surfaces — it is used 31 times including inside `src/components/Auth/StaffLockScreen.tsx:260,275` and `src/pages/OnboardingPage.tsx`, and it is a marketing voice, not a chairside one. Keep `Sora` on the sell funnel only. Uppercase is limited to short metadata labels (≤3 words); never a sentence, never a table cell, never a button label.

---

End of section 3a.
### 3.4 Spacing, radius, elevation

4px base scale. One radius rule: pick **6px** and standardize on it. The current split is `rounded-[2px]` surgical panels (`QuickChip.tsx:26`, `ToothSvg.tsx:109`), `rounded-lg` / 8px (`surface-card` at `src/index.css:104-110`), `rounded-xl` modals (`StaffLockScreen.tsx:202`), `rounded-2xl` — four conventions in one product. `.surface-card` (`src/index.css:104-110`) is used 74 times and is the natural primitive to standardize, but 11 call sites override its radius and border, and `InventoryManager.tsx:208` produces a genuine class conflict (`surface-card` already sets `border-radius: 8px; border: 1px`, then `rounded-[2px] border border-slate-300` is appended — resolved by class-order luck).

One elevation rule: **border-only for panels, shadow only for overlays**. No card carries both a shadow and a non-border elevation today; enforce that so there is no "telemetry" look competing with the matte clinical surface.

### 3.5 Surfaces

The three-level canvas ramp already exists and should be used consistently:
- `--color-canvas: #F8FAFC` (`src/index.css:26`) — page background
- `--color-canvas-deep: #F1F5F9` (`:27`) — section background
- `--color-surface: #FFFFFF` (`:28`) — cards

Remove the duplicate: `index.html:13` hardcodes `bg-slate-50` on `<body>` while `index.css:68-75` sets the same background.

### 3.6 Buttons

One `<Button>` component spec with variants and sizes, each ≥44px on tablet (aligns with 1.15 which found targets as low as 24–40px). Variants:

| Variant | Use | Map from existing recipes |
|---|---|---|
| `primary` | primary action | `AuthStage.tsx:110`, `OnboardingPage.tsx:421` → `bg-[var(--color-brand)]` |
| `secondary` | secondary action | `PatientDirectory.tsx:245` white-outline buttons |
| `ghost` | icon/text minimal | `Navbar.tsx:245` Lock / Sign out |
| `danger` | destructive | none standard today — red hover at `Navbar.tsx:258` is ad-hoc |
| `confirm` | save/commit | `PrescriptionPad.tsx:377` mapped to `bg-[#0D7377]` uppercase mono |

Sizes: default (`h-10` / 40px → bump to ≥44px on touch), compact (`h-8` / 32px for tablet-dense rails only where unavoidable). Note the walk-in submit at `AuraSmileHomeDashboard.tsx:1438` is currently `bg-blue-600` while every sibling is teal — that blue button is a bug to fix in the Button migration, not a style to preserve.

### 3.7 Forms

One `<Field>` spec (label, control, helper text, error text, `aria-describedby` on the input, `aria-invalid` on the input when invalid). One input recipe consolidating the ≥10 competing recipes from 1.12:

```
w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm text-ink-primary
focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30
```

And one global `:focus-visible` ring added to `src/index.css` (the repo has exactly one focus implementation, `src/styles/motion.css:123-126` `.clinical-focus`, used in exactly one place `src/components/ui/QuickChip.tsx:26`).

Retire every `focus:outline-none` without replacement — `InventoryManager.tsx:621,634,642,663,673,686,696,706,717` (9 fields with no focus indicator at all).

### 3.8 Tables

One `<DataTable>` spec with real `<caption>`, `scope="col"` on header cells, sticky header, zebra rows, and 44px row target. There are 9 hand-rolled tables with 6 different header styles and zero table semantics anywhere (1.12). Every `<table>` in the product should route through `<DataTable>` or be explicitly marked `print-hidden` if it is print-only.

### 3.9 Status indicators

A single `<Status>` token set mapped to the semantic scale already in `src/index.css:49-59` (`--alert-danger-*`, `--alert-warning-*`, `--alert-info-*`), plus a 4-state save indicator component mapping the `syncNote` string (`App.tsx:1385-1400`) into a persistent, visible, accessible control. The rule: never use colour alone (aligns with `docs/stack-adoptions/02-ui-ux.md:17`).

### 3.10 Motion

Reuse the existing tokens in `src/styles/motion.css:6-14` unchanged in spirit. Rule: motion only for press feedback, panel entry, and the odontogram surface toggle. Ban the two infinite animations `.badge-pulse` (`motion.css:56-58`) and `.hero-active-tooth` (`:61-63`) from anything clinical, and ban `animate-spin` — `src/components/Settings/StaffAdminPanel.tsx:159` has the only one and `DESIGN.md:55` explicitly forbids circular infinite spinners. `motion.css:145-172` (`prefers-reduced-motion`) is the one genuinely good a11y implementation in the repo and must keep covering anything new.

### 3.11 Responsive behaviour

Target: desktop + clinic tablets (768–1180px). Specify:
- Sidebar at ≥1024px, collapsing to a bottom-anchored nav rail at <1024px (today the only mobile nav in the product is the sell page's sticky CTA at `SellHomePage.tsx:330-345`).
- The odontogram arch rows currently compress teeth to `h-20 w-14` (`ToothSvg.tsx:132`) with no alternate layout — specify a quadrant-zoom affordance rather than shrinking further.
- `DayChairCalendar.tsx` uses `min-w-[640px]` and `ConsultantSchedulePanel.tsx` too — horizontal scroll in tables is expected and must be intentional, not accidental.

---

End of section 3b.

## 4. The golden workflow — Today → Patient → Dental Case History → Plan/Rx → Save/Print → Bill

### 4.1 Current trace, step by step

**Step 1 — Today → seat / call to chair.** Front desk seats a patient via `handleEnsurePatient` which can mint a new walk-in MRN mid-flight (`App.tsx:721-742`, `mrn: AS-{branchCode}-WALK-{NNNN}`). Doctor calls to chair via `handleCallToChair` (`App.tsx:745-762`) — doctor-only, writes the treatment session `{ patientId, doctorId, branchId, chairId, operatorySubTab: 'casesheet', startedAtIso, actions }` via `saveTreatmentSession` (`src/lib/clinicalPersistence.ts:246-252`). Sets `activeMainTab='operatory'`, `activeOperatorySubTab='casesheet'`.

**Step 2 — Auto-select effect.** `App.tsx:225-234` restores the current patient from visible patients; skipped entirely for front desk (`if (isFrontDesk) return;`).

**Step 3 — Session restore on boot / unlock.** Boot: `App.tsx:376-395`. Unlock: `App.tsx:842-868`. Both read `loadTreatmentSession()` and, if `treatment.doctorId === selection.doctor.id`, set current patient, active tab, and sub-tab. Both chains contain the same duplicated 8-value `||` whitelist (`:382-391`, `:850-859`).

**Step 4 — Charting.** `handleUpdateToothState` (`App.tsx:561-579`) writes `p.dentalChart[toothId]`. Persisted through the 900ms debounced autosave (`App.tsx:501-547`) → `upsertPatient` → Supabase, live-only. Demo is RAM-only. `Odontogram` is keyed on doctor not patient (`App.tsx:1167`), so `selectedToothId`, `activeCondition`, `isPediatric` leak across patients.

**Step 5 — Plan.** `handleTreatmentPlanLinesChange` (`App.tsx:598-616`) — 500ms debounce cloud write plus an unconditional synchronous localStorage write (`saveTreatmentPlanLines`). Hydration `App.tsx:237-256` token-guarded; `resolveTreatmentPlanLines` (`src/lib/treatmentPlanPersistence.ts:84-94`) — a DB column that is present-but-empty wins over localStorage. Note `doctorScope.ts:86-105` `fingerprintPatient` deliberately EXCLUDES `treatmentPlanLines`, and `patientRepository.ts:114` deliberately omits `treatment_plan_lines` from the upsert — both load-bearing; changing them makes the 900ms patient writer and the 500ms plan writer fight.

**Step 6 — Case sheet.** Explicit save only. `CaseSheet` holds draft in component `useState`, hydrated via `latestCaseSheetForPatient` + `key={treatPatient.id}` (`App.tsx:1195, 1201`); save is `App.tsx:646-659`. Leave the tab and the draft is lost.

**Step 7 — Rx.** `PrescriptionPad` explicit save via `handleSaveRx` (`App.tsx:264-290`) guarded by `assertPrescriptionSafeToIssue`. Persisted as `StoredPrescription` (`src/lib/clinicalPersistence.ts:58-71`) which renames fields (`provisionalDiagnosis`→`diagnosis`, `clinicalAdvice`→`advice`, `date`→`issuedAtIso`) and drops `targetToothId`, `patientAge`, `patientGender`, `isAllergyWarningOverridden` — the Rx is not tooth-linked in storage.

**Step 8 — Consent.** `handleLockAndSign` (`src/components/Consent/ConsentPad.tsx:136-171`) → `persistConsent` (`src/lib/clinicalPersistence.ts:202-240`). Signature stored as a `canvas.toDataURL('image/png')` dataURL in localStorage (cap 200) then best-effort Supabase `clinical_consents`. Print gated on `isLocked`.

**Step 9 — Bill.** `VisitHandoffPad.tsx:91-164` (Medicine → Consent → Bill → Follow-up) → `BillingReceiptPad.handleSave` (`:180-289`) fans out to `persistReceipt`, `saveDue`, `applyCaseSpendFromProcedure`/`deductInventoryByItemNames`, and `createConsultantPayout` for non-OWNER doctors. The chart→billing bridge is `ToothState.treatmentPlanned` (`types.ts:41`) → `suggestedProcedure` (`App.tsx:1271-1275`) → `ACCEPTED` plan-line filter into `BillingReceiptPad.tsx:72`. That bridge is load-bearing.

**Step 10 — Follow-up.** `FollowUpScheduler` preset chip / "Save follow-up" (`FollowUpScheduler.tsx:68-108`) → `handleScheduleFollowUp` (`App.tsx:790-805`) → immediate `updatePatientNextAppointment` plus redundant 900ms autosave upsert.

### 4.2 Where the golden workflow breaks today

| Failure | Evidence | Impact |
|---|---|---|
| Draft loss on sub-tab switch | No `beforeunload`, no dirty flag anywhere in `src/`; `CaseSheet` draft is component-state only (`App.tsx:1195, 1201`) | High — clinical notes lost silently |
| Odontogram state leaks across patients | Keyed on doctor, not patient (`App.tsx:1167`) | Medium — wrong dentition/condition applied to new chart |
| Consent interlock reads localStorage only | `BillingReceiptPad.tsx:74-75` via `clinicalPersistence.ts:242`; cloud-only consent invisible, stale local consent shows as valid | High — bill proceeds without valid consent |
| Case sheet not printable | Zero print/PrintPreviewModal references in `CaseSheet.tsx` | Medium |
| Blank-page print on subscription modal | `ClinicSubscriptionModal.tsx:287` calls `window.print()` with no `.print-sheet` anywhere; `@media print` in `index.css:123-147` hides everything | High |
| Double-nested `.print-sheet` | `BillingReceiptPad.tsx:530` nests a second `.print-sheet` inside the modal's own; both `position:absolute` | Medium |
| `.print-hidden` defined, never used | `index.css:145-147` | Low |
| Global `visibility:hidden` print | `index.css:124-126` fragile with nested sheets | Medium |
| Save state invisible | `syncNote` at `text-[11px] text-slate-400` footer, no `role="alert"`, fallback claims HIPAA/ABDM by default (`App.tsx:1394`) | High |

### 4.3 The target golden workflow

1. **Today** — doctor or desk opens today's queue (`/app/today`).
2. **Patient** — select a patient; a persistent **context bar** (identity, MRN, alerts, chair, blood group, next visit, **save state**) appears on every screen where a patient is in scope. "Did it save?" is answered where the eyes already are, not in a footer.
3. **Dental Case History** — inside the patient workspace (`/app/patients/:patientId`), a left rail: Chart · Notes · Plan · Imaging · Rx · Consent · Bill · History. Notes (case sheet) first, then chart, then plan. Case history currently has **no visit grouping** — every `PatientHistoryEvent` in `src/lib/patientHistory.ts:37-44` is an independent flat row keyed only by timestamp; the only "visit" is a synthetic anchor from `patient.lastVisitDate` (`patientHistory.ts:150-160`). Group events into a visit header showing date, doctor, chief complaint, procedures, total. Data already exists but is never surfaced: `vitalityTests` and `endoMeasurements` from `ClinicalCaseSheet` (`types.ts:98-113` — the cloud select at `patientHistory.ts:212` omits those columns), `dentalChart[ToothId]` history (zero chart events in the timeline), and the `TreatmentSessionSnapshot.actions` audit log written by `appendTreatmentAction` (`App.tsx:652, 643, 778, 800`) and never read.
4. **Plan / Rx** — plan lines (500ms debounce), then explicit Rx save.
5. **Save/Print** — one commit model matching the current split exactly (patient row / odontogram / plan lines autosave; case sheet / Rx / consent / receipt explicit commit) but with save state visible in the context bar. Print/PDF as a first-class step with a per-artefact print target (`.print-sheet` per document, not global `visibility:hidden`), including adding the missing case sheet print.
6. **Bill** — terminal step with a receipt summary: procedures, GST split, collected, balance, due date, consent status.

### 4.4 What must NOT change in the workflow

The chart→billing bridge: `ToothState.treatmentPlanned` (`types.ts:41`) → `suggestedProcedure` (`App.tsx:1271-1275`) → `ACCEPTED` plan-line filter into `BillingReceiptPad.tsx:72`. Do not touch it.

---

End of section 4a.

---

## 5. Screen-by-screen migration plan

Ranked by impact-per-effort, not raw impact. Columns: rank, screen (with file), the change, impact (H/M/L), effort (S/M/L), dependencies. Grouped into waves.

### Wave 0 — correctness fixes that are also design fixes (cheap, must be first)

| Rank | Screen / file | Change | Impact | Effort | Depends |
|---|---|---|---|---|---|
| W0-1 | `src/components/Odontogram/ConditionPalette.tsx` | Read `var(--status-*)` instead of hardcoded `swatch` hexes; fix legend/teeth mismatch | H | S | `src/index.css:36-46` tokens |
| W0-2 | `src/index.css` + `tailwind.config.js` | Register tokens as real theme colors; delete dead `navy` palette | H | S | none |
| W0-3 | ~43 files | Remove dead `shadow-xs` / `shadow-2xs` (Tailwind 3.4.19 does not have them) | M | S | none |
| W0-4 | 4 files, 16 uses | Replace `telemetry-tag` with `.clinical-label` (`index.css:112-120`) | M | S | none |
| W0-5 | `src/components/Billing/ClinicSubscriptionModal.tsx:287` | Fix blank-page print — wrap sheet in `.print-sheet`, no nested absolute sheets | H | S | `index.css:123-147` |
| W0-6 | `src/App.tsx:809-815` | Owner-dentist can reach Patients directory; fix the bounce message | H | S | none |
| W0-7 | `src/App.tsx:1051` | Render `accessNotice` on every tab, not only `activeMainTab === 'home'` | M | S | none |
| W0-8 | `vite.config.ts:12-15` | Add `test.exclude` covering `**/.kilo/**` so vitest count is honest | M | S | none |
| W0-9 | `src/App.tsx:1394` | Remove unconditional HIPAA/ABDM compliance claim | H | S | none |
| W0-10 | `src/components/CRM/PatientDirectory.tsx:74` | Remove or compute the fabricated "100% Verified" metric | H | S | none |

### Wave 1 — foundations (unblocks everything)

| Rank | Screen / file | Change | Impact | Effort | Depends |
|---|---|---|---|---|---|
| W1-1 | `src/components/ui/` | Primitive set: Button, Field, Card/Surface, Status, EmptyState, ErrorState, Skeleton, Modal, DataTable, ContextBar, SaveIndicator | H | M | W0 tokens |
| W1-2 | `src/index.css` | Global `:focus-visible` ring; retire `focus:outline-none` without replacement | H | S | W0 tokens |
| W1-3 | `vite.config.ts` / testing stack | Add jsdom + `@testing-library` so UI regressions become testable at all (currently zero render tests) | H | M | none |
| W1-4 | `src/components/ui/QuickChip.tsx` | Migrate to new Button token set; fix `shadow-xs` | M | S | W1-1 |

### Wave 2 — IA (real routes)

| Rank | Screen / file | Change | Impact | Effort | Depends |
|---|---|---|---|---|---|
| W2-1 | `src/main.tsx` | Add nested routes under `/app` for today / patients / patients/:id / clinic/* | H | M | W1 primitives |
| W2-2 | `src/App.tsx` | Replace `activeMainTab`/`activeOperatorySubTab`/`activeOpsSubTab` with route params; keep `loadTreatmentSession`/`saveTreatmentSession` but express resume as `navigate()` | H | M | W2-1 |
| W2-3 | `src/components/Header/Navbar.tsx` | Replace double-scroller nav with sidebar (≥1024px) + bottom rail (<1024px); group 11 ops tabs into 3 named groups; fix divider index `showDivider = idx === 8` | H | M | W2-1 |
| W2-4 | Patient workspace shell | Context bar + left rail + canvas (2.6 anatomy) | H | M | W1-1 |
| W2-5 | Role matrix fix | Desk on Treat: explicit empty state instead of silent bounce (`App.tsx:258`); owner-dentist Patients access (`App.tsx:809`) | M | S | W2-1 |

### Wave 3 — golden workflow screens, in clinical order

| Rank | Screen / file | Change | Impact | Effort | Depends |
|---|---|---|---|---|---|
| W3-1 | `src/components/Home/AuraSmileHomeDashboard.tsx` | Today: save-state chip on context bar; fix blank `treatPatient===null` state; 44px+ targets | H | M | W2 |
| W3-2 | `src/components/CRM/PatientDirectory.tsx` | Patient directory: real empties, computed completeness (remove hardcoded "100% Verified"), context bar present | H | S | W2 |
| W3-3 | `src/components/Odontogram/Odontogram.tsx` | Chart: keyboard path (`tabIndex`, `role`, `aria-label`), key on patient not doctor, quadrant-zoom instead of shrinking teeth | H | M | W2 |
| W3-4 | `src/components/CaseSheet/CaseSheet.tsx` | Notes: visible save state, printable (`PrintPreviewModal`), draft guard on leave | H | M | W1 |
| W3-5 | `src/components/TreatmentPlan/TreatmentPlanPad.tsx` | Plan: visible acceptance, printable | M | S | W1 |
| W3-6 | `src/components/Patient/PatientHistoryTimeline.tsx` | History: group into visit headers, surface `vitalityTests`/`endoMeasurements`, chart events | M | M | W3-3 |
| W3-7 | `src/components/Prescription/PrescriptionPad.tsx` | Rx: visible save state, keyboard, printable | M | S | W1 |
| W3-8 | `src/components/Consent/ConsentPad.tsx` | Consent: canvas resize on rotation, keyboard path, cloud consent visible to interlock | M | M | W1 |
| W3-9 | `src/components/Billing/BillingReceiptPad.tsx` | Bill: receipt summary, consent interlock reads cloud+local, print target per document | H | M | W3-7, W3-8 |

### Wave 4 — Clinic ops, grouped

| Rank | Screen / file | Change | Impact | Effort | Depends |
|---|---|---|---|---|---|
| W4-1 | `src/components/Lab/LabManager.tsx` | Labs: grouped under Clinical ops, save state | M | S | W2 |
| W4-2 | `src/components/Inventory/InventoryManager.tsx` | Stock: grouped under Clinical ops, fix `shadow-2xs`, 44px targets | M | S | W2 |
| W4-3 | `src/components/Operations/ClinicOperationsDashboard.tsx` | Sterile: grouped under Clinical ops | M | S | W2 |
| W4-4 | `src/components/Consultants/*` | Specialists/Schedule: grouped under People & schedule | L | S | W2 |
| W4-5 | `src/components/Settings/StaffAdminPanel.tsx` | Staff: grouped under People & schedule | L | S | W2 |
| W4-6 | `src/components/WhatsApp/WhatsAppDispatcher.tsx` | WhatsApp: grouped under People & schedule | L | S | W2 |
| W4-7 | `src/components/Billing/DuesTracker.tsx` + `ProfitabilityCalculator.tsx` | Dues/Estimator: grouped under Money & admin; link due rows back to patient/receipt | M | S | W2 |
| W4-8 | `src/components/Settings/ClinicBrandingSettings.tsx` + `src/components/Billing/ClinicSubscriptionModal.tsx` | Branding/Plan & Billing: grouped under Money & admin | M | S | W2 |

### Wave 5 — Funnel polish (sell homepage polish only)

| Rank | Screen / file | Change | Impact | Effort | Depends |
|---|---|---|---|---|---|
| W5-1 | `src/components/Public/PublicShell.tsx` | Shared nav used by `/onboarding` and `/admin/funnel` too | M | S | none |
| W5-2 | `src/pages/OnboardingPage.tsx` | Remove local `fieldClass`, use `authInputClass`; single Google Fonts fetch | L | S | none |
| W5-3 | `src/pages/SellHomePage.tsx` | Typography normalisation only — no structural change (CONTEXT.md rule 4) | L | S | none |

### Explicitly not doing (in this effort)

- No dark mode — repo has none, none requested.
- No density toggle — repo has none; density is hardcoded per screen.
- No `framer-motion` or new animation dependency — `docs/stack-adoptions/00-chosen-stack.md` forbids it.
- No charting library — `ProfitabilityCalculator.tsx` hand-rolled bar chart stays; no decorative charts per brief.
- No redesign of `SellHomePage.tsx` hero — CONTEXT.md rule 4.
- No new icon library — `lucide-react` stays; `WhatsAppIcon.tsx` remains the only custom icon.
- No RLS / persistence behaviour changes — section 6 tripwires guard these.

---

End of section 5.

---

## 6. Must not regress — regression tripwires

Split into: (a) clinical calculations and money, (b) authorization/RLS and doctor scope, (c) persistence and offline behaviour, (d) workflow behaviour. For each item the guarding file and, where one exists, the test file that covers it.

### (a) Clinical calculations and money

| What | Guarding source | Guarding test |
|---|---|---|
| Paise-integer money math (INR→paise no float loss; en-IN format; visiting-specialist split; negative-fee rejection; CGST/SGST; healthcare 0% exempt; GSTIN extract; cosmetic flag; UPI deep link) | `src/domain/financials.ts`; receipt built at `BillingReceiptPad.tsx:122-127` | `src/domain/__tests__/financials.test.ts` |
| Consultant payouts (§194J: 60% share + 10% TDS in paise; skip TDS; clamp share 0–100; PAN validation; reject negative gross) | `src/lib/consultantPayoutRepository.ts`; invoked at `BillingReceiptPad.tsx:257-281` | `src/domain/__tests__/consultants.test.ts` |
| Inventory auto-deduction (45-day expiry; low stock; molar RCT recipe paise; purchases bought-vs-spent) | `src/lib/inventoryPersistence.ts`; applied at `BillingReceiptPad.tsx:236-255` | `src/domain/__tests__/inventory.test.ts` |
| FDI tooth invariants (adult+pedo IDs; anterior vs posterior surface rules; occlusal on molars; remap adult pedo slots to deciduous FDI; Universal + Palmer labels) | `src/domain/types.ts:8-22` (`AdultToothId`, `DeciduousToothId`, `ToothId`) | `src/domain/__tests__/fdi.test.ts` |
| Tooth taxonomy (apex state vs treatment kind; blocks caries on filled surfaces; filling replaces caries surfaces) | `src/domain/toothTaxonomy.ts` | `src/domain/__tests__/toothTaxonomy.test.ts` |
| Prescription safety (penicillin allergy flag; hard-block issue; starter regimen never seeds penicillin; allergy-gated Rx bundles) | `src/domain/prescription.ts`; `assertPrescriptionSafeToIssue` (`App.tsx:264-290`) | `src/domain/__tests__/prescription.test.ts` |
| Caries-detection schema (0.55 confidence gate; YOLO class mapping; xyxy→0–1 normalization; AndreyGermanov /detect parse; prefer filling surfaces over overlapping caries) | `src/domain/caries-detection.ts` — **note**: no component imports it; test exists but feature is not wired | `src/domain/__tests__/caries-detection.test.ts` |
| Clinical chips / Rx bundles (complaint narrative from chips; macros for caries; adult pulpitis pack; post-care WhatsApp; Hindi post-care from locale chip) | `src/lib/specialtyTemplates.ts`; `clinicalChips` | `src/domain/__tests__/clinicalChips.test.ts` |
| Day chair calendar (parses 12h clinic times; chair lanes with doctor+patient sharing chairs) | `src/components/Schedule/DayChairCalendar.tsx` | `src/domain/__tests__/dayCalendar.test.ts` |
| Equipment / autoclave validation (AMC expiring <30d; NABH 134°C valid; reject failed spore; 121°C long cycle) | `src/lib/equipmentSterilizationRepository.ts` | `src/domain/__tests__/equipment.test.ts` |
| Lab eligibility (crown/aligner/denture flags; restoration material guess; ISO due date) | `src/domain/lab.ts` | `src/domain/__tests__/lab.test.ts` |
| Follow-up date parsing (overdue/today/upcoming; ordering; addDays presets; parse dated strings with time) | `src/lib/followUp.ts`; `Patient.nextAppointmentDate` is polymorphic | `src/domain/__tests__/followUp.test.ts` |

**Critical note on `Patient.nextAppointmentDate`:** it is a free-form string that may be `'Today'` or `'2026-09-16 10:30 AM'` or an ISO date — `patientHistory.ts:161-165` regex-tests `/^\d{4}-\d{2}-\d{2}/`. Do not normalize this field's type without keeping both parsers working.

### (b) Authorization / RLS / doctor scope

| What | Guarding source | Guarding test |
|---|---|---|
| Station unlock: own seat + `user_id === auth.uid()`; forbid forged impersonation; forbid other claimed seat; require auth; unclaimed→claim_invite; OWNER clinical specialty→DOCTOR session; OWNER front-desk specialty→FRONT_DESK | `src/lib/clinicAuth.ts` (`roleFromMember` at `:73-112`; `canUnlockAsStaff` at `:323-346`) | `src/domain/__tests__/clinicAuth.unlock.test.ts` |
| Doctor scope: member-id match preferred over name fallback; desk sees full roster; filters queue by member id; recall rows respect scoping; `collectDirtyPatients` skips unchanged | `src/lib/doctorScope.ts:37-83` | `src/domain/__tests__/doctorScope.test.ts` |
| Entitlements: active paid; open trials; expired trial read-only; null trial end entitled; missing billing cols→open trial; blocks past_due/expired; 3-chair access across plans; gates AI Voice in trial; lifetime for Kumars Microscopic Dental | `src/lib/entitlements.ts` | `src/lib/__tests__/entitlements.test.ts` |
| Role mapping: FRONT_DESK→desk session; OWNER clinical→DOCTOR; treating staff = doctors only; pending unclaimed staff + unlock verdicts | `src/lib/clinicAuth.ts`; `clinicSpecialty.ts` | `src/lib/__tests__/onboardingHelpers.test.ts` (role-mapping block lines 74-121) |

**Security-sensitive flag in the dirty tree:** `src/lib/entitlements.ts` (modified) adds `isPermanentFounderClinic()`, granting `pro`/`active`/no-expiry entitlement on a clinic-name/branch_code **substring match**. This name-based grant must not be widened, relocated into a UI concern, or copied into any new permission check during the UI migration.

CONTEXT.md hard rules restated for this effort:
1. Do not weaken RLS. Apply `20260916_security_harden.sql` on Supabase for pilots.
2. Do not auto-write odontogram from AI caries overlays — dentist confirms. Note: `src/domain/caries-detection.ts:106` carries the comment "caller must require dentist confirmation before chart writes" but **zero components import it**. Meanwhile `Odontogram.tsx:161-274` (Web Speech dictation) writes `dentalChart` directly with **no** dentist confirmation — this is the live gap. A UI migration must not change this behaviour either way; it must remain dentist-confirmed.
3. PHI: redact before any LLM/voice hop; do not sync charts to CRM/Plane/listmonk. `src/lib/phiRedaction.ts` (`redactPhiForLlm`, `looksLikeRawPhi`) — covered by `src/lib/__tests__/phiRedaction.test.ts`.

### (c) Persistence and offline behaviour

| What | Guarding source | Guarding test |
|---|---|---|
| Plan-line persistence: DB column (including empty) wins over localStorage; sync by clinic key::patientId; merges without dropping other patients | `src/lib/treatmentPlanPersistence.ts:84-94` | `src/lib/__tests__/treatmentPlanPersistence.test.ts` |
| PHI redaction | `src/lib/phiRedaction.ts` | `src/lib/__tests__/phiRedaction.test.ts` |
| 900ms debounced patient autosave; fingerprint excludes `treatmentPlanLines` | `src/App.tsx:501-547`; `doctorScope.ts:86-105` | covered indirectly by `doctorScope.test.ts` |
| 500ms plan-line autosave; synchronous localStorage write | `src/App.tsx:598-616` | `treatmentPlanPersistence.test.ts` |
| Immediate appointment queue write (no debounce) | `src/App.tsx:549-555` → `upsertAppointmentsBatch` | none — no test covers `appointmentRepository` |

**Repositories with NO tests** (changes here are unguarded by automated tests — manual verification required): `patientRepository`, `receiptRepository`, `duesRepository`, `consultantPayoutRepository`, `appointmentRepository`, `clinicalPersistence`, `brandingRepository`.

**Offline split-brain (must be preserved exactly):** device is source of truth for documents (case sheets, Rx, consents, receipts, images — localStorage first, best-effort Supabase insert); Supabase is source of truth for patient rows. Autosave is live-only (`App.tsx:502` early-returns without `liveClinicId` / Supabase / locked / demo). Demo edits are RAM-only.

---

End of section 6a.### (d) Workflow behaviour

| What | Guarding source | Notes |
|---|---|---|
| `handleCallToChair` doctor-only; writes treatment session | `App.tsx:745-762` | — |
| `emptyTreat` empty state; desk silent bounce | `App.tsx:258-262`, `989-990`, `1147-1163` | — |
| Treatment session restore (boot + unlock); duplicated 8-value whitelist | `App.tsx:376-395`, `842-868` | collapse into route matching in Wave 2 |
| `accessNotice` only renders on home tab | `App.tsx:1051` | bug — fix to render on every tab |
| Case sheet save / hydrate / key | `App.tsx:646-659`, `1195, 1201` | draft lost on sub-tab switch |
| Prescription save guard | `App.tsx:264-290` | `assertPrescriptionSafeToIssue` |
| Chart→billing bridge (load-bearing — do not touch) | `types.ts:41` `treatmentPlanned`; `App.tsx:1271-1275`; `BillingReceiptPad.tsx:72` | — |
| Receipt save fan-out (persistReceipt, saveDue, inventory, consultant payout) | `BillingReceiptPad.tsx:180-289` | — |
| `syncNote` writers and fallback compliance claim | `App.tsx:429, 466-470, 474, 524, 529-531, 553, 801, 1394` | — |
| `nextAppointmentDate` polymorphic parsing | `patientHistory.ts:161-165` | keep both parsers |
| `treatment_plan_lines` omitted from patient upsert (load-bearing) | `patientRepository.ts:114`; `doctorScope.ts:86-105` | — |

---

## 7. Verification status

### What was verified by inspection

All path:line references in this document were checked against the working tree at `P:\AuraSmile OS`. Specifically verified:

- Routes: `src/main.tsx:15-32` (10 routes; `/app/*` single catch-all).
- Component inventory: all files under `src/components/` and `src/pages/` listed in section 1 exist at the cited paths and line counts.
- Design tokens: `src/index.css` (148 lines), `src/styles/motion.css` (172 lines), `tailwind.config.js` (19 lines) read in full.
- Tests: `vite.config.ts:12-15`, `.gitignore` (9 lines), 22 test files under `src/**/__tests__/`.
- Build: `tsc && vite build` passes; single 975.85 kB JS chunk.
- Git state: 20 unstaged modified files + 1 untracked (`docs/AURASMILE_PRODUCT_AUDIT.md`).

### What was NOT verified

Plainly: I read the code and ran `npm test` + `npm run build`. I did **not** launch the app in a browser. No claim is made about how anything *looks* at runtime — only about what the code says. The following runtime behaviours remain unverified and need a manual pass before any implementation is accepted as complete:

- Actual responsive breakpoints on a 1024px clinic tablet (sidebar vs bottom rail).
- Actual focus-loss behaviour on tab/patient switch (`App.tsx:1045-1048`).
- Actual print output for each sheet (`.print-sheet` nesting, `visibility:hidden` fidelity).
- Demo deep-link `/app?demo=1&tab=operatory` boot path (`App.tsx:269-305`).
- The owner-dentist / front-desk navigation bounce paths live.

### Verification gate for the whole effort

Before any implementation wave is considered complete:

1. `npm test` → 22 files / 110 tests pass from `src/` (the `.kilo/worktrees` duplicate must be excluded so the count is honest).
2. `npm run build` → passes, no new chunk-size warnings introduced.
3. Manual golden-workflow checklist in demo mode (`/app?demo=1`) across all three roles (associate doctor, front desk, owner-dentist): Today → Patient → Chart → Notes → Plan → Rx → Consent → Bill → Save/Print, with save state visible and no silent draft loss.

### Risk note: the dirty tree

The 20 modified files listed in 0.3 must be committed or stashed before migration work starts. Waves 0 and 1 need to edit `src/index.css`, `src/styles/motion.css`, `src/components/Header/Navbar.tsx`, `src/components/ui/QuickChip.tsx`, `src/components/Odontogram/ConditionPalette.tsx`, `src/components/Odontogram/ToothSvg.tsx` and `src/App.tsx` — every one of which is already dirty. Layering migration work on top of in-flight changes to the same files risks losing either the in-flight work or the migration.

---

End of document.
