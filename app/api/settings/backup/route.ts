import { NextRequest, NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import prisma from '@/lib/prisma'
import { format } from 'date-fns'
import { isSecretSettingKey } from '@/lib/settings/secrets'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

// GET /api/settings/backup - Export database data
export async function GET(req: NextRequest) {
  const { error, hospitalId, user } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const searchParams = req.nextUrl.searchParams
    const type = searchParams.get('type') || 'full'

    let data: any = {}

    if (type === 'full' || type === 'patients') {
      data.patients = await prisma.patient.findMany({
        where: { hospitalId },
        include: {
          medicalHistory: true,
        },
      })
    }

    if (type === 'full' || type === 'appointments') {
      data.appointments = await prisma.appointment.findMany({
        where: { hospitalId },
      })
    }

    if (type === 'full' || type === 'treatments') {
      data.treatments = await prisma.treatment.findMany({
        where: { hospitalId },
      })
      data.treatmentPlans = await prisma.treatmentPlan.findMany({
        where: { hospitalId },
        include: {
          items: true,
        },
      })
    }

    if (type === 'full' || type === 'billing') {
      data.invoices = await prisma.invoice.findMany({
        where: { hospitalId },
        include: {
          items: true,
        },
      })
      data.payments = await prisma.payment.findMany({
        where: { hospitalId },
      })
    }

    if (type === 'full' || type === 'inventory') {
      data.inventoryItems = await prisma.inventoryItem.findMany({
        where: { hospitalId },
      })
      data.stockTransactions = await prisma.stockTransaction.findMany({
        where: { hospitalId },
      })
    }

    if (type === 'full' || type === 'settings') {
      data.settings = await prisma.setting.findMany({
        where: { hospitalId },
      })
      data.clinicInfo = await prisma.hospital.findUnique({
        where: { id: hospitalId },
        select: {
          name: true,
          tagline: true,
          logo: true,
          phone: true,
          alternatePhone: true,
          email: true,
          website: true,
          address: true,
          city: true,
          state: true,
          pincode: true,
          registrationNo: true,
          gstNumber: true,
          panNumber: true,
          workingHours: true,
          bankName: true,
          bankAccountNo: true,
          bankIfsc: true,
          upiId: true,
        },
      })
      data.holidays = await prisma.holiday.findMany({
        where: { hospitalId },
      })
    }

    if (type === 'full') {
      const [
        staff,
        prescriptions,
        procedures,
        medications,
        labVendors,
        labOrders,
        documents,
        templates,
        preferences,
        paymentPlans,
        membershipPlans,
        patientMemberships,
        referrals,
        loyalty,
        instruments,
        sterilizationLogs,
        waitlist,
        formSubmissions,
      ] = await Promise.all([
        prisma.staff.findMany({
          where: { hospitalId },
          select: {
            id: true,
            employeeId: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            qualification: true,
            specialization: true,
            licenseNumber: true,
            joiningDate: true,
            isActive: true,
            createdAt: true,
            updatedAt: true,
            user: { select: { role: true } },
          },
        }),
        prisma.prescription.findMany({ where: { hospitalId }, include: { medications: true } }),
        prisma.procedure.findMany({ where: { hospitalId } }),
        prisma.medication.findMany({ where: { hospitalId } }),
        prisma.labVendor.findMany({ where: { hospitalId } }),
        prisma.labOrder.findMany({ where: { hospitalId } }),
        prisma.document.findMany({
          where: { hospitalId },
          select: {
            id: true,
            patientId: true,
            treatmentId: true,
            fileName: true,
            originalName: true,
            fileType: true,
            fileSize: true,
            documentType: true,
            description: true,
            isArchived: true,
            createdAt: true,
          },
        }),
        prisma.communicationTemplate.findMany({ where: { hospitalId } }),
        prisma.patientCommunicationPreference.findMany({
          where: { patientId: { in: (data.patients || []).map((p: any) => p.id) } },
        }),
        prisma.paymentPlan.findMany({ where: { hospitalId }, include: { schedules: true } }),
        prisma.membershipPlan.findMany({ where: { hospitalId } }),
        prisma.patientMembership.findMany({ where: { hospitalId } }),
        prisma.referral.findMany({ where: { hospitalId } }),
        prisma.loyaltyTransaction.findMany({ where: { hospitalId } }),
        prisma.instrument.findMany({ where: { hospitalId } }),
        prisma.sterilizationLog.findMany({ where: { hospitalId } }),
        prisma.waitlist.findMany({ where: { hospitalId } }),
        prisma.formSubmission.findMany({ where: { hospitalId } }),
      ])
      Object.assign(data, {
        staff,
        prescriptions,
        procedures,
        medications,
        labVendors,
        labOrders,
        documents,
        communicationTemplates: templates,
        patientCommunicationPreferences: preferences,
        paymentPlans,
        membershipPlans,
        patientMemberships,
        referrals,
        loyaltyTransactions: loyalty,
        instruments,
        sterilizationLogs,
        waitlist,
        formSubmissions,
      })
    }

    if (Array.isArray(data.settings)) {
      data.settings = data.settings.map((setting: any) =>
        isSecretSettingKey(setting.key) ||
        /secret|token|password|api[_-]?key|auth[_-]?key|credential/i.test(setting.key)
          ? { ...setting, value: '[REDACTED]' }
          : setting
      )
    }

    const counts = Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        key,
        Array.isArray(value) ? value.length : value ? 1 : 0,
      ])
    )
    const backup = {
      version: '2.0',
      exportDate: new Date().toISOString(),
      exportedBy: user?.email,
      type,
      counts,
      notes: [
        'Document entries are metadata only; uploaded files/X-rays are not embedded in this JSON.',
        'Secret-like settings and sensitive staff identity/bank fields are redacted or omitted.',
      ],
      data,
    }

    // Return as JSON download
    const filename = `aurasmileos-backup-${format(new Date(), 'yyyy-MM-dd-HHmmss')}.json`

    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Backup export error:')
    return NextResponse.json(
      { error: await translateError('Failed to export backup') },
      { status: 500 }
    )
  }
}

// POST /api/settings/backup - Get backup statistics
export async function POST(req: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    // Get counts of all major entities
    const stats = {
      patients: await prisma.patient.count({ where: { hospitalId } }),
      appointments: await prisma.appointment.count({ where: { hospitalId } }),
      treatments: await prisma.treatment.count({ where: { hospitalId } }),
      invoices: await prisma.invoice.count({ where: { hospitalId } }),
      payments: await prisma.payment.count({ where: { hospitalId } }),
      inventoryItems: await prisma.inventoryItem.count({ where: { hospitalId } }),
      staff: await prisma.staff.count({ where: { hospitalId } }),
      labOrders: await prisma.labOrder.count({ where: { hospitalId } }),
    }

    return NextResponse.json({
      success: true,
      data: stats,
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Backup stats error:')
    return NextResponse.json(
      { error: await translateError('Failed to get backup statistics') },
      { status: 500 }
    )
  }
}
