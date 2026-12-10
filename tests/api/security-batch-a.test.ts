// Batch A security regressions: webhook secret, survey responses, comms
// credentials, cron auth.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'

vi.mock('@/lib/prisma', () => import('../__mocks__/prisma'))
vi.mock('@/lib/api-helpers', () => ({ requireAuthAndRole: vi.fn() }))

const { mockGetGateway, mockSettle, mockCheckRateLimit } = vi.hoisted(() => ({
  mockGetGateway: vi.fn(),
  mockSettle: vi.fn(),
  mockCheckRateLimit: vi.fn(),
}))

vi.mock('@/lib/payment-gateways', () => ({ getGateway: mockGetGateway }))
vi.mock('@/lib/payment-gateways/settle', () => ({ settlePayment: mockSettle }))
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: mockCheckRateLimit,
  getClientIp: () => '203.0.113.7',
}))

import { POST as webhookPOST } from '@/app/api/webhooks/payment/[provider]/route'
import {
  GET as gatewayGET,
  PUT as gatewayPUT,
} from '@/app/api/settings/billing/gateway/route'
import {
  GET as responsesGET,
  POST as responsesPOST,
} from '@/app/api/communications/surveys/[id]/responses/route'
import {
  GET as commsGET,
  POST as commsPOST,
} from '@/app/api/settings/communications/route'
import { POST as cleanupPOST } from '@/app/api/cron/cleanup/route'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { decrypt } from '@/lib/encryption'
import { RazorpayGateway } from '@/lib/payment-gateways/razorpay'

function jsonReq(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(url, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

function params(id: string) {
  return { params: Promise.resolve({ id }) }
}

function providerParams(provider: string) {
  return { params: Promise.resolve({ provider }) }
}

function asAdmin() {
  vi.mocked(requireAuthAndRole).mockResolvedValue({
    error: null,
    user: { id: 'u1', role: 'ADMIN' },
    hospitalId: 'h1',
    session: { user: { id: 'u1', role: 'ADMIN' } },
  } as any)
}

beforeEach(() => {
  vi.clearAllMocks()
  mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 5, retryAfterMs: 0 })
  asAdmin()
})

// ── A1: webhook secret ───────────────────────────────────────────────────────

describe('A1 payment webhook secret', () => {
  it('rejects a signed-looking webhook when the clinic has no webhook secret', async () => {
    vi.mocked(prisma.payment.findFirst).mockResolvedValue({
      id: 'pay1',
      hospitalId: 'h1',
      status: 'PENDING',
      invoiceId: 'inv1',
      amount: 5000,
      gatewayOrderId: 'order_1',
    } as any)
    mockGetGateway.mockResolvedValue({
      gateway: { verifyWebhook: vi.fn().mockReturnValue(true) },
      credentials: { provider: 'RAZORPAY' },
    })

    const res = await webhookPOST(
      jsonReq(
        'http://localhost/api/webhooks/payment/razorpay',
        { event: 'payment.captured', payload: { payment: { entity: { order_id: 'order_1' } } } },
        { 'x-razorpay-signature': 'anything' }
      ),
      providerParams('razorpay') as any
    )

    expect(res.status).toBe(503)
    expect((await res.json()).status).toBe('webhook_secret_unset')
    expect(mockSettle).not.toHaveBeenCalled()
    expect(prisma.payment.update).not.toHaveBeenCalled()
  })

  it('stores the webhook secret encrypted', async () => {
    vi.mocked(prisma.paymentGatewayConfig.findUnique).mockResolvedValue(null)
    vi.mocked(prisma.paymentGatewayConfig.upsert).mockResolvedValue({
      provider: 'RAZORPAY',
      isEnabled: true,
      isLiveMode: false,
    } as any)

    const res = await gatewayPUT(
      jsonReq('http://localhost/api/settings/billing/gateway', {
        provider: 'RAZORPAY',
        isEnabled: true,
        razorpayKeyId: 'rzp_test_1',
        razorpayKeySecret: 'keysecret',
        webhookSecret: 'whsec_live_1',
      })
    )

    expect(res.status).toBe(200)
    const call = vi.mocked(prisma.paymentGatewayConfig.upsert).mock.calls[0][0] as any
    expect(call.create.webhookSecret).not.toBe('whsec_live_1')
    expect(decrypt(call.create.webhookSecret)).toBe('whsec_live_1')
  })

  it('masks the webhook secret on read', async () => {
    vi.mocked(prisma.paymentGatewayConfig.findUnique).mockResolvedValue({
      provider: 'RAZORPAY',
      isEnabled: true,
      isLiveMode: false,
      razorpayKeyId: 'rzp_test_1',
      razorpayKeySecret: null,
      phonepeMerchantId: null,
      phonepeSaltKey: null,
      phonepeSaltIndex: null,
      paytmMid: null,
      paytmMerchantKey: null,
      paytmWebsite: null,
      webhookSecret: 'not-real-ciphertext',
    } as any)

    const body = await (await gatewayGET()).json()
    expect(body.config.webhookSecret).toBe('****text')
  })

  it('Razorpay signature check never passes without a secret', () => {
    const gateway = new RazorpayGateway({
      provider: 'RAZORPAY',
      isLiveMode: false,
      razorpayKeyId: 'k',
      razorpayKeySecret: 's',
    })
    expect(gateway.verifyWebhook('body', 'a'.repeat(64), '')).toBe(false)
    expect(gateway.verifyWebhook('body', '', 'secret')).toBe(false)
  })
})

