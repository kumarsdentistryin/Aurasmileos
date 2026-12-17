import { describe, expect, it } from 'vitest'
import { createStaffSchema } from '@/lib/staff-validation'
import { CLINIC_DESK_ROLES, MONEY_ROLES, ROLE_LABELS } from '@/lib/roles'

const base = {
  firstName: 'Meera',
  lastName: 'Nair',
  email: ' MEERA@Clinic.in ',
  phone: '+91 98765 43210',
  role: 'NURSE',
  password: 'temporary-password',
}

describe('staff creation validation', () => {
  it('accepts clinical support roles and normalises email', () => {
    const parsed = createStaffSchema.parse(base)
    expect(parsed.role).toBe('NURSE')
    expect(parsed.email).toBe('meera@clinic.in')
    expect(ROLE_LABELS.DENTAL_ASSISTANT).toBe('Dental Assistant')
  })

  it('gives a specific error for an invalid email or role', () => {
    const parsed = createStaffSchema.safeParse({ ...base, email: 'not-an-email', role: 'OWNER' })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      expect(parsed.error.issues.map((issue) => issue.message)).toContain(
        'Enter a valid staff email address'
      )
      expect(parsed.error.issues.map((issue) => issue.message)).toContain(
        'Choose a valid staff role'
      )
    }
  })

  it('keeps clinical support on the desk but away from money by default', () => {
    expect(CLINIC_DESK_ROLES).toContain('NURSE')
    expect(CLINIC_DESK_ROLES).toContain('DENTAL_ASSISTANT')
    expect(MONEY_ROLES).not.toContain('NURSE')
    expect(MONEY_ROLES).not.toContain('DENTAL_ASSISTANT')
    expect(MONEY_ROLES).not.toContain('HYGIENIST')
  })
})
