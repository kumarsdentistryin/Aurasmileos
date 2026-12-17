# AuraSmileOS

Dental clinic management software for small and growing clinics in India — appointments, patients, clinical records, billing and day-to-day clinic operations in one place.

> **Status:** Private beta / pilot preparation. Features, pricing and availability may change before general launch.

## What it covers

- Appointments, queue and chair scheduling
- Patient records, medical history and allergy warnings
- Dental charting (FDI notation), treatments and treatment plans
- Prescriptions with a medication catalogue
- GST-aware invoicing, partial payments and outstanding dues
- Staff roles, including Doctor, Nurse, Dental Assistant, Hygienist and Receptionist
- Lab, inventory and sterilization workflows on higher plans
- Click-to-WhatsApp from patient, queue, invoice and recall screens (opens the clinic's own WhatsApp; not automated WhatsApp Business API sending)
- Aura assistant (Beta)

## Pricing (pilot)

Prices exclude GST.

| Plan    | Monthly |  Annual | Includes                                                                |
| ------- | ------: | ------: | ----------------------------------------------------------------------- |
| Starter |    ₹499 |  ₹4,990 | 1 chair, 50 SMS credits/month                                           |
| Growth  |    ₹999 |  ₹9,990 | Up to 3 chairs, 500 SMS credits/month, lab, inventory and sterilization |
| Pro     |  ₹1,999 | ₹19,990 | Unlimited chairs (fair use), 2,000 SMS credits/month                    |

Extra chair above the plan limit: ₹199/month + GST. 14-day trial.

## Tech stack

- Next.js 16, React 19, TypeScript
- PostgreSQL on Supabase, accessed through Prisma
- Better Auth
- Tailwind CSS, Radix UI
- Vitest and Playwright

## Local development

Prerequisites: Node.js (see `.nvmrc`) and a PostgreSQL database (Supabase or local).

```bash
npm install
cp .env.example .env   # fill in your own values; never commit .env
npm run db:generate
npm run db:migrate:deploy
npm run dev
```

Useful checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Data and security notes

- Never commit `.env` files, database URLs, service-role keys or payment secrets.
- Use clearly fake data in test clinics. Do not send WhatsApp, SMS or email to real patients from a test environment.
- Apply Prisma migrations to Supabase before deploying code that depends on new schema.

## Licence and attribution

This repository includes MIT-licensed open-source components. The original copyright and permission notices in [LICENSE](LICENSE) must be retained in copies or substantial portions of that software. AuraSmileOS branding, hosted service, support and pilot terms are separate from that licence.

## Support

Support contact details will be published here before general launch.
