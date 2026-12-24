import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

// GET - List doctors only (for appointments)
export async function GET(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole()
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    // Include practicing doctors (incl. loginless visiting specialists) and active owner-admins.
    const doctors = await prisma.staff.findMany({
      where: {
        hospitalId,
        isActive: true,
        OR: [
          { isPracticingDoctor: true, userId: null },
          { isPracticingDoctor: true, user: { isActive: true } },
          { user: { role: { in: ['DOCTOR', 'ADMIN'] }, isActive: true } },
        ],
      },
      select: {
        id: true,
        employeeId: true,
        firstName: true,
        lastName: true,
        specialization: true,
        engagementType: true,
        consultationFee: true,
        phone: true,
        email: true,
      },
      orderBy: { firstName: 'asc' },
    })

    return NextResponse.json({ doctors })
  } catch (error) {
    logger.error({ err: error }, 'Error fetching doctors:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch doctors') },
      { status: 500 }
    )
  }
}
