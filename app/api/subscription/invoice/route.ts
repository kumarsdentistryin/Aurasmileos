import { NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { prisma } from '@/lib/prisma'
import {
  getClinicSubscription,
  GST_RATE_PERCENT,
  SUBSCRIPTION_PLANS,
} from '@/lib/subscription'
import { escapeHtml } from '@/lib/html'

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Paid / Active',
  PAST_DUE: 'Past due',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
  TRIALING: 'Trial active',
}

export async function GET() {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN', 'ACCOUNTANT'])
  if (error || !hospitalId) {
    return error || NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [hospital, sub] = await Promise.all([
    prisma.hospital.findUnique({
      where: { id: hospitalId },
      select: { name: true, gstNumber: true, state: true, address: true },
    }),
    getClinicSubscription(hospitalId),
  ])

  if (!sub.lastInvoiceNumber || !sub.lastAmountInr) {
    return NextResponse.json(
      { error: 'No paid subscription invoice is available yet.' },
      { status: 404 }
    )
  }

  const planDef = SUBSCRIPTION_PLANS.STARTER

  const baseInr =
    sub.billingCycle === 'ANNUAL' ? planDef.annualInr : planDef.monthlyInr
  const gstInr = Math.round((baseInr * GST_RATE_PERCENT) / 100 * 100) / 100
  const totalInr = Math.round((baseInr + gstInr) * 100) / 100
  const invoiceNo = escapeHtml(sub.lastInvoiceNumber)
  const statusLabel = escapeHtml(STATUS_LABELS[sub.status] || sub.status)
  const clinicName = escapeHtml(hospital?.name || 'Clinic')
  const clinicGst = hospital?.gstNumber ? escapeHtml(hospital.gstNumber) : ''
  const clinicState = hospital?.state ? escapeHtml(hospital.state) : ''
  const clinicAddress = hospital?.address ? escapeHtml(hospital.address) : ''
  const cycleLabel = sub.billingCycle === 'ANNUAL' ? 'Annual' : 'Monthly'

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Subscription Invoice ${invoiceNo}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 720px; margin: 40px auto; color: #0f172a; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #e2e8f0; }
    .right { text-align: right; font-variant-numeric: tabular-nums; }
    .total { font-weight: 700; font-size: 1.1rem; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>AuraSmile OS — Subscription Invoice</h1>
      <p>Software Subscription (Flat Pricing · No Extra Chair Fees)</p>
    </div>
    <div class="right">
      <p><strong>Invoice #:</strong> ${invoiceNo}</p>
      <p><strong>Status:</strong> ${statusLabel}</p>
    </div>
  </div>
  <div style="margin-top: 20px;">
    <p><strong>Billed To:</strong> ${clinicName}</p>
    ${clinicAddress ? `<p><strong>Address:</strong> ${clinicAddress}</p>` : ''}
    ${clinicGst ? `<p><strong>Clinic GSTIN:</strong> ${clinicGst}</p>` : ''}
    ${clinicState ? `<p><strong>State:</strong> ${clinicState}</p>` : ''}
  </div>
  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th>Cycle</th>
        <th class="right">Amount (INR)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${escapeHtml(planDef.name)} Plan (Unlimited chairs)</td>
        <td>${cycleLabel}</td>
        <td class="right">₹${baseInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
      </tr>
      ${
        GST_RATE_PERCENT > 0
          ? `<tr>
        <td>GST (${GST_RATE_PERCENT}%)</td>
        <td>-</td>
        <td class="right">₹${gstInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
      </tr>`
          : `<tr>
        <td>GST</td>
        <td>-</td>
        <td class="right">Not applicable (₹0.00)</td>
      </tr>`
      }
      <tr class="total">
        <td>Total</td>
        <td>-</td>
        <td class="right">₹${totalInr.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
      </tr>
    </tbody>
  </table>
</body>
</html>`

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
    },
  })
}
