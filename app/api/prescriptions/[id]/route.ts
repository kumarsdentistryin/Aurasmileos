import { NextRequest, NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { prisma } from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { clinicIdWhere } from '@/lib/tenant-queries'

// GET — single prescription with medications
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId } = await requireAuthAndRole()
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params
    const prescription = await prisma.prescription.findFirst({
      where: clinicIdWhere(id, hospitalId),
      include: {
        patient: {
          select: {
            id: true,
            patientId: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            dateOfBirth: true,
            age: true,
            gender: true,
            address: true,
            city: true,
            medicalHistory: {
              select: { drugAllergies: true, foodAllergies: true, materialAllergies: true },
            },
          },
        },
        doctor: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            qualification: true,
            specialization: true,
            licenseNumber: true,
          },
        },
        medications: {
          include: { medication: { select: { id: true, name: true, genericName: true } } },
        },
      },
    })

    if (!prescription) {
      return NextResponse.json(
        { error: await translateError('Prescription not found') },
        { status: 404 }
      )
    }

    // Also fetch hospital info for the print view
    const hospital = await prisma.hospital.findUnique({
      where: { id: hospitalId },
      select: {
        name: true,
        tagline: true,
        phone: true,
        email: true,
        address: true,
        city: true,
        state: true,
        pincode: true,
        logo: true,
        registrationNo: true,
      },
    })

    return NextResponse.json({ success: true, data: prescription, hospital })
  } catch (err: any) {
    logger.error({ err }, 'Error fetching prescription:')
    return NextResponse.json(
      { error: await translateError(err.message || 'Failed to fetch prescription') },
      { status: 500 }
    )
  }
}

// DELETE — issued prescriptions are immutable (medical record compliance)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN', 'DOCTOR'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params
    const existing = await prisma.prescription.findFirst({ where: clinicIdWhere(id, hospitalId) })
    if (!existing) {
      return NextResponse.json(
        { error: await translateError('Prescription not found') },
        { status: 404 }
      )
    }

    return NextResponse.json(
      {
        error: await translateError(
          'Issued prescriptions are immutable and cannot be deleted; issue a superseding prescription instead'
        ),
        code: 'PRESCRIPTION_IMMUTABLE',
      },
      { status: 405 }
    )
  } catch (err: any) {
    logger.error({ err }, 'Error checking prescription immutability:')
    return NextResponse.json(
      { error: await translateError(err.message || 'Failed to delete prescription') },
      { status: 500 }
    )
  }
}
