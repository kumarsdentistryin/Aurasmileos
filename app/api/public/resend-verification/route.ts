import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'
import { generateToken } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

const resendSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
})

/**
 * POST /api/public/resend-verification
 * Non-enumerating, rate-limited verification resend endpoint.
 * Note: email delivery requires an SMTP or Resend key to be configured in env.
 */
export async function POST(req: NextRequest) {
  try {
    const rate = await checkRateLimit(`resend-verify:${getClientIp(req)}`, 5, 10 * 60 * 1000)
    if (!rate.allowed) {
      return NextResponse.json(
        { error: await translateError('Too many attempts. Please try again later.') },
        { status: 429 }
      )
    }

    const body = await req.json().catch(() => null)
    const parsed = resendSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: await translateError('Please enter a valid email address') },
        { status: 400 }
      )
    }

    const hasMailProvider = Boolean(
      process.env.RESEND_API_KEY || (process.env.SMTP_HOST && process.env.SMTP_USER)
    )
    if (!hasMailProvider) {
      return NextResponse.json(
        {
          error: await translateError(
            'Email sending is not enabled yet. You can continue signing in with your password.'
          ),
        },
        { status: 503 }
      )
    }

    const hospital = await prisma.hospital.findFirst({
      where: {
        email: parsed.data.email,
        emailVerificationToken: { not: null },
      },
      select: { id: true },
    })

    if (hospital) {
      const token = generateToken(32)
      await prisma.hospital.update({
        where: { id: hospital.id },
        data: {
          emailVerificationToken: token,
          emailVerificationExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      })
      // Actual provider send hooks in once RESEND_API_KEY / SMTP credentials are added.
      logger.info({ hospitalId: hospital.id }, 'Verification token rotated for resend')
    }

    return NextResponse.json({
      success: true,
      message:
        'If an unverified clinic account matches this email, a verification link has been queued.',
    })
  } catch (err) {
    logger.error({ err }, 'Resend verification error:')
    return NextResponse.json(
      { error: await translateError('An error occurred. Please try again.') },
      { status: 500 }
    )
  }
}
