// Server-side prescription gate: row validation and allergy conflicts.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'

vi.mock('@/lib/prisma', () => import('../__mocks__/prisma'))
vi.mock('@/lib/api-helpers', () => ({ requireAuthAndRole: vi.fn() }))

import { POST as prescriptionPOST } from '@/app/api/prescriptions/route'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'

function makeReq(body: unknown) {
  return new NextRequest('http://localhost/api/prescriptions', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  })
}

const validMedication = {
  medicationName: 'Amoxicillin',
  dosage: '500 mg',
  frequency: '1-0-1',
  duration: '5 days',
  route: 'Oral',
}

function body(overrides: Record<string, unknown> = {}) {
  return {
    patientId: 'p1',
    diagnosis: 'Dental abscess',
    medications: [validMedication],
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(requireAuthAndRole).mockResolvedValue({
    error: null,
    user: { id: 'u1', role: 'DOCTOR' },
    hospitalId: 'h1',
    session: { user: { id: 'u1', role: 'DOCTOR' } },
  } as any)
  vi.mocked(prisma.patient.findFirst).mockResolvedValue({
    id: 'p1',
    firstName: 'Asha',
    lastName: 'Rao',
    medicalHistory: null,
  } as any)
  vi.mocked(prisma.staff.findFirst).mockResolvedValue({ id: 's1' } as any)
  vi.mocked(prisma.prescription.findFirst).mockResolvedValue(null)
  vi.mocked(prisma.medication.findMany).mockResolvedValue([])
  vi.mocked(prisma.prescription.create).mockResolvedValue({
    id: 'rx1',
    prescriptionNo: 'RX20260001',
  } as any)
  vi.mocked(prisma.auditLog.create).mockResolvedValue({} as any)
})

describe('POST /api/prescriptions safety gate', () => {
  it('rejects an incomplete row instead of dropping it', async () => {
    const res = await prescriptionPOST(
      makeReq(body({ medications: [{ medicationName: 'Ibuprofen', dosage: '', frequency: '1-0-1', duration: '3 days' }] }))
    )
    const data = await res.json()

    expect(res.status).toBe(400)
    expect(data.code).toBe('INVALID_MEDICATIONS')
    expect(data.details.medications[0]).toMatchObject({ field: 'dosage', row: 0 })
    expect(prisma.prescription.create).not.toHaveBeenCalled()
  })

  it('rejects a dose that states no amount', async () => {
    const res = await prescriptionPOST(
      makeReq(body({ medications: [{ ...validMedication, dosage: 'as directed' }] }))
    )
    expect(res.status).toBe(400)
    expect(prisma.prescription.create).not.toHaveBeenCalled()
  })

  it('blocks a drug that matches a recorded allergy', async () => {
    vi.mocked(prisma.patient.findFirst).mockResolvedValue({
      id: 'p1',
      medicalHistory: { drugAllergies: 'Penicillin' },
    } as any)

    const res = await prescriptionPOST(makeReq(body()))
    const data = await res.json()

    expect(res.status).toBe(400)
    expect(data.code).toBe('ALLERGY_CONFLICT')
    expect(data.details.conflicts[0].allergen).toBe('penicillin')
    expect(prisma.prescription.create).not.toHaveBeenCalled()
  })

  it('allows an override with a reason and audits it', async () => {
    vi.mocked(prisma.patient.findFirst).mockResolvedValue({
      id: 'p1',
      medicalHistory: { drugAllergies: 'Penicillin' },
    } as any)

    const res = await prescriptionPOST(
      makeReq(body({ overrideReason: 'Mild rash only; benefits outweigh risk' }))
    )

    expect(res.status).toBe(201)
    expect(prisma.prescription.create).toHaveBeenCalled()
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'PRESCRIPTION_OVERRIDE',
          entityId: 'rx1',
        }),
      })
    )
  })

  it("rejects a medication id from another clinic", async () => {
    const res = await prescriptionPOST(
      makeReq(body({ medications: [{ ...validMedication, medicationId: 'med-other-clinic' }] }))
    )

    expect(res.status).toBe(400)
    expect(prisma.prescription.create).not.toHaveBeenCalled()
  })

  it('creates a valid prescription', async () => {
    const res = await prescriptionPOST(makeReq(body()))
    expect(res.status).toBe(201)
    expect(prisma.prescription.create).toHaveBeenCalled()
  })
})
