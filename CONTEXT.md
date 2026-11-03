Work in the existing AuraSmile OS repository. First inspect the relevant files and existing behavior. Preserve working clinical calculations, patient data, Supabase authorization/RLS, and existing flows. Do not replace real functionality with mock UI.

The working tree may contain uncommitted changes. Do not overwrite or revert them. Make focused changes, use reusable components and existing design tokens, and run npm test plus npm run build after implementation.

Design for a premium Indian dental-clinic SaaS: calm, clear, accessible, fast on desktop and clinic tablets. Avoid generic AI-dashboard visuals, excessive gradients, tiny text, excessive uppercase, decorative charts, and unnecessary animations. Show loading, empty, error, and save states. Do not claim a feature works unless verified.

Act as a principal product designer and senior frontend engineer for a premium dental-clinic SaaS.

Audit the existing AuraSmile OS frontend and propose a cohesive UI/UX system before changing code. Cover the landing pages, signup/onboarding, Today dashboard, Patients, dental case history, teeth chart, treatment plan, prescriptions, consent, billing, and clinic operations.

Deliver:
1. Current navigation and usability problems with exact file references.
2. A simpler information architecture for front desk, doctor, and clinic owner.
3. One visual direction: calm premium clinical workspace, with typography, colors, spacing, surfaces, buttons, forms, tables, status indicators, and responsive behavior.
4. A golden workflow: Today → Patient → Dental Case History → Plan/Rx → Save/Print → Bill.
5. A screen-by-screen migration plan ranked by impact and effort.
6. A list of existing features and behaviors that must not regress.

Do not implement yet. Do not produce generic design advice; tie every recommendation to this repository.

Redesign AuraSmile OS public-facing pages into a credible premium B2B dental SaaS website, while preserving existing routes, copy facts, pricing behavior, and signup links.

Review the current homepage, features, pricing, FAQ, login, and signup pages. Create a consistent responsive design with:
- A strong, specific value proposition for dental clinics
- A clear primary CTA and secondary “View demo” CTA
- Product screenshots or honest UI previews, not invented testimonials or fake logos
- Distinct sections for dental case history, teeth charting, treatment plans, Rx, consent, billing, and clinic operations
- Trust-building explanations of privacy, roles, data handling, and support without unsupported compliance claims
- Clear pricing comparison and FAQ
- Excellent mobile layout, accessibility, and performance

Avoid generic AI gradients, vague “revolutionize healthcare” copy, excessive cards, and exaggerated claims. Present a short page outline first, then implement in small reviewable steps. Verify all links and responsive states.

Improve AuraSmile OS login, signup, and clinic onboarding so a new clinic can understand and complete setup without assistance.

Audit the existing flows before changing them. Improve:
- Clear step titles and progress
- Input labels, helper text, validation, and recovery from errors
- Owner versus doctor versus front-desk role explanations
- Clinic/branch/chair setup clarity
- Invitation status and next steps
- Loading and success states
- Tablet and mobile usability
- Accessibility and keyboard support

Do not change authentication security or Supabase permissions. Do not imply an invitation succeeded if persistence failed. Add targeted tests for the critical onboarding flow.

Redesign the authenticated AuraSmile OS application shell for three user jobs: Today, Patients, and Clinic. Treat should be a prominent patient-context workflow for clinicians, not an overwhelming list of unrelated tabs.

Improve the existing Navbar and workstation layout:
- Clear hierarchy and active location
- Clinic/branch identity and logged-in role
- Persistent selected-patient context while treating
- Prominent medical alerts
- Visible save/sync status
- Responsive navigation that works on clinic tablets without relying only on horizontal scrolling
- Quick patient search and recent-patient access
- Accessible focus, labels, touch targets, and keyboard navigation

Preserve current role permissions: front desk cannot chart or prescribe; doctors and owners see only what they are authorized to see. Do not change RLS. Provide before/after navigation maps and test role-specific navigation.

Redesign the AuraSmile OS Today dashboard around the first 10 seconds of a clinic workday.

The screen must immediately answer:
- Who is arriving?
- Who is waiting?
- Who is currently in a chair?
- What needs action now?
- What is unpaid or overdue?

Provide role-specific views for doctor, front desk, and owner without duplicating the entire UI. Prioritize appointment queue and patient actions over decorative analytics. Use clear statuses and one obvious primary action per row.

Include proper empty, loading, error, and tablet states. Preserve existing appointment and patient data behavior. Do not substitute demo data in a live clinic. Verify booking → check-in → open patient → treat flow.

Redesign the dental case history experience using this clinical hierarchy:

Patient header and medical alerts
→ Chief complaint
→ Medical/dental history
→ Teeth chart
→ Examination and findings
→ Diagnosis
→ Treatment plan
→ Medicines / Prescription
→ Advice and follow-up
→ History of visits

