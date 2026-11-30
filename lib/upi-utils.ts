/**
 * Dynamic Indian UPI Payment URI builder (NPCI-compliant)
 */

export interface UpiPaymentParams {
  vpa: string
  payeeName: string
  amountInr: number
  transactionNote?: string
  invoiceNumber?: string
}

export function buildUpiPaymentUri(params: UpiPaymentParams): string | null {
  const vpa = params.vpa.trim()
  if (!vpa || !vpa.includes('@')) return null

  const amount = Math.max(0, Number(params.amountInr) || 0)
  const query = new URLSearchParams({
    pa: vpa,
    pn: params.payeeName.trim() || 'Dental Clinic',
    cu: 'INR',
  })

  if (amount > 0) {
    query.set('am', amount.toFixed(2))
  }
  if (params.transactionNote) {
    query.set('tn', params.transactionNote.slice(0, 80))
  }
  if (params.invoiceNumber) {
    query.set('tr', params.invoiceNumber.slice(0, 35))
  }

  return `upi://pay?${query.toString()}`
}
