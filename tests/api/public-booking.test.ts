// @ts-nocheck
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// ── Mocks ────────────────────────────────────────────────────────────────────

vi.mock('@/lib/prisma', () => import('../__mocks__/prisma'))

// Not testing rate limiting here; keep the shared limiter deterministic.
vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, remaining: 1, retryAfterMs: 0 }),
  getClientIp: vi.fn(() => 'test-ip'),
}))

// The real HMAC check needs a live NEXTAUTH_SECRET; the booking flow's use of
// it is covered by the OTP route's own tests.
vi.mock('@/lib/patient-auth', () => ({
  otpMatches: vi.fn(() => true),
}))

// ── Imports (after mocks) ────────────────────────────────────────────────────

import { GET as publicDoctorsGET } from '@/app/api/public/[slug]/doctors/route'
import { POST as publicBookPOST } from '@/app/api/public/[slug]/book/route'
import { prisma } from '@/lib/prisma'

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeReq(path: string, method = 'GET', body?: any): NextRequest {
  const url = `http://localhost${path}`
  const init: any = { method }
  if (body) {
    init.body = JSON.stringify(body)
    init.headers = { 'Content-Type': 'application/json' }
  }
  return new NextRequest(url, init)
}

function makeParams(slug: string) {
  return { params: Promise.resolve({ slug }) }
}

const FUTURE_DATE = '2027-03-15'

function bookingBody(overrides: Record<string, unknown> = {}) {
  return {
    phone: '9876543210',
    doctorId: 'd1',
    date: FUTURE_DATE,
    time: '10:00',
    otp: '123456',
    ...overrides,
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 1. GET /api/public/[slug]/doctors
// ═════════════════════════════════════════════════════════════════════════════

describe('GET /api/public/[slug]/doctors', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 404 when clinic not found', async () => {
    vi.mocked(prisma.hospital.findUnique).mockResolvedValue(null)

    const res = await publicDoctorsGET(
      makeReq('/api/public/nonexistent/doctors'),
      makeParams('nonexistent')
    )
    expect(res.status).toBe(404)
  })

  it('returns 403 when portal not enabled', async () => {
    vi.mocked(prisma.hospital.findUnique).mockResolvedValue({
      id: 'h1',
      name: 'Test Clinic',
      patientPortalEnabled: false,
    } as any)

    const res = await publicDoctorsGET(
      makeReq('/api/public/test-clinic/doctors'),
      makeParams('test-clinic')
    )
    expect(res.status).toBe(403)
  })

  it('returns doctors list with hospital name', async () => {
    vi.mocked(prisma.hospital.findUnique).mockResolvedValue({
      id: 'h1',
      name: 'Smile Dental',
      patientPortalEnabled: true,
    } as any)
    vi.mocked(prisma.staff.findMany).mockResolvedValue([
      { id: 'd1', firstName: 'Dr', lastName: 'Smith', specialization: 'General' },
      { id: 'd2', firstName: 'Dr', lastName: 'Jones', specialization: 'Ortho' },
    ] as any)

    const res = await publicDoctorsGET(
      makeReq('/api/public/smile-dental/doctors'),
      makeParams('smile-dental')
    )
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.doctors).toHaveLength(2)
    expect(body.hospitalName).toBe('Smile Dental')
  })
})

// ═════════════════════════════════════════════════════════════════════════════
// 2. POST /api/public/[slug]/book
// ═════════════════════════════════════════════════════════════════════════════

