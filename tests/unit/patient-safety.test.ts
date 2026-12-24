import { describe, expect, it } from 'vitest'
import { patientSearchWhere } from '@/lib/patient-search'
import { allergySummary, medicalHistorySchema } from '@/lib/medical-history'
import { computeRxQuantity } from '@/lib/patient-validation'
import { findAllergyConflicts } from '@/lib/prescriptions/safety'

describe('patient search', () => {
  it('splits a full name into tokens so first and last name can match separately', () => {
    expect(patientSearchWhere('Karthik  Sharma')).toEqual({
      AND: [
        {
          OR: [
            { patientId: { contains: 'Karthik', mode: 'insensitive' } },
            { firstName: { contains: 'Karthik', mode: 'insensitive' } },
            { lastName: { contains: 'Karthik', mode: 'insensitive' } },
            { phone: { contains: 'Karthik' } },
            { email: { contains: 'Karthik', mode: 'insensitive' } },
          ],
        },
        {
          OR: [
            { patientId: { contains: 'Sharma', mode: 'insensitive' } },
            { firstName: { contains: 'Sharma', mode: 'insensitive' } },
            { lastName: { contains: 'Sharma', mode: 'insensitive' } },
            { phone: { contains: 'Sharma' } },
            { email: { contains: 'Sharma', mode: 'insensitive' } },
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

describe('prescription allergy matching', () => {
  it('matches allergy families and exact words without false-positive substrings', () => {
    const familyClash = findAllergyConflicts(
      [{ medicationName: 'Amoxicillin 500mg' }],
      { drugAllergies: 'Penicillin' },
      []
    )
    expect(familyClash).toHaveLength(1)

    const falsePositive = findAllergyConflicts(
      [{ medicationName: 'Paracetamol 500mg' }],
      { drugAllergies: 'Ace' },
      []
    )
    expect(falsePositive).toHaveLength(0)

    const contraindicationClash = findAllergyConflicts(
      [{ medicationId: 'm1', medicationName: 'Ketorolac 10mg' }],
      { drugAllergies: 'NSAID' },
      [{ id: 'm1', name: 'Ketorolac', contraindications: 'Avoid in NSAID allergy' }]
    )
    expect(contraindicationClash.length).toBeGreaterThan(0)
  })
})
