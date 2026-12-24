import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { ceilToUTCDay } from '@/lib/date-column'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

export type RecallCategory = 'OVERDUE_FOLLOWUP' | 'INCOMPLETE_PLAN' | 'SIX_MONTH_RECALL'

export interface RecallItem {
  id: string
  patientId: string
  patientCode: string
  name: string
  firstName: string
  phone: string
  category: RecallCategory
  reason: string
  referenceDate: string | null
  suggestedMessage: string
}

/**
 * GET /api/crm/recall
 * Returns clinic-owned recall candidates so staff can send 1-click WhatsApp (wa.me)
 * follow-ups or export their patient recall list directly.
 */
export async function GET(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN', 'DOCTOR', 'RECEPTIONIST'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { searchParams } = new URL(request.url)
    const months = Math.min(24, Math.max(1, parseInt(searchParams.get('months') || '6', 10) || 6))

    const now = new Date()
    const cutoffDate = new Date(now)
    cutoffDate.setMonth(now.getMonth() - months)

    const sixtyDaysAgo = new Date(now)
    sixtyDaysAgo.setDate(now.getDate() - 60)

    const [hospital, activePatients, recentCompletedVisits, incompletePlans, overdueTreatments] =
      await Promise.all([
        prisma.hospital.findUnique({
          where: { id: hospitalId },
          select: { name: true },
        }),
        prisma.patient.findMany({
          where: { hospitalId, isActive: true },
          select: {
            id: true,
            patientId: true,
            firstName: true,
            lastName: true,
            phone: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 1000,
        }),
        prisma.appointment.findMany({
          where: {
            hospitalId,
            scheduledDate: { gte: ceilToUTCDay(cutoffDate) },
            status: { in: ['COMPLETED', 'SCHEDULED', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS'] },
          },
          select: { patientId: true },
          distinct: ['patientId'],
        }),
        prisma.treatmentPlan.findMany({
          where: {
            hospitalId,
            status: { in: ['DRAFT', 'PROPOSED', 'IN_PROGRESS'] },
            createdAt: { lt: sixtyDaysAgo },
          },
          include: {
            patient: {
              select: { id: true, patientId: true, firstName: true, lastName: true, phone: true },
            },
          },
          take: 100,
        }),
        prisma.treatment.findMany({
          where: {
            hospitalId,
            followUpRequired: true,
            followUpDate: { lt: now },
            status: 'COMPLETED',
          },
          include: {
            patient: {
              select: { id: true, patientId: true, firstName: true, lastName: true, phone: true },
            },
            procedure: { select: { name: true } },
          },
          take: 100,
        }),
      ])

    const clinicName = hospital?.name || 'our dental clinic'
    const seenPatients = new Set<string>()
    const items: RecallItem[] = []

    // 1. Overdue treatment follow-ups (highest clinical priority)
    for (const tr of overdueTreatments) {
      if (!tr.patient || seenPatients.has(tr.patient.id)) continue
      seenPatients.add(tr.patient.id)
      const proc = tr.procedure?.name || 'your recent dental procedure'
      items.push({
        id: `followup-${tr.id}`,
        patientId: tr.patient.id,
        patientCode: tr.patient.patientId,
        name: `${tr.patient.firstName} ${tr.patient.lastName}`.trim(),
        firstName: tr.patient.firstName,
        phone: tr.patient.phone,
        category: 'OVERDUE_FOLLOWUP',
        reason: `Follow-up due for ${proc}`,
        referenceDate: tr.followUpDate ? tr.followUpDate.toISOString() : null,
        suggestedMessage: `Hello ${tr.patient.firstName}, greetings from ${clinicName}. Your follow-up checkup for ${proc} is due. Would you like us to reserve a quick slot this week?`,
      })
    }

    // 2. Incomplete treatment plans (60+ days old)
    for (const plan of incompletePlans) {
      if (!plan.patient || seenPatients.has(plan.patient.id)) continue
      seenPatients.add(plan.patient.id)
      items.push({
        id: `plan-${plan.id}`,
        patientId: plan.patient.id,
        patientCode: plan.patient.patientId,
        name: `${plan.patient.firstName} ${plan.patient.lastName}`.trim(),
        firstName: plan.patient.firstName,
        phone: plan.patient.phone,
        category: 'INCOMPLETE_PLAN',
        reason: `Pending treatment plan: ${plan.title}`,
        referenceDate: plan.createdAt.toISOString(),
        suggestedMessage: `Hello ${plan.patient.firstName}, this is ${clinicName}. Checking in regarding your pending "${plan.title}" treatment plan. Reply here if you'd like to schedule your next visit.`,
      })
    }

    // 3. No visit in N+ months (6-month scaling & checkup recall)
    const recentPatientIds = new Set(recentCompletedVisits.map((a) => a.patientId))
    for (const p of activePatients) {
      if (seenPatients.has(p.id) || recentPatientIds.has(p.id)) continue
      if (p.createdAt > cutoffDate) continue
      seenPatients.add(p.id)
      items.push({
        id: `recall-${p.id}`,
        patientId: p.id,
        patientCode: p.patientId,
        name: `${p.firstName} ${p.lastName}`.trim(),
        firstName: p.firstName,
        phone: p.phone,
        category: 'SIX_MONTH_RECALL',
        reason: `No visit in ${months}+ months (Scaling & Checkup due)`,
        referenceDate: null,
        suggestedMessage: `Hello ${p.firstName}, warm greetings from ${clinicName}! It has been ${months} months since your last dental visit. Regular scaling and checkups keep your smile healthy — reply to book a convenient slot.`,
      })
    }

    const summary = {
      overdueFollowUps: items.filter((i) => i.category === 'OVERDUE_FOLLOWUP').length,
      incompletePlans: items.filter((i) => i.category === 'INCOMPLETE_PLAN').length,
      sixMonthRecalls: items.filter((i) => i.category === 'SIX_MONTH_RECALL').length,
      total: items.length,
    }

    return NextResponse.json({
      clinicName,
      months,
      summary,
      items,
    })
  } catch (err) {
    logger.error({ err }, 'Error building recall queue:')
    return NextResponse.json(
      { error: await translateError('Failed to load recall queue') },
      { status: 500 }
    )
  }
}