describe('POST /api/public/[slug]/book', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(prisma.patientOTP.findFirst).mockResolvedValue({
      id: 'otp1',
      otp: 'stored-hash',
      attempts: 0,
    } as any)
  })

  it('returns 400 when required fields missing', async () => {
    const res = await publicBookPOST(
      makeReq('/api/public/test/book', 'POST', { phone: '9876543210' }),
      makeParams('test')
    )
    expect(res.status).toBe(400)
  })

  it('requires a verified OTP before booking', async () => {
    vi.mocked(prisma.hospital.findUnique).mockResolvedValue({
      id: 'h1',
      patientPortalEnabled: true,
    } as any)
    // No live code for this phone.
    vi.mocked(prisma.patientOTP.findFirst).mockResolvedValue(null)

    const res = await publicBookPOST(
      makeReq('/api/public/test/book', 'POST', bookingBody()),
      makeParams('test')
    )

    expect(res.status).toBe(400)
    expect(prisma.appointment.create).not.toHaveBeenCalled()
  })

  it('rejects a booking without an OTP field', async () => {
    const body = bookingBody()
    delete body.otp

    const res = await publicBookPOST(
      makeReq('/api/public/test/book', 'POST', body),
      makeParams('test')
    )
    expect(res.status).toBe(400)
    expect(prisma.appointment.create).not.toHaveBeenCalled()
  })

  it('rejects a date in the past', async () => {
    vi.mocked(prisma.hospital.findUnique).mockResolvedValue({
      id: 'h1',
      patientPortalEnabled: true,
    } as any)

    const res = await publicBookPOST(
      makeReq('/api/public/test/book', 'POST', bookingBody({ date: '2020-01-01' })),
      makeParams('test')
    )
    expect(res.status).toBe(400)
    expect(prisma.appointment.create).not.toHaveBeenCalled()
  })

  it('returns 404 when clinic not found', async () => {
    vi.mocked(prisma.hospital.findUnique).mockResolvedValue(null)

    const res = await publicBookPOST(
      makeReq('/api/public/nonexistent/book', 'POST', bookingBody()),
      makeParams('nonexistent')
    )
    expect(res.status).toBe(404)
  })

  it('returns 403 when portal not enabled', async () => {
    vi.mocked(prisma.hospital.findUnique).mockResolvedValue({
      id: 'h1',
      patientPortalEnabled: false,
    } as any)

    const res = await publicBookPOST(
      makeReq('/api/public/test/book', 'POST', bookingBody()),
      makeParams('test')
    )
    expect(res.status).toBe(403)
  })

  it('returns 404 when patient not found', async () => {
    vi.mocked(prisma.hospital.findUnique).mockResolvedValue({
      id: 'h1',
      patientPortalEnabled: true,
    } as any)
    vi.mocked(prisma.patient.findFirst).mockResolvedValue(null)

    const res = await publicBookPOST(
      makeReq('/api/public/test/book', 'POST', bookingBody()),
      makeParams('test')
    )
    expect(res.status).toBe(404)
  })

  it('returns 404 when doctor not found', async () => {
    vi.mocked(prisma.hospital.findUnique).mockResolvedValue({
      id: 'h1',
      patientPortalEnabled: true,
    } as any)
    vi.mocked(prisma.patient.findFirst).mockResolvedValue({
      id: 'p1',
      firstName: 'John',
      lastName: 'Doe',
    } as any)
    vi.mocked(prisma.staff.findFirst).mockResolvedValue(null)

    const res = await publicBookPOST(
      makeReq('/api/public/test/book', 'POST', bookingBody({ doctorId: 'd-none' })),
      makeParams('test')
    )
    expect(res.status).toBe(404)
  })

  it('returns 409 for duplicate booking', async () => {
    vi.mocked(prisma.hospital.findUnique).mockResolvedValue({
      id: 'h1',
      patientPortalEnabled: true,
    } as any)
    vi.mocked(prisma.patient.findFirst).mockResolvedValue({
      id: 'p1',
      firstName: 'John',
      lastName: 'Doe',
    } as any)
    vi.mocked(prisma.staff.findFirst).mockResolvedValue({
      id: 'd1',
      firstName: 'Dr',
      lastName: 'Smith',
    } as any)
    // Existing appointment overlapping 10:00
    vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([
      { scheduledTime: '10:00', duration: 30 },
    ] as any)

    const res = await publicBookPOST(
      makeReq('/api/public/test/book', 'POST', bookingBody()),
      makeParams('test')
    )
    expect(res.status).toBe(409)
  })

  it('books appointment successfully', async () => {
    vi.mocked(prisma.hospital.findUnique).mockResolvedValue({
      id: 'h1',
      patientPortalEnabled: true,
    } as any)
    vi.mocked(prisma.patient.findFirst).mockResolvedValue({
      id: 'p1',
      firstName: 'John',
      lastName: 'Doe',
    } as any)
    vi.mocked(prisma.staff.findFirst).mockResolvedValue({
      id: 'd1',
      firstName: 'Dr',
      lastName: 'Smith',
    } as any)
    vi.mocked(prisma.appointment.findMany).mockResolvedValueOnce([])
    vi.mocked(prisma.appointment.findFirst).mockResolvedValueOnce({
      appointmentNo: 'APT00099',
    } as any) // last appt for number gen
    vi.mocked(prisma.appointment.create).mockResolvedValue({
      appointmentNo: 'APT00100',
      scheduledDate: new Date(FUTURE_DATE),
      scheduledTime: '10:00',
    } as any)
    vi.mocked(prisma.patientOTP.update).mockResolvedValue({} as any)

    const res = await publicBookPOST(
      makeReq('/api/public/test/book', 'POST', bookingBody({ chiefComplaint: 'Tooth pain' })),
      makeParams('test')
    )
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body.success).toBe(true)
    expect(body.appointment.appointmentNo).toBe('APT00100')
    expect(body.appointment.doctor).toBe('Dr. Dr Smith')
    // The code is consumed so it cannot book twice.
    expect(prisma.patientOTP.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { verified: true } })
    )
  })
})