// ── A2: survey responses ─────────────────────────────────────────────────────

describe('A2 survey responses', () => {
  it('requires auth on GET', async () => {
    vi.mocked(requireAuthAndRole).mockResolvedValue({
      error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
      user: null,
      hospitalId: null,
      session: null,
    } as any)

    const res = await responsesGET(
      new NextRequest('http://localhost/api/communications/surveys/s1/responses'),
      params('s1') as any
    )
    expect(res.status).toBe(401)
  })

  it("returns 404 for another clinic's survey", async () => {
    vi.mocked(prisma.survey.findFirst).mockResolvedValue(null)

    const res = await responsesGET(
      new NextRequest('http://localhost/api/communications/surveys/s2/responses'),
      params('s2') as any
    )
    expect(res.status).toBe(404)
    expect(vi.mocked(prisma.survey.findFirst).mock.calls[0][0]?.where).toEqual({
      id: 's2',
      hospitalId: 'h1',
    })
  })

  it('throttles anonymous submissions', async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, remaining: 0, retryAfterMs: 30_000 })
    vi.mocked(prisma.survey.findUnique).mockResolvedValue({ id: 's1', isActive: true } as any)

    const res = await responsesPOST(
      jsonReq('http://localhost/api/communications/surveys/s1/responses', {
        answers: { q1: 'ok' },
      }),
      params('s1') as any
    )
    expect(res.status).toBe(429)
    expect(prisma.surveyResponse.create).not.toHaveBeenCalled()
  })

  it("rejects a patientId from another clinic", async () => {
    vi.mocked(prisma.survey.findUnique).mockResolvedValue({
      id: 's1',
      hospitalId: 'h1',
      isActive: true,
      validUntil: null,
    } as any)
    vi.mocked(prisma.patient.findFirst).mockResolvedValue(null)

    const res = await responsesPOST(
      jsonReq('http://localhost/api/communications/surveys/s1/responses', {
        patientId: 'p-other-clinic',
        answers: { q1: 'ok' },
      }),
      params('s1') as any
    )
    expect(res.status).toBe(400)
    expect(prisma.surveyResponse.create).not.toHaveBeenCalled()
  })
})

// ── A3: comms credentials ────────────────────────────────────────────────────

