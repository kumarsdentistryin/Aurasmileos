import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import bcrypt from 'bcryptjs'
import { logger } from '@/lib/logger'
import { syncCredentialAccount } from '@/lib/auth-credentials'
import { PasswordPolicyError, assertPasswordAllowed } from '@/lib/password-policy.server'
import { redactStaff } from '@/lib/staff-privacy'
import { translateError } from '@/lib/i18n/api-messages'
import { forget, userFlagsKey } from '@/lib/ttl-cache'

// GET - Get single staff member details
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId, session } = await requireAuthAndRole()
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params

    const staff = await prisma.staff.findUnique({
      where: { id, hospitalId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        },
        shifts: {
          orderBy: { dayOfWeek: 'asc' },
        },
        _count: {
          select: {
            appointments: true,
            treatments: true,
            prescriptions: true,
          },
        },
      },
    })

    if (!staff) {
      return NextResponse.json({ error: await translateError('Staff not found') }, { status: 404 })
    }

    const canSeeAll = session?.user.role === 'ADMIN' || staff.userId === session?.user.id
    return NextResponse.json(canSeeAll ? staff : redactStaff(staff))
  } catch (error) {
    logger.error({ err: error }, 'Error fetching staff:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch staff details') },
      { status: 500 }
    )
  }
}

// PATCH - Update staff member
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId, session } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    // Only admin can update staff
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: await translateError('Forbidden') }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()

    const existingStaff = await prisma.staff.findUnique({
      where: { id, hospitalId },
      include: { user: true },
    })

    if (!existingStaff) {
      return NextResponse.json({ error: await translateError('Staff not found') }, { status: 404 })
    }

    const {
      firstName,
      lastName,
      phone,
      alternatePhone,
      dateOfBirth,
      gender,
      address,
      city,
      state,
      pincode,
      aadharNumber,
      panNumber,
      qualification,
      specialization,
      licenseNumber,
      registrationCouncil,
      engagementType,
      isPracticingDoctor,
      patientVisibility,
      consultationFee,
      defaultSharePercent,
      salary,
      bankAccountNo,
      bankIfsc,
      emergencyContact,
      emergencyPhone,
      isActive,
      role,
      newPassword,
    } = body

    if (newPassword) {
      // The clinic's password rules (Settings → Security).
      try {
        await assertPasswordAllowed(hospitalId, newPassword)
      } catch (err) {
        if (err instanceof PasswordPolicyError) {
          return NextResponse.json(
            { error: await translateError(err.message), code: err.code },
            { status: 400 }
          )
        }
        throw err
      }
    }

    // Prevent clinic owner from locking themselves out.
    if (
      existingStaff.userId === session.user.id &&
      (isActive === false || (role && role !== 'ADMIN'))
    ) {
      return NextResponse.json(
        { error: await translateError('You cannot deactivate or demote your own admin account') },
        { status: 400 }
      )
    }

    // Update in transaction
    const VALID_ENGAGEMENTS = new Set(['FULL_TIME', 'PART_TIME', 'VISITING', 'CONSULTANT'])
    const VALID_VISIBILITIES = new Set(['ALL', 'ASSIGNED_ONLY'])
    const linkedUserId = existingStaff.userId

    const result = await prisma.$transaction(async (tx) => {
      // Update linked login account only when this staff member has one
      // (loginless visiting specialists have userId = null).
      if (linkedUserId && (role || newPassword || isActive !== undefined || firstName || lastName)) {
        const userUpdateData: any = {}

        if (role) userUpdateData.role = role
        if (isActive !== undefined) userUpdateData.isActive = isActive
        if (newPassword) {
          userUpdateData.password = await bcrypt.hash(newPassword, 10)
          // A password an admin sets for someone else only gets them in once:
          // they're asked for their own at their next sign-in.
          userUpdateData.mustChangePassword = linkedUserId !== session.user.id
        }
        if (firstName || lastName) {
          userUpdateData.name = `${firstName || existingStaff.firstName} ${lastName || existingStaff.lastName}`.trim()
        }

        await tx.user.update({
          where: { id: linkedUserId },
          data: userUpdateData,
        })
        if (userUpdateData.password) {
          await syncCredentialAccount(tx, linkedUserId, userUpdateData.password)
        }
        // Deactivation, demotion/role change, and password reset all end web sessions.
        if (isActive === false || userUpdateData.password || (role && role !== existingStaff.user?.role)) {
          await tx.baSession.deleteMany({ where: { userId: linkedUserId } })
        }
      }

      // Update staff profile
      const updatedStaff = await tx.staff.update({
        where: { id },
        data: {
          ...(firstName && { firstName }),
          ...(lastName && { lastName }),
          ...(phone && { phone }),
          ...(alternatePhone !== undefined && { alternatePhone }),
          ...(dateOfBirth && { dateOfBirth: new Date(dateOfBirth) }),
          ...(gender && { gender }),
          ...(address !== undefined && { address }),
          ...(city !== undefined && { city }),
          ...(state !== undefined && { state }),
          ...(pincode !== undefined && { pincode }),
          ...(aadharNumber !== undefined && { aadharNumber }),
          ...(panNumber !== undefined && { panNumber }),
          ...(qualification !== undefined && { qualification }),
          ...(specialization !== undefined && { specialization }),
          ...(licenseNumber !== undefined && { licenseNumber }),
          ...(registrationCouncil !== undefined && { registrationCouncil }),
          ...(engagementType && VALID_ENGAGEMENTS.has(engagementType) && { engagementType }),
          ...(typeof isPracticingDoctor === 'boolean' && { isPracticingDoctor }),
          ...(patientVisibility && VALID_VISIBILITIES.has(patientVisibility) && { patientVisibility }),
          ...(consultationFee !== undefined && {
            consultationFee:
              consultationFee === null || consultationFee === ''
                ? null
                : Number.isFinite(Number(consultationFee)) && Number(consultationFee) >= 0
                  ? Number(consultationFee)
                  : undefined,
          }),
          ...(defaultSharePercent !== undefined && {
            defaultSharePercent:
              defaultSharePercent === null || defaultSharePercent === ''
                ? null
                : Number.isFinite(Number(defaultSharePercent)) &&
                    Number(defaultSharePercent) >= 0 &&
                    Number(defaultSharePercent) <= 100
                  ? Number(defaultSharePercent)
                  : undefined,
          }),
          ...(salary !== undefined && { salary: salary ? parseFloat(salary) : null }),
          ...(bankAccountNo !== undefined && { bankAccountNo }),
          ...(bankIfsc !== undefined && { bankIfsc }),
          ...(emergencyContact !== undefined && { emergencyContact }),
          ...(emergencyPhone !== undefined && { emergencyPhone }),
          ...(isActive !== undefined && { isActive }),
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              role: true,
              isActive: true,
            },
          },
        },
      })

      return updatedStaff
    })

    if (linkedUserId) {
      forget(userFlagsKey(linkedUserId))
    }
    return NextResponse.json(result)
  } catch (error) {
    logger.error({ err: error }, 'Error updating staff:')
    return NextResponse.json(
      { error: await translateError('Failed to update staff member') },
      { status: 500 }
    )
  }
}

