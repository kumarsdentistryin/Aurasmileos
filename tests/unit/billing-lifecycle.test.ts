import { describe, it, expect } from 'vitest'
import { toPaise, fromPaise } from '@/lib/billing-utils'

function computeBalance(totalAmount: number, paidAmount: number): number {
  return Math.max(0, fromPaise(toPaise(totalAmount) - toPaise(paidAmount)))
}

describe('Part B: Invoice lifecycle & partial payment math', () => {
  it('computes partial payment and full settlement balances accurately', () => {
    const total = 1180
    const afterPartial = computeBalance(total, 500)
    expect(afterPartial).toBe(680)

    const afterFinal = computeBalance(total, 500 + 680)
    expect(afterFinal).toBe(0)
  })

  it('excludes DRAFT and CANCELLED statuses from billed totals', () => {
    const invoices = [
      { status: 'DRAFT', totalAmount: 5000, paidAmount: 0 },
      { status: 'PENDING', totalAmount: 1180, paidAmount: 0 },
      { status: 'PARTIALLY_PAID', totalAmount: 2000, paidAmount: 500 },
      { status: 'CANCELLED', totalAmount: 3000, paidAmount: 0 },
    ]
    const billed = invoices
      .filter((i) => !['DRAFT', 'CANCELLED'].includes(i.status))
      .reduce((sum, i) => sum + i.totalAmount, 0)
    const outstanding = invoices
      .filter((i) => ['PENDING', 'PARTIALLY_PAID', 'OVERDUE'].includes(i.status))
      .reduce((sum, i) => sum + computeBalance(i.totalAmount, i.paidAmount), 0)

    expect(billed).toBe(3180)
    expect(outstanding).toBe(2680)
  })
})
