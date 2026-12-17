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
