// @ts-nocheck
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'
import {
  COMMUNICATION_ROLES,
  CRM_ROLES,
  CRM_SEGMENT_ROLES,
  LAB_ROLES,
  TREATMENT_ROLES,
  VIDEO_ROLES,
  WAITLIST_ROLES,
} from '@/lib/roles'

vi.mock('@/lib/prisma', () => import('../__mocks__/prisma'))

vi.mock('@/lib/api-helpers', () => ({
  requireAuthAndRole: vi.fn(),
}))

vi.mock('@/lib/services/sms.service', () => ({
  smsService: { getSMSHistory: vi.fn().mockResolvedValue([]) },
}))

vi.mock('@/lib/services/template.service', () => ({
  templateService: { getTemplates: vi.fn().mockResolvedValue([]) },
}))

import { GET as labOrdersGET } from '@/app/api/lab-orders/route'
import { GET as labVendorsGET } from '@/app/api/lab-vendors/route'
import { GET as crmSegmentsGET } from '@/app/api/crm/segments/route'
import { GET as crmDashboardGET } from '@/app/api/crm/dashboard/route'
import { GET as loyaltyGET } from '@/app/api/loyalty/route'
import { GET as referralsGET } from '@/app/api/referrals/route'
import { GET as membershipPlansGET } from '@/app/api/memberships/plans/route'
import { GET as membershipsGET } from '@/app/api/memberships/enroll/route'
import { GET as treatmentPlansGET } from '@/app/api/treatment-plans/route'
import { GET as videoConsultationsGET } from '@/app/api/video/consultations/route'
import { GET as smsGET } from '@/app/api/communications/sms/route'
import { GET as templatesGET } from '@/app/api/communications/templates/route'
import { GET as surveysGET } from '@/app/api/communications/surveys/route'
import { GET as waitlistGET, DELETE as waitlistDELETE } from '@/app/api/appointments/waitlist/route'
import { GET as staffGET, POST as staffPOST } from '@/app/api/staff/route'
import { POST as waitlistPOST } from '@/app/api/appointments/waitlist/route'
import { POST as loyaltyPOST } from '@/app/api/loyalty/route'
import { POST as treatmentPlansPOST } from '@/app/api/treatment-plans/route'
import { GET as billingReportsGET } from '@/app/api/billing/reports/route'
import { GET as settingsProceduresGET } from '@/app/api/settings/procedures/route'
import { GET as settingsHolidaysGET } from '@/app/api/settings/holidays/route'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { prisma } from '@/lib/prisma'

function mockAuth() {
  vi.mocked(requireAuthAndRole).mockResolvedValue({
    error: null,
    user: { id: 'u1', name: 'Admin', role: 'ADMIN', staffId: 's1' },
    session: { user: { id: 'u1', name: 'Admin', role: 'ADMIN', staffId: 's1' } },
    hospitalId: 'h1',
  } as any)
}

function mockForbidden() {
  vi.mocked(requireAuthAndRole).mockResolvedValue({
    error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    user: null,
    hospitalId: null,
    session: null,
  } as any)
}

function makeReq(path: string, method = 'GET'): NextRequest {
  return new NextRequest(`http://localhost${path}`, { method })
}

