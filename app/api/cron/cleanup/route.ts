/**
 * POST /api/cron/cleanup
 *
 * Data-retention cron job (Phase 6.2).
 * Deletes AI conversations and skill executions older than 90 days.
 * Removes expired AIInsight records.
 *
 * Secured via CRON_SECRET env var (Bearer token).
 * Schedule: daily at 2:00 AM IST.
 *
 * curl -X POST https://<host>/api/cron/cleanup \
 *   -H "Authorization: Bearer <CRON_SECRET>"
 */

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { translateError } from '@/lib/i18n/api-messages'
import { bearerToken, secretsMatch } from '@/lib/secure-compare'

const RETENTION_DAYS = 90

async function runCleanup(req: NextRequest) {
  // Fail closed: without a configured secret, nobody may run this.
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
  }

  if (!secretsMatch(process.env.CRON_SECRET, bearerToken(req.headers.get('authorization')))) {
    return NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
  }

  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000)

  const [conversations, executions, expiredInsights] = await Promise.all([
    prisma.aIConversation.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    prisma.aISkillExecution.deleteMany({ where: { createdAt: { lt: cutoff } } }),
    prisma.aIInsight.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
  ])

  return NextResponse.json({
    success: true,
    retentionDays: RETENTION_DAYS,
    cutoffDate: cutoff.toISOString(),
    deleted: {
      conversations: conversations.count,
      executions: executions.count,
      expiredInsights: expiredInsights.count,
    },
  })
}

/** Vercel Cron uses GET. */
export async function GET(req: NextRequest) {
  return runCleanup(req)
}

export async function POST(req: NextRequest) {
  return runCleanup(req)
}
