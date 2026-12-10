import { timingSafeEqual } from 'crypto'

/**
 * Compare a secret we hold with one a caller sent, in constant time, so the
 * response time cannot be used to guess the secret byte by byte.
 *
 * An unset expected secret never matches: a missing CRON_SECRET must not turn
 * `Bearer undefined` into a valid token.
 */
export function secretsMatch(expected: string | null | undefined, received: unknown): boolean {
  if (typeof received !== 'string' || !expected || !received) return false

  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(received, 'utf8')

  // timingSafeEqual throws on different lengths; compare a value with itself
  // so a wrong-length guess still costs the same time.
  if (a.length !== b.length) {
    timingSafeEqual(a, a)
    return false
  }

  return timingSafeEqual(a, b)
}

/**
 * Read the token from an `Authorization: Bearer <token>` header. Returns null
 * when the header is absent or not a Bearer header.
 */
export function bearerToken(header: string | null): string | null {
  if (!header) return null
  const match = /^Bearer (.+)$/.exec(header.trim())
  return match ? match[1] : null
}
