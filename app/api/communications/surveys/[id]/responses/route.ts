import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { z } from 'zod'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

// Survey responses can be submitted from a public survey link, so the body is
// untrusted: cap the payload and never accept a patientId we have not checked
// against the survey's own clinic.
const submitResponseSchema = z.object({
  patientId: z.string().max(64).optional(),
  answers: z.record(z.string(), z.any()),
  rating: z.number().int().min(1).max(5).optional(),
})

const MAX_ANSWERS_BYTES = 50_000
const RATE_LIMIT_WINDOW_MS = 60_000

// POST /api/communications/surveys/[id]/responses - Submit survey response
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params

    const limit = await checkRateLimit(
      `survey-response-ip:${getClientIp(req)}`,
      20,
      RATE_LIMIT_WINDOW_MS
    )
    if (!limit.allowed) {
      return NextResponse.json(
        { error: await translateError('Too many requests. Try again later.') },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(limit.retryAfterMs / 1000)) } }
      )
    }

    const body = await req.json()
    const data = submitResponseSchema.parse(body)

    if (JSON.stringify(data.answers).length > MAX_ANSWERS_BYTES) {
      return NextResponse.json(
        { error: await translateError('Survey answers are too large') },
        { status: 400 }
      )
    }

    // Check if survey exists and is active
    const survey = await prisma.survey.findUnique({
      where: { id },
    })

    if (!survey) {
      return NextResponse.json({ error: await translateError('Survey not found') }, { status: 404 })
    }

    if (!survey.isActive) {
      return NextResponse.json(
        { error: await translateError('Survey is not active') },
        { status: 400 }
      )
    }

    // Check if survey is still valid
    if (survey.validUntil && new Date() > survey.validUntil) {
      return NextResponse.json(
        { error: await translateError('Survey has expired') },
        { status: 400 }
      )
    }

    // A patient id in the body must belong to the survey's clinic. Otherwise
    // drop it: it may only be recorded as an anonymous response.
    let patientId: string | null = null
    if (data.patientId) {
      const patient = await prisma.patient.findFirst({
        where: { id: data.patientId, hospitalId: survey.hospitalId },
        select: { id: true },
      })
      if (!patient) {
        return NextResponse.json(
          { error: await translateError('Patient not found for this survey') },
          { status: 400 }
        )
      }
      patientId = patient.id
    }

    // Determine sentiment based on rating
    let sentiment: string | undefined
    if (data.rating) {
      if (data.rating >= 4) sentiment = 'positive'
      else if (data.rating === 3) sentiment = 'neutral'
      else sentiment = 'negative'
    }

    // Get IP and user agent for tracking
    const ipAddress =
      req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown'
    const userAgent = req.headers.get('user-agent') || 'unknown'

    // Create response
    const response = await prisma.surveyResponse.create({
      data: {
        surveyId: id,
        patientId,
        answers: JSON.stringify(data.answers),
        rating: data.rating,
        sentiment,
        isComplete: true,
        ipAddress,
        userAgent,
      },
    })

    return NextResponse.json({
      success: true,
      data: response,
      message: 'Thank you for your feedback!',
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Submit survey response error:')
    return NextResponse.json(
      { error: await translateError(error.message || 'Failed to submit response') },
      { status: 500 }
    )
  }
}

// GET /api/communications/surveys/[id]/responses - Get survey responses
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN', 'RECEPTIONIST'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params

    // Only this clinic's survey: an id from another clinic answers 404.
    const survey = await prisma.survey.findFirst({
      where: { id, hospitalId },
      select: { id: true },
    })
    if (!survey) {
      return NextResponse.json({ error: await translateError('Survey not found') }, { status: 404 })
    }

    const searchParams = req.nextUrl.searchParams
    const requested = parseInt(searchParams.get('limit') || '100', 10)
    const limit = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), 200) : 100

    const responses = await prisma.surveyResponse.findMany({
      where: {
        surveyId: survey.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
    })

    // Parse answers
    const parsedResponses = responses.map((r) => {
      let answers: unknown = {}
      try {
        answers = JSON.parse(r.answers)
      } catch {
        // A malformed legacy row must not break the whole report.
      }
      return { ...r, answers }
    })

    // Calculate statistics
    const totalResponses = responses.length
    const rated = responses.filter((r) => r.rating)
    const avgRating =
      rated.length > 0 ? rated.reduce((sum, r) => sum + (r.rating || 0), 0) / rated.length : 0

    const sentimentCounts = {
      positive: responses.filter((r) => r.sentiment === 'positive').length,
      neutral: responses.filter((r) => r.sentiment === 'neutral').length,
      negative: responses.filter((r) => r.sentiment === 'negative').length,
    }

    return NextResponse.json({
      success: true,
      data: parsedResponses,
      statistics: {
        totalResponses,
        avgRating: Math.round(avgRating * 10) / 10,
        sentimentCounts,
      },
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Get survey responses error:')
    return NextResponse.json(
      { error: await translateError(error.message || 'Failed to get responses') },
      { status: 500 }
    )
  }
}
