import { NextRequest, NextResponse } from 'next/server'
import { communicationTriggersService } from '@/lib/services/communication-triggers.service'
import { enqueue } from '@/lib/queue'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

// POST /api/communications/triggers - Run communication triggers
// This endpoint should be called by a cron job (e.g., every hour)
export async function POST(req: NextRequest) {
  try {
    // Verify cron secret to prevent unauthorized access
    // No fallback: without CRON_SECRET nobody gets in (a default value would
    // be a published password).
    const authHeader = req.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    }

    // Run all automated communication triggers. With a queue configured this
    // hands the long send loop to the worker (durable, retried, survives a
    // restart) and returns immediately; without one it runs inline as before.
    const { queued } = await enqueue('run-communication-triggers', {})

    return NextResponse.json({
      success: true,
      message: queued
        ? 'Communication triggers queued'
        : 'Communication triggers executed successfully',
      queued,
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Communication triggers error:')
    return NextResponse.json(
      { error: await translateError(error.message || 'Failed to run communication triggers') },
      { status: 500 }
    )
  }
}

// GET — Vercel Cron (and local tests with CRON_SECRET)
export async function GET(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET
    const authHeader = req.headers.get('authorization')
    const allowed =
      (cronSecret && authHeader === `Bearer ${cronSecret}`) ||
      process.env.NODE_ENV !== 'production'

    if (!allowed) {
      return NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    }

    const { queued } = await enqueue('run-communication-triggers', {})

    return NextResponse.json({
      success: true,
      message: queued
        ? 'Communication triggers queued'
        : 'Communication triggers executed successfully',
      queued,
      timestamp: new Date().toISOString(),
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Communication triggers error:')
    return NextResponse.json(
      { error: await translateError(error.message || 'Failed to run communication triggers') },
      { status: 500 }
    )
  }
}
