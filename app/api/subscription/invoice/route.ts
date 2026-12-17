import { NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { prisma } from '@/lib/prisma'
import { getClinicSubscription, SUBSCRIPTION_PLANS } from '@/lib/subscription'

export async function GET() {
  const { error, hospitalId } = await requireAuthAndRole()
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

  const planDef =
    sub.plan !== 'TRIAL' && sub.plan in SUBSCRIPTION_PLANS
      ? SUBSCRIPTION_PLANS[sub.plan]
      : SUBSCRIPTION_PLANS.STARTER

  const baseInr =
    sub.billingCycle === 'ANNUAL' ? planDef.annualInr : planDef.monthlyInr
  const gstInr = Math.round(baseInr * 0.18)
  const totalInr = baseInr + gstInr
  const invoiceNo = sub.lastInvoiceNumber || `SUB-${hospitalId.slice(0, 6).toUpperCase()}`

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Subscription GST Invoice ${invoiceNo}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 720px; margin: 40px auto; color: #0f172a; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; }
    th, td { text-align: left; padding: 10px; border-bottom: 1px solid #e2e8f0; }
    .right { text-align: right; }
    .total { font-weight: 700; font-size: 1.1rem; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>AuraSmile OS — Tax Invoice</h1>
      <p>SAC: 998314 (SaaS Subscription)</p>
    </div>
    <div class="right">
      <p><strong>Invoice #:</strong> ${invoiceNo}</p>
      <p><strong>Status:</strong> ${sub.status}</p>
    </div>
  </div>
  <div style="margin-top: 20px;">
    <p><strong>Billed To:</strong> ${hospital?.name || 'Clinic'}</p>
    ${hospital?.gstNumber ? `<p><strong>Clinic GSTIN:</strong> ${hospital.gstNumber}</p>` : ''}
    ${hospital?.state ? `<p><strong>State:</strong> ${hospital.state}</p>` : ''}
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
        <td>AuraSmile OS ${planDef.name} Plan</td>
        <td>${sub.billingCycle}</td>
        <td class="right">₹${baseInr.toLocaleString('en-IN')}</td>
      </tr>
      <tr>
        <td>GST (18%)</td>
        <td>-</td>
        <td class="right">₹${gstInr.toLocaleString('en-IN')}</td>
      </tr>
      <tr class="total">
        <td>Total</td>
        <td>-</td>
        <td class="right">₹${totalInr.toLocaleString('en-IN')}</td>
      </tr>
    </tbody>
  </table>
</body>
</html>`

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
    },
  })
}
