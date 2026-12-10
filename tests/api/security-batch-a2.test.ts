// Batch A (second half): device ingestion, OAuth state, cross-tenant ids,
// rate-limited public endpoints.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@/lib/prisma', () => import('../__mocks__/prisma'))
vi.mock('@/lib/api-helpers', () => ({ requireAuthAndRole: vi.fn() }))

const { mockCheckRateLimit } = vi.hoisted(() => ({ mockCheckRateLimit: vi.fn() }))
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: mockCheckRateLimit,
  getClientIp: () => '203.0.113.7',
}))

import { POST as deviceDataPOST } from '@/app/api/devices/data/route'
import { PUT as referralPUT } from '@/app/api/referrals/[id]/route'
import { POST as signupPOST } from '@/app/api/public/signup/route'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { hashDeviceKey } from '@/lib/device-keys'
import { signOAuthState, verifyOAuthState } from '@/lib/oauth-state'

function jsonReq(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(url, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 5, retryAfterMs: 0 })
})

// ── A5: device ingestion ─────────────────────────────────────────────────────

describe('A5 device ingestion', () => {
  const body = { deviceId: 'd1', data: { heartRate: 72 } }

  it('rejects a device without a key', async () => {
    vi.mocked(prisma.device.findUnique).mockResolvedValue({
      id: 'd1',
      metadata: { apiKeyHash: hashDeviceKey('real-key') },
    } as any)

    const res = await deviceDataPOST(jsonReq('http://localhost/api/devices/data', body))

    expect(res.status).toBe(401)
    expect(prisma.deviceDataLog.create).not.toHaveBeenCalled()
  })

  it('rejects a wrong key', async () => {
    vi.mocked(prisma.device.findUnique).mockResolvedValue({
      id: 'd1',
      metadata: { apiKeyHash: hashDeviceKey('real-key') },
    } as any)

    const res = await deviceDataPOST(
      jsonReq('http://localhost/api/devices/data', body, { 'x-device-key': 'guess' })
    )

    expect(res.status).toBe(401)
    expect(prisma.deviceDataLog.create).not.toHaveBeenCalled()
  })

  it('returns 404 for an unknown device and writes nothing', async () => {
    vi.mocked(prisma.device.findUnique).mockResolvedValue(null)

    const res = await deviceDataPOST(
      jsonReq('http://localhost/api/devices/data', body, { 'x-device-key': 'any' })
    )

    expect(res.status).toBe(404)
    expect(prisma.deviceDataLog.create).not.toHaveBeenCalled()
  })

  it('accepts a reading with the device key', async () => {
    vi.mocked(prisma.device.findUnique).mockResolvedValue({
      id: 'd1',
      metadata: { apiKeyHash: hashDeviceKey('real-key') },
    } as any)
    vi.mocked(prisma.deviceDataLog.create).mockResolvedValue({ id: 'log1' } as any)
    vi.mocked(prisma.device.update).mockResolvedValue({} as any)

    const res = await deviceDataPOST(
      jsonReq('http://localhost/api/devices/data', body, { 'x-device-key': 'real-key' })
    )

    expect(res.status).toBe(201)
    expect(prisma.deviceDataLog.create).toHaveBeenCalled()
  })
})

// ── A6: OAuth state ──────────────────────────────────────────────────────────

describe('A6 calendar OAuth state', () => {
  const payload = { userId: 'u1', hospitalId: 'h1', provider: 'GOOGLE' as const }

  it('accepts a state it signed', () => {
    const state = signOAuthState(payload)
    expect(verifyOAuthState(state, 'GOOGLE')).toMatchObject(payload)
  })

  it('rejects a tampered state', () => {
    const state = signOAuthState(payload)
    const [body, signature] = state.split('.')
    const forgedBody = Buffer.from(
      JSON.stringify({ ...payload, userId: 'attacker', exp: Date.now() + 60_000 })
    ).toString('base64url')

    expect(verifyOAuthState(`${forgedBody}.${signature}`, 'GOOGLE')).toBeNull()
    expect(verifyOAuthState(`${body}.${'0'.repeat(64)}`, 'GOOGLE')).toBeNull()
  })

  it('rejects an expired state', () => {
    const state = signOAuthState(payload, Date.now() - 11 * 60 * 1000)
    expect(verifyOAuthState(state, 'GOOGLE')).toBeNull()
  })

  it('rejects a state issued for another provider', () => {
    const state = signOAuthState(payload)
    expect(verifyOAuthState(state, 'OUTLOOK')).toBeNull()
  })
})

// ── A9: cross-tenant foreign keys ────────────────────────────────────────────

describe('A9 cross-tenant ids', () => {
  it("rejects a referred patient from another clinic", async () => {
    vi.mocked(requireAuthAndRole).mockResolvedValue({
      error: null,
      user: { id: 'u1', role: 'ADMIN' },
      hospitalId: 'h1',
      session: { user: { id: 'u1', role: 'ADMIN' } },
    } as any)
    vi.mocked(prisma.referral.findUnique).mockResolvedValue({
      id: 'r1',
      hospitalId: 'h1',
    } as any)
    vi.mocked(prisma.patient.findFirst).mockResolvedValue(null)

    const res = await referralPUT(
      new NextRequest('http://localhost/api/referrals/r1', {
        method: 'PUT',
        body: JSON.stringify({ referredPatientId: 'patient-of-clinic-2' }),
        headers: { 'Content-Type': 'application/json' },
      }),
      { params: Promise.resolve({ id: 'r1' }) } as any
    )

    expect(res.status).toBe(400)
    expect(prisma.referral.update).not.toHaveBeenCalled()
  })
})

// ── A10: public endpoint rate limits ─────────────────────────────────────────

describe('A10 public signup rate limit', () => {
  it('answers 429 once the IP limit is used up', async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, remaining: 0, retryAfterMs: 60_000 })

    const res = await signupPOST(
      jsonReq('http://localhost/api/public/signup', {
        hospitalName: 'Test Clinic',
        adminName: 'Owner',
        email: 'owner@example.com',
        phone: '9876543210',
        password: 'long-password',
      })
    )

    expect(res.status).toBe(429)
    expect(prisma.user.findUnique).not.toHaveBeenCalled()
  })
})
