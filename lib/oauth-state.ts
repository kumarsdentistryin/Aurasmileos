import { createHmac } from 'crypto'
import { secretsMatch } from './secure-compare'

/**
 * OAuth `state` for the calendar integrations.
 *
 * The state travels through Google/Microsoft and back to a callback that has no
 * other proof of who started the flow. A base64 JSON blob is readable and
 * editable by anyone, so it is signed here: the callback only trusts a state
 * whose signature and ten-minute expiry check out, and only after matching it
 * to the signed-in session.
 */

const MAX_AGE_MS = 10 * 60 * 1000

export interface OAuthStatePayload {
  userId: string
  hospitalId: string
  provider: 'GOOGLE' | 'OUTLOOK'
  /** ms since epoch */
  exp: number
}

function stateSecret(): string {
  const value = process.env.NEXTAUTH_SECRET
  if (!value) throw new Error('NEXTAUTH_SECRET is not set')
  return value
}

function sign(body: string): string {
  return createHmac('sha256', stateSecret()).update(body).digest('hex')
}

export function signOAuthState(
  payload: Omit<OAuthStatePayload, 'exp'>,
  now: number = Date.now()
): string {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: now + MAX_AGE_MS })).toString(
    'base64url'
  )
  return `${body}.${sign(body)}`
}

/** Returns the payload for a valid, unexpired state; otherwise null. */
export function verifyOAuthState(
  state: string | null,
  provider: 'GOOGLE' | 'OUTLOOK',
  now: number = Date.now()
): OAuthStatePayload | null {
  if (!state) return null
  const [body, signature] = state.split('.')
  if (!body || !signature) return null
  if (!secretsMatch(sign(body), signature)) return null

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as OAuthStatePayload
    if (!payload?.userId || !payload?.hospitalId) return null
    if (payload.provider !== provider) return null
    if (typeof payload.exp !== 'number' || payload.exp < now) return null
    return payload
  } catch {
    return null
  }
}
