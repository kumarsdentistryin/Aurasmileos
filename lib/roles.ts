/**
 * Canonical clinic roles and permission groups.
 *
 * Keep this module dependency-free: Prisma stores the same values in the
 * Postgres `Role` enum, while UI, navigation and API helpers import these
 * groups so a new role cannot be added in one place and forgotten elsewhere.
 */
export const STAFF_ROLES = [
  'ADMIN',
  'DOCTOR',
  'NURSE',
  'DENTAL_ASSISTANT',
  'HYGIENIST',
  'RECEPTIONIST',
  'LAB_TECH',
  'ACCOUNTANT',
] as const

export type StaffRole = (typeof STAFF_ROLES)[number]

export const ROLE_LABELS: Record<StaffRole, string> = {
  ADMIN: 'Admin',
  DOCTOR: 'Doctor',
  NURSE: 'Nurse',
  DENTAL_ASSISTANT: 'Dental Assistant',
  HYGIENIST: 'Hygienist',
  RECEPTIONIST: 'Receptionist',
  LAB_TECH: 'Lab Technician',
  ACCOUNTANT: 'Accountant',
}

/** Chairside clinical support: queue, patients and clinical work, not money. */
export const CLINICAL_SUPPORT_ROLES = ['NURSE', 'DENTAL_ASSISTANT', 'HYGIENIST'] as const

/** Roles that may work the appointment desk and patient list. */
export const CLINIC_DESK_ROLES = [
  'ADMIN',
  'DOCTOR',
  'NURSE',
  'DENTAL_ASSISTANT',
  'HYGIENIST',
  'RECEPTIONIST',
] as const

/** Roles that may see or change money, billing and financial reports. */
export const MONEY_ROLES = ['ADMIN', 'ACCOUNTANT', 'RECEPTIONIST'] as const

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === 'string' && (STAFF_ROLES as readonly string[]).includes(value)
}

export function roleLabel(value: string): string {
  return isStaffRole(value) ? ROLE_LABELS[value] : value.replaceAll('_', ' ')
}

/**
 * Single source of truth mapping dashboard URL prefixes to allowed roles.
 * Longest matching prefix wins (so `/reports/audit-log` overrides `/reports`).
 * Keep in sync with `config/nav.ts`.
 */
export const ROUTE_ROLE_ACCESS: Record<string, readonly StaffRole[]> = {
  '/settings/profile': STAFF_ROLES,
  '/settings': ['ADMIN'],
  '/staff': ['ADMIN'],
  '/inventory': ['ADMIN'],
  '/devices': ['ADMIN'],
  '/reports/audit-log': ['ADMIN'],
  '/reports': ['ADMIN', 'ACCOUNTANT', 'DOCTOR'],
  '/communications/analytics': ['ADMIN'],
  '/communications/automations': ['ADMIN'],
  '/communications/feedback': ['ADMIN'],
  '/communications': ['ADMIN', 'RECEPTIONIST'],
  '/billing/insurance/providers': ['ADMIN'],
  '/billing/insurance': ['ADMIN', 'ACCOUNTANT'],
  '/billing/reports': ['ADMIN', 'ACCOUNTANT'],
  '/billing': ['ADMIN', 'ACCOUNTANT', 'RECEPTIONIST'],
  '/appointments/waitlist': ['ADMIN', 'RECEPTIONIST'],
  '/treatments': ['ADMIN', 'DOCTOR', 'NURSE', 'DENTAL_ASSISTANT', 'HYGIENIST'],
  '/prescriptions': ['ADMIN', 'DOCTOR'],
  '/medications': ['ADMIN', 'DOCTOR', 'NURSE', 'HYGIENIST'],
  '/lab': ['ADMIN', 'DOCTOR', 'DENTAL_ASSISTANT', 'LAB_TECH'],
  '/sterilization/reports': ['ADMIN'],
  '/sterilization': ['ADMIN', 'DOCTOR', 'NURSE', 'DENTAL_ASSISTANT', 'HYGIENIST'],
  '/video': ['ADMIN', 'DOCTOR', 'RECEPTIONIST'],
  '/crm/segments': ['ADMIN'],
  '/crm': ['ADMIN', 'RECEPTIONIST', 'DOCTOR'],
  '/chat': ['ADMIN', 'DOCTOR'],
}

/** Lab bench: orders, vendors, and status updates. */
export const LAB_ROLES = ROUTE_ROLE_ACCESS['/lab']

/** Recalls, loyalty, memberships, and referrals. */
export const CRM_ROLES = ROUTE_ROLE_ACCESS['/crm']

/** Patient segments expose spend and visit history. */
export const CRM_SEGMENT_ROLES = ROUTE_ROLE_ACCESS['/crm/segments']

/** SMS, templates, and survey history. */
export const COMMUNICATION_ROLES = ROUTE_ROLE_ACCESS['/communications']

/** Video consult list and join. */
export const VIDEO_ROLES = ROUTE_ROLE_ACCESS['/video']

/** Treatment records and treatment plans. */
export const TREATMENT_ROLES = ROUTE_ROLE_ACCESS['/treatments']

/** Front-desk waitlist. */
export const WAITLIST_ROLES = ROUTE_ROLE_ACCESS['/appointments/waitlist']

const SORTED_ROUTE_PREFIXES = Object.keys(ROUTE_ROLE_ACCESS).sort((a, b) => b.length - a.length)

export function rolesForPath(pathname: string): readonly StaffRole[] | null {
  const prefix = SORTED_ROUTE_PREFIXES.find(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  )
  return prefix ? ROUTE_ROLE_ACCESS[prefix] : null
}

/** Role-appropriate default workspace after sign-in or hitting `/dashboard`. */
export function defaultRouteForRole(role?: string | null): string {
  switch (role) {
    case 'ACCOUNTANT':
      return '/billing'
    case 'LAB_TECH':
      return '/lab'
    default:
      return '/appointments/queue'
  }
}