describe('A3 communication settings', () => {
  it('asks for the ADMIN role on read and write', async () => {
    vi.mocked(prisma.setting.findMany).mockResolvedValue([])
    vi.mocked(prisma.setting.findUnique).mockResolvedValue(null)

    await commsGET(new NextRequest('http://localhost/api/settings/communications'))
    await commsPOST(
      jsonReq('http://localhost/api/settings/communications', {
        type: 'reviews',
        settings: { google_review_url: '' },
      })
    )

    expect(vi.mocked(requireAuthAndRole).mock.calls[0][0]).toEqual(['ADMIN'])
    expect(vi.mocked(requireAuthAndRole).mock.calls[1][0]).toEqual(['ADMIN'])
  })

  it('encrypts the SMS API key at rest', async () => {
    vi.mocked(prisma.setting.findUnique).mockResolvedValue(null)
    vi.mocked(prisma.setting.upsert).mockResolvedValue({} as any)

    const res = await commsPOST(
      jsonReq('http://localhost/api/settings/communications', {
        type: 'sms',
        settings: { gateway: 'MSG91', apiKey: 'sms_live_key', senderId: 'CLINIC' },
      })
    )
    expect(res.status).toBe(200)

    const blobCall = vi
      .mocked(prisma.setting.upsert)
      .mock.calls.find((c) => (c[0] as any).where.hospitalId_key.key === 'sms_settings')!
    const stored = JSON.parse((blobCall[0] as any).create.value)
    expect(stored.apiKey).not.toBe('sms_live_key')
    expect(decrypt(stored.apiKey)).toBe('sms_live_key')

    const rowCall = vi
      .mocked(prisma.setting.upsert)
      .mock.calls.find((c) => (c[0] as any).where.hospitalId_key.key === 'sms.apiKey')!
    expect(decrypt((rowCall[0] as any).create.value)).toBe('sms_live_key')
  })

  it('keeps the stored secret when the masked value comes back', async () => {
    const encrypted = (await import('@/lib/encryption')).encrypt('existing_key')
    vi.mocked(prisma.setting.findUnique).mockImplementation((async (args: any) =>
      args.where.hospitalId_key.key === 'sms.apiKey'
        ? { value: encrypted }
        : null) as any)
    vi.mocked(prisma.setting.upsert).mockResolvedValue({} as any)

    await commsPOST(
      jsonReq('http://localhost/api/settings/communications', {
        type: 'sms',
        settings: { gateway: 'MSG91', apiKey: '****_key', senderId: 'CLINIC' },
      })
    )

    const rowCall = vi
      .mocked(prisma.setting.upsert)
      .mock.calls.find((c) => (c[0] as any).where.hospitalId_key.key === 'sms.apiKey')!
    expect((rowCall[0] as any).create.value).toBe(encrypted)
  })
})

// ── A4: cron auth ────────────────────────────────────────────────────────────

describe('A4 cron cleanup auth', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('rejects "Bearer undefined" when CRON_SECRET is unset', async () => {
    vi.stubEnv('CRON_SECRET', '')

    const res = await cleanupPOST(
      new NextRequest('http://localhost/api/cron/cleanup', {
        method: 'POST',
        headers: { Authorization: 'Bearer undefined' },
      })
    )

    expect(res.status).toBe(401)
    expect(prisma.aIConversation.deleteMany).not.toHaveBeenCalled()
  })

  it('accepts the configured secret', async () => {
    vi.stubEnv('CRON_SECRET', 'cron-secret-1')
    vi.mocked(prisma.aIConversation.deleteMany).mockResolvedValue({ count: 0 })
    vi.mocked(prisma.aISkillExecution.deleteMany).mockResolvedValue({ count: 0 })
    vi.mocked(prisma.aIInsight.deleteMany).mockResolvedValue({ count: 0 })

    const res = await cleanupPOST(
      new NextRequest('http://localhost/api/cron/cleanup', {
        method: 'POST',
        headers: { Authorization: 'Bearer cron-secret-1' },
      })
    )

    expect(res.status).toBe(200)
  })
})
