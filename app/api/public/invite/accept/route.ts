import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { StaffInviteStatus, Role } from '@/lib/generated/prisma/enums'
import { checkStaffLimit } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { syncCredentialAccount } from '@/lib/auth-credentials'
import {
  PasswordPolicyError,
  assertPasswordAllowed,
  getPasswordPolicy,
} from '@/lib/password-policy.server'
import { translateError } from '@/lib/i18n/api-messages'

const acceptInviteSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  // Checked against the clinic's password rules once the invite is found.
  password: z.string().min(1, 'Password is required'),
  phone: z.string().min(10, 'Phone number must be at least 10 digits'),
})

// Accept an invite and create user account
export async function POST(request: Request) {
  try {
    // Tokens are guesses at a secret: throttle them per IP.
    const rate = await checkRateLimit(
      `invite-accept-ip:${getClientIp(request as unknown as NextRequest)}`,
      10,
      10 * 60 * 1000
    )
    if (!rate.allowed) {
      return NextResponse.json(
        { error: await translateError('Too many attempts. Please try again later.') },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(rate.retryAfterMs / 1000)) } }
      )
    }

    const body = await request.json()
    const validated = acceptInviteSchema.safeParse(body)

    if (!validated.success) {
      return NextResponse.json(
        { error: await translateError('Validation failed'), details: validated.error.flatten() },
        { status: 400 }
      )
    }

    const { token, password, phone } = validated.data

    // Find the invite
    const invite = await prisma.staffInvite.findUnique({
      where: { token },
      include: {
        hospital: {
          select: { id: true, name: true, isActive: true },
        },
      },
    })

    if (!invite) {
      return NextResponse.json(
        { error: await translateError('Invalid invite token') },
        { status: 400 }
      )
    }

    if (invite.status !== StaffInviteStatus.PENDING) {
      return NextResponse.json(
        { error: await translateError('This invite has already been used or cancelled') },
        { status: 400 }
      )
    }

    if (new Date() > invite.expiresAt) {
      await prisma.staffInvite.update({
        where: { id: invite.id },
        data: { status: StaffInviteStatus.EXPIRED },
      })
      return NextResponse.json(
        { error: await translateError('This invite has expired. Please ask for a new invite.') },
        { status: 400 }
      )
    }

    if (!invite.hospital.isActive) {
      return NextResponse.json(
        { error: await translateError('This hospital account is no longer active') },
        { status: 400 }
      )
    }

    // Re-check clinic staff limit at acceptance time so concurrent pending invites cannot exceed plan limits.
    const staffLimit = await checkStaffLimit(invite.hospitalId)
    if (!staffLimit.allowed) {
      return NextResponse.json(
        {
          error: await translateError(
            'Your clinic has reached its staff limit. Please ask the administrator to upgrade or free a seat.'
          ),
        },
        { status: 403 }
      )
    }

    const normalizedEmail = invite.email.trim().toLowerCase()

    // Check if email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    })

    if (existingUser) {
      return NextResponse.json(
        { error: await translateError('An account with this email already exists') },
        { status: 409 }
      )
    }

    // The clinic's password rules (Settings → Security).
    try {
      await assertPasswordAllowed(invite.hospitalId, password)
    } catch (err) {
      if (err instanceof PasswordPolicyError) {
        return NextResponse.json(
          { error: await translateError(err.message), code: err.code },
          { status: 400 }
        )
      }
      throw err
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create user, staff, and atomically claim the invite in a transaction
    await prisma.$transaction(async (tx) => {
      // Atomically claim the invite so concurrent requests cannot redeem it twice.
      const claimed = await tx.staffInvite.updateMany({
        where: { id: invite.id, status: StaffInviteStatus.PENDING },
        data: { status: StaffInviteStatus.ACCEPTED, acceptedAt: new Date() },
      })
      if (claimed.count !== 1) {
        throw new Error('INVITE_ALREADY_USED')
      }

      // Generate collision-safe employee ID from existing records (handles deletions & races)
      const existingStaff = await tx.staff.findMany({
        where: { hospitalId: invite.hospitalId },
        select: { employeeId: true },
      })
      let maxEmpNum = 0
      for (const s of existingStaff) {
        const match = /^EMP(\d+)$/.exec(s.employeeId)
        if (match) maxEmpNum = Math.max(maxEmpNum, parseInt(match[1], 10))
      }
      const employeeId = `EMP${String(maxEmpNum + 1).padStart(3, '0')}`

      // Create the user
      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          name: invite.name ?? normalizedEmail.split('@')[0],
          password: hashedPassword,
          phone,
          role: invite.role as Role,
          isActive: true,
          isHospitalAdmin: false,
          hospitalId: invite.hospitalId,
          staff: {
            create: {
              employeeId,
              firstName: (invite.name ?? normalizedEmail.split('@')[0]).split(' ')[0],
              lastName: (invite.name ?? '').split(' ').slice(1).join(' ') || '',
              email: normalizedEmail,
              phone,
              hospitalId: invite.hospitalId,
            },
          },
        },
      })
      await syncCredentialAccount(tx, user.id, hashedPassword)

      return user
    })

    return NextResponse.json({
      success: true,
      message: 'Account created successfully. You can now log in.',
      hospitalName: invite.hospital.name,
    })
  } catch (error: any) {
    if (error?.message === 'INVITE_ALREADY_USED') {
      return NextResponse.json(
        { error: await translateError('This invite has already been used or cancelled') },
        { status: 400 }
      )
    }
    logger.error({ err: error }, 'Accept invite error:')
    return NextResponse.json(
      { error: await translateError('An error occurred. Please try again.') },
      { status: 500 }
    )
  }
}

// GET endpoint to validate token and get invite details
export async function GET(request: Request) {
  try {
    const rate = await checkRateLimit(
      `invite-validate-ip:${getClientIp(request as unknown as NextRequest)}`,
      30,
      10 * 60 * 1000
    )
    if (!rate.allowed) {
      return NextResponse.json(
        { error: await translateError('Too many attempts. Please try again later.') },
        { status: 429 }
      )
    }

    const { searchParams } = new URL(request.url)
    const token = searchParams.get('token')

    if (!token) {
      return NextResponse.json(
        { error: await translateError('Token is required') },
        { status: 400 }
      )
    }

    const invite = await prisma.staffInvite.findUnique({
      where: { token },
      include: {
        hospital: {
          select: { name: true, isActive: true },
        },
      },
    })

    if (!invite) {
      return NextResponse.json(
        { valid: false, error: await translateError('Invalid invite token') },
        { status: 400 }
      )
    }

    if (invite.status !== StaffInviteStatus.PENDING) {
      return NextResponse.json(
        {
          valid: false,
          error: await translateError('This invite has already been used or cancelled'),
        },
        { status: 400 }
      )
    }

    if (new Date() > invite.expiresAt) {
      return NextResponse.json(
        { valid: false, error: await translateError('This invite has expired') },
        { status: 400 }
      )
    }

    if (!invite.hospital.isActive) {
      return NextResponse.json(
        { valid: false, error: await translateError('This hospital account is no longer active') },
        { status: 400 }
      )
    }

    return NextResponse.json({
      valid: true,
      invite: {
        email: invite.email,
        name: invite.name,
        role: invite.role,
        hospitalName: invite.hospital.name,
        expiresAt: invite.expiresAt,
      },
      passwordPolicy: await getPasswordPolicy(invite.hospitalId),
    })
  } catch (error) {
    logger.error({ err: error }, 'Validate invite error:')
    return NextResponse.json(
      { error: await translateError('An error occurred. Please try again.') },
      { status: 500 }
    )
  }
}