A doctor should be able to see the patient context and move through these sections without getting lost. The history of visits must make previous treatments, prescriptions, and changes understandable.

Important:
- Keep structured chips for speed, but every resulting narrative field must remain editable.
- Clearly distinguish a suggestion, a draft, and a finalized clinical record.
- Show which tooth or teeth the current note refers to.
- Do not silently overwrite a doctor's manual text when a chip is tapped.
- Preserve historical records rather than replacing them.

First map the current CaseSheet, Odontogram, TreatmentPlanPad, PrescriptionPad, and PatientHistoryTimeline data flows. Then propose the new layout and implement it incrementally with tests.

Fix and improve the case-sheet smart-plan interaction reported by Dr Prem.

Current desired behavior:
- Tapping a smart-plan chip may suggest a diagnosis and treatment plan.
- Tapping procedure/advice chips may populate plan and advice.
- Common advice includes Warm Saline Rinse, Soft Diet, Follow-up 7d, and Crown Prep Next.
- The doctor must be able to edit the resulting diagnosis, plan, and advice before saving.

Acceptance criteria:
1. Chip selection must never make text read-only.
2. Existing typed text must not be silently erased.
3. A suggested diagnosis is clearly labeled as a suggestion until clinician confirmation.
4. Advice text such as “Warm saline rinses starting tomorrow. Soft diet; avoid hard chewing on treated side” can be edited freely.
5. Tapping multiple chips has predictable behavior, with no duplicate phrases.
6. Undo/remove actions are clear.
7. Saved and reopened case sheets retain the doctor's edited text.
8. Add focused interaction tests, including manual edit after chip selection.

Inspect existing CaseSheet and smart-plan code before implementing. Do not change clinical recommendations without explicit review.

Investigate Dr Prem’s report: “Prescription (Rx) PDF not opening.”

Do not assume the cause. Trace the actual flow from PrescriptionPad through preview, print, download, and any PDF creation or browser print path. Reproduce the failure in the supported browser and identify whether the problem is:
- No PDF actually being generated
- Popup blocking
- Broken print preview
- Invalid Blob/object URL
- Download/open behavior
- Missing persisted prescription
- Mobile/tablet browser behavior

Implement the smallest reliable fix. Define an explicit user-facing action such as “Preview & print” or “Download PDF”—do not label browser printing as PDF download if no PDF is created.

Acceptance criteria:
- Rx opens or downloads reliably in Chrome and Edge.
- Patient, doctor, drug, dosage, date, and clinic details render correctly.
- A useful error message appears if generation fails.
- No blank document or silent click.
- Existing prescription persistence is preserved.
- Add a regression test for the fixed behavior and manually verify the browser flow.

Improve the AuraSmile OS odontogram and treatment-plan frontend for chairside use.

Priorities:
- Make selected tooth and surface unmistakable
- Differentiate existing condition, diagnosis, planned treatment, and completed treatment
- Make adult versus pediatric dentition clear
- Make actions usable with gloved hands on a tablet
- Show quick access to the relevant case note and plan
- Provide undo and confirmation for consequential changes
- Preserve FDI validation and all existing clinical domain tests
- Show visible save/sync status and recoverable error feedback

Do not auto-apply AI imaging findings to the chart. Provide a short interaction specification, then implement and test the highest-impact improvements.

Build a compact, reusable frontend design system for AuraSmile OS based on the chosen premium clinical direction.

Standardize tokens and reusable components for:
- Typography, spacing, color, radius, elevation, focus rings
- Primary/secondary/destructive buttons
- Inputs, selects, textareas, clinical chips
- Page headers, patient context bar, cards, tables, filters
- Medical alerts and status badges
- Loading skeletons, empty states, errors
- Toasts, confirmation dialogs, save/sync indicators

Replace inconsistent styling gradually, starting with the application shell and the dental case history golden path. Avoid a blanket rewrite of every component. Meet accessible contrast and keyboard requirements. Include a visual QA checklist for desktop and tablet widths.

Perform a focused frontend quality pass on the redesigned AuraSmile OS golden path:

Today → Find Patient → Open Dental Case History → Select Tooth → Edit Diagnosis/Plan/Advice → Save → Create Rx → Preview/Download → Return to Visit History.

Check:
- Doctor, front-desk, and owner permissions
- Desktop and tablet responsiveness
- Keyboard/focus behavior and accessible names
- Loading, empty, error, offline, and save feedback
- No accidental loss of edited text
- No misleading “Saved” message
- No broken print/PDF actions
- No live screens showing demo data as real clinic data
- No layout overlap, clipped menus, or horizontal scroll traps

Run unit tests and build. Add browser-based E2E tests for the most important flows. Return a severity-ranked list of any remaining problems with reproduction steps.