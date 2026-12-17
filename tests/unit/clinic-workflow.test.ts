import { describe, it, expect } from 'vitest'
import { INDIAN_DENTAL_PROCEDURES, INDIAN_DENTAL_MEDICATIONS } from '@/lib/clinic-seed'

describe('Indian Dental Catalogue Seed', () => {
  it('provides a complete starter catalogue of procedures and medications', () => {
    expect(INDIAN_DENTAL_PROCEDURES.length).toBeGreaterThanOrEqual(10)
    expect(INDIAN_DENTAL_MEDICATIONS.length).toBeGreaterThanOrEqual(8)
    expect(INDIAN_DENTAL_PROCEDURES.some((p) => p.code === 'RCT-01')).toBe(true)
    expect(INDIAN_DENTAL_MEDICATIONS.some((m) => m.name.includes('Augmentin'))).toBe(true)
  })
})
