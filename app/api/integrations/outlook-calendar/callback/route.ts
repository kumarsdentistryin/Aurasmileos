import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { exchangeCodeForTokens, listCalendars } from '@/lib/services/outlook-calendar'
import { logger } from '@/lib/logger'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { verifyOAuthState } from '@/lib/oauth-state'
import { encryptSecret } from '@/lib/settings/secrets'

// GET /api/integrations/outlook-calendar/callback — OAuth callback
export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get('code')
    const state = req.nextUrl.searchParams.get('state')
    const errorParam = req.nextUrl.searchParams.get('error')

    if (errorParam) {
      // User denied access
      return NextResponse.redirect(new URL('/settings/integrations?error=denied', req.url))
    }

    if (!code || !state) {
      return NextResponse.redirect(new URL('/settings/integrations?error=missing_params', req.url))
    }

    // The state must carry our signature and be under ten minutes old.
    const decoded = verifyOAuthState(state, 'OUTLOOK')
    if (!decoded) {
      return NextResponse.redirect(new URL('/settings/integrations?error=invalid_state', req.url))
    }

    // And the callback must come from the same signed-in user it was issued to.
    const { error, user, hospitalId } = await requireAuthAndRole()
    if (error || !user || !hospitalId) {
      return NextResponse.redirect(new URL('/settings/integrations?error=session_mismatch', req.url))
    }
    if (user.id !== decoded.userId || hospitalId !== decoded.hospitalId) {
      logger.warn({ userId: user.id }, 'Outlook Calendar callback state does not match the session')
      return NextResponse.redirect(new URL('/settings/integrations?error=invalid_state', req.url))
    }

    const userId = decoded.userId
    const stateHospitalId = decoded.hospitalId

    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(code)

    // Get the user's default calendar ID (Graph has no "primary" literal).
    let calendarId: string | null = null
    try {
      const calendars = await listCalendars(tokens.access_token)
      const primary = calendars.find((c: any) => c.isDefaultCalendar)
      if (primary) calendarId = primary.id
    } catch {
      // Fall back to the default calendar (/me/events) when listing fails.
    }

    // Tokens are credentials: store them encrypted, like the other secrets.
    const accessToken = encryptSecret(tokens.access_token)
    const refreshToken = tokens.refresh_token ? encryptSecret(tokens.refresh_token) : null

    // Upsert the integration record
    await prisma.calendarIntegration.upsert({
      where: {
        userId_provider: {
          userId,
          provider: 'OUTLOOK',
        },
      },
      update: {
        accessToken,
        ...(refreshToken ? { refreshToken } : {}),
        calendarId,
        syncEnabled: true,
      },
      create: {
        hospitalId: stateHospitalId,
        userId,
        provider: 'OUTLOOK',
        accessToken,
        refreshToken: refreshToken || '',
        calendarId,
        syncEnabled: true,
      },
    })

    return NextResponse.redirect(new URL('/settings/integrations?success=connected', req.url))
  } catch (err) {
    logger.error({ err }, 'Outlook Calendar callback error:')
    return NextResponse.redirect(new URL('/settings/integrations?error=token_exchange', req.url))
  }
}
