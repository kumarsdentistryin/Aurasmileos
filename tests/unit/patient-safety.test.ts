import { describe, expect, it } from 'vitest'
import { patientSearchWhere } from '@/lib/patient-search'
import { allergySummary, medicalHistorySchema } from '@/lib/medical-history'
import { computeRxQuantity } from '@/lib/patient-validation'

describe('patient search', () => {
  it('splits a full name into tokens so first and last name can match separately', () => {
    expect(patientSearchWhere('Karthik  Sharma')).toEqual({
      AND: [
        {
          OR: [
            { patientId: { contains: 'Karthik' } },
            { firstName: { contains: 'Karthik' } },
            { lastName: { contains: 'Karthik' } },
            { phone: { contains: 'Karthik' } },
            { email: { contains: 'Karthik' } },
          ],
        },
        {
          OR: [
            { patientId: { contains: 'Sharma' } },
            { firstName: { contains: 'Sharma' } },
            { lastName: { contains: 'Sharma' } },
            { phone: { contains: 'Sharma' } },
            { email: { contains: 'Sharma' } },
          ],
        },
      ],
    })
  })
})

describe('medical history', () => {
  it('turns the allergy warning on when allergy details are entered', () => {
    const parsed = medicalHistorySchema.parse({ drugAllergies: 'Penicillin — rash' })
    expect(parsed.hasAllergies).toBe(true)
    expect(allergySummary(parsed)).toContain('Penicillin')
  })

  it('rejects unknown clinical fields instead of passing them to Prisma', () => {
    expect(medicalHistorySchema.safeParse({ allergies: 'Penicillin' }).success).toBe(false)
  })
})

describe('prescription quantity', () => {
  it('handles slot patterns and week durations', () => {
    expect(computeRxQuantity('1-1-0', '5 days')).toBe(10)
    expect(computeRxQuantity('1-0-1', '2 weeks')).toBe(28)
    expect(computeRxQuantity('Twice daily', '1 month')).toBe(60)
    expect(computeRxQuantity('SOS', '5 days')).toBeNull()
  })
})
