import { describe, it, expect } from 'vitest'
import {
  computeAgeFromDob,
  computeRxQuantity,
  normalizeIndianPhone,
} from '@/lib/patient-validation'

describe('patient validation & Rx quantity', () => {
  it('normalizes valid Indian mobile numbers and rejects invalid ones', () => {
    expect(normalizeIndianPhone('9845011223')).toBe('9845011223')
    expect(normalizeIndianPhone('+91 98450-11223')).toBe('9845011223')
    expect(normalizeIndianPhone('123')).toBeNull()
    expect(normalizeIndianPhone('1234567890')).toBeNull()
  })

  it('rejects future DOB and derives age from DOB', () => {
    const now = new Date('2026-12-17T00:00:00.000Z')
    expect(computeAgeFromDob('2030-01-01', now)).toBeNull()
    expect(computeAgeFromDob('1992-05-14', now)).toBe(34)
  })

  it('computes Rx quantity from frequency and duration', () => {
    expect(computeRxQuantity('Twice daily', '5 days')).toBe(10)
    expect(computeRxQuantity('1-1-1', '3 days')).toBe(9)
    expect(computeRxQuantity('Once daily', '7 days')).toBe(7)
  })
})