// DELETE - Deactivate staff member (soft delete)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error, hospitalId, session } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    // Only admin can delete staff
    if (session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: await translateError('Forbidden') }, { status: 403 })
    }

    const { id } = await params

    const staff = await prisma.staff.findUnique({
      where: { id, hospitalId },
      include: { user: true },
    })

    if (!staff) {
      return NextResponse.json({ error: await translateError('Staff not found') }, { status: 404 })
    }

    // Soft delete - deactivate both user and staff
    if (staff.userId === session.user.id) {
      return NextResponse.json(
        { error: await translateError('You cannot deactivate or demote your own admin account') },
        { status: 400 }
      )
    }

    const linkedUserId = staff.userId
    if (linkedUserId) {
      await prisma.$transaction([
        prisma.user.update({
          where: { id: linkedUserId },
          data: { isActive: false },
        }),
        prisma.staff.update({
          where: { id },
          data: { isActive: false },
        }),
        prisma.baSession.deleteMany({ where: { userId: linkedUserId } }),
      ])
      forget(userFlagsKey(linkedUserId))
    } else {
      await prisma.staff.update({
        where: { id },
        data: { isActive: false },
      })
    }

    return NextResponse.json({ message: 'Staff member deactivated successfully' })
  } catch (error) {
    logger.error({ err: error }, 'Error deactivating staff:')
    return NextResponse.json(
      { error: await translateError('Failed to deactivate staff member') },
      { status: 500 }
    )
  }
}