describe('remaining API role gates', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAuth()
    vi.mocked(prisma.labOrder.count).mockResolvedValue(0)
    vi.mocked(prisma.labOrder.findMany).mockResolvedValue([])
    vi.mocked(prisma.labVendor.count).mockResolvedValue(0)
    vi.mocked(prisma.labVendor.findMany).mockResolvedValue([])
    vi.mocked(prisma.patient.findMany).mockResolvedValue([])
    vi.mocked(prisma.patient.count).mockResolvedValue(0)
    vi.mocked(prisma.loyaltyTransaction.findMany).mockResolvedValue([])
    vi.mocked(prisma.loyaltyTransaction.count).mockResolvedValue(0)
    vi.mocked(prisma.loyaltyTransaction.aggregate).mockResolvedValue({ _sum: { points: 0 } })
    vi.mocked(prisma.referral.findMany).mockResolvedValue([])
    vi.mocked(prisma.referral.count).mockResolvedValue(0)
    vi.mocked(prisma.membershipPlan.findMany).mockResolvedValue([])
    vi.mocked(prisma.patientMembership.findMany).mockResolvedValue([])
    vi.mocked(prisma.patientMembership.count).mockResolvedValue(0)
    vi.mocked(prisma.treatmentPlan.count).mockResolvedValue(0)
    vi.mocked(prisma.treatmentPlan.findMany).mockResolvedValue([])
    vi.mocked(prisma.videoConsultation.count).mockResolvedValue(0)
    vi.mocked(prisma.videoConsultation.findMany).mockResolvedValue([])
    vi.mocked(prisma.survey.findMany).mockResolvedValue([])
    vi.mocked(prisma.waitlist.count).mockResolvedValue(0)
    vi.mocked(prisma.waitlist.findMany).mockResolvedValue([])
    vi.mocked(prisma.waitlist.findFirst).mockResolvedValue({ id: 'w1' })
    vi.mocked(prisma.waitlist.update).mockResolvedValue({ id: 'w1', status: 'CANCELLED' })
    vi.mocked(prisma.staff.count).mockResolvedValue(0)
    vi.mocked(prisma.staff.findMany).mockResolvedValue([])
    vi.mocked(prisma.procedure.findMany).mockResolvedValue([])
    vi.mocked(prisma.holiday.findMany).mockResolvedValue([])
  })

  it('locks lab reads to lab-page roles', async () => {
    await labOrdersGET(makeReq('/api/lab-orders'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...LAB_ROLES])

    await labVendorsGET(makeReq('/api/lab-vendors'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...LAB_ROLES])
  })

  it('locks CRM reads to CRM page roles', async () => {
    await crmDashboardGET(makeReq('/api/crm/dashboard'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...CRM_ROLES])

    await loyaltyGET(makeReq('/api/loyalty'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...CRM_ROLES])

    await referralsGET(makeReq('/api/referrals'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...CRM_ROLES])

    await membershipPlansGET(makeReq('/api/memberships/plans'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...CRM_ROLES])

    await membershipsGET(makeReq('/api/memberships/enroll'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...CRM_ROLES])
  })

  it('locks patient segments to admin', async () => {
    await crmSegmentsGET(makeReq('/api/crm/segments'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...CRM_SEGMENT_ROLES])
  })

  it('locks treatment plans, video consults, communications, and waitlist', async () => {
    await treatmentPlansGET(makeReq('/api/treatment-plans'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...TREATMENT_ROLES])

    await videoConsultationsGET(new Request('http://localhost/api/video/consultations'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...VIDEO_ROLES])

    await smsGET(makeReq('/api/communications/sms'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...COMMUNICATION_ROLES])

    await templatesGET(makeReq('/api/communications/templates'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...COMMUNICATION_ROLES])

    await surveysGET(makeReq('/api/communications/surveys'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...COMMUNICATION_ROLES])

    await waitlistGET(makeReq('/api/appointments/waitlist'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...WAITLIST_ROLES])

    await waitlistDELETE(makeReq('/api/appointments/waitlist?id=w1', 'DELETE'))
    expect(requireAuthAndRole).toHaveBeenCalledWith([...WAITLIST_ROLES])
  })

  it('locks admin settings catalogs and keeps staff lists available to the desk', async () => {
    await settingsProceduresGET(makeReq('/api/settings/procedures'))
    expect(requireAuthAndRole).toHaveBeenCalledWith(['ADMIN'])

    await settingsHolidaysGET(makeReq('/api/settings/holidays'))
    expect(requireAuthAndRole).toHaveBeenCalledWith(['ADMIN'])

    await staffGET(makeReq('/api/staff?role=DOCTOR'))
    expect(requireAuthAndRole).toHaveBeenCalledWith()
  })

  it('locks remaining writes and billing reports at the gate', async () => {
    await staffPOST(makeReq('/api/staff', 'POST'))
    expect(requireAuthAndRole).toHaveBeenCalledWith(['ADMIN'])

    await waitlistPOST(makeReq('/api/appointments/waitlist', 'POST'))
    expect(requireAuthAndRole).toHaveBeenCalledWith(['ADMIN', 'RECEPTIONIST', 'DOCTOR'])

    await loyaltyPOST(makeReq('/api/loyalty', 'POST'))
    expect(requireAuthAndRole).toHaveBeenCalledWith(['ADMIN', 'RECEPTIONIST', 'ACCOUNTANT'])

    await treatmentPlansPOST(makeReq('/api/treatment-plans', 'POST'))
    expect(requireAuthAndRole).toHaveBeenCalledWith(['ADMIN', 'DOCTOR'])

    await billingReportsGET(makeReq('/api/billing/reports'))
    expect(requireAuthAndRole).toHaveBeenCalledWith(['ADMIN', 'ACCOUNTANT', 'RECEPTIONIST'])
  })

  it('returns 403 when the role gate rejects the caller', async () => {
    mockForbidden()
    const res = await labOrdersGET(makeReq('/api/lab-orders'))
    expect(res.status).toBe(403)
  })
})
