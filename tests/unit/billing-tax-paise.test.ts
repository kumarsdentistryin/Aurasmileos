import { describe, it, expect } from 'vitest'
import { calculateInvoiceTotals, toPaise, fromPaise } from '@/lib/billing-utils'

describe('Part A: GST tax-head derivation and paise-exact math', () => {
  it('derives CGST + SGST for same-state supply', () => {
    const res = calculateInvoiceTotals(
      [{ quantity: 1, unitPrice: 1000, taxable: true }],
      'FIXED',
      0,
      9,
      9,
      { country: 'IN', clinicRegion: 'Karnataka', placeOfSupply: 'Karnataka' }
    )
    expect(res.cgstAmount).toBe(90)
    expect(res.sgstAmount).toBe(90)
    expect(res.totalTax).toBe(180)
    expect(res.totalAmount).toBe(1180)
  })

  it('derives IGST for inter-state supply', () => {
    const res = calculateInvoiceTotals(
      [{ quantity: 1, unitPrice: 1000, taxable: true }],
      'FIXED',
      0,
      9,
      9,
      { country: 'IN', clinicRegion: 'Karnataka', placeOfSupply: 'Maharashtra', igstRate: 18 }
    )
    expect(res.cgstAmount).toBe(0)
    expect(res.sgstAmount).toBe(0)
    expect(res.totalTax).toBe(180)
    expect(res.totalAmount).toBe(1180)
    expect(res.taxComponents.some((c) => c.code === 'IGST')).toBe(true)
  })

  it('keeps paise-exact rounding without IEEE-754 float drift', () => {
    expect(fromPaise(toPaise(1234.56))).toBe(1234.56)
    const res = calculateInvoiceTotals(
      [{ quantity: 3, unitPrice: 1234.56, taxable: false }],
      'FIXED',
      0
    )
    expect(res.subtotal).toBe(3703.68)
    expect(res.totalAmount).toBe(3703.68)
  })
})
