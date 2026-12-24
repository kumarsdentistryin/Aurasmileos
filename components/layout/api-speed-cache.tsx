'use client'

import { useEffect } from 'react'

const LIST_TTL_MS = 60_000
const QUEUE_TTL_MS = 10_000
const STALE_AFTER_MS = 3_000

type Hit = { at: number; text: string }

const hits = new Map<string, Hit>()
const inflight = new Map<string, Promise<void>>()

function pathOf(input: RequestInfo | URL): string {
  const raw =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.pathname + input.search
        : input.url
  try {
    const url = new URL(raw, window.location.origin)
    return `${url.pathname}${url.search}`.replace(/\?$/, '')
  } catch {
    return raw.replace(/\?$/, '')
  }
}

function ttlFor(path: string) {
  if (path.startsWith('/api/appointments/today')) return QUEUE_TTL_MS
  return LIST_TTL_MS
}

function cacheable(path: string) {
  return path.startsWith('/api/') && !path.startsWith('/api/auth')
}

const WARM = [
  '/api/patients?page=1&limit=20',
  '/api/appointments/today',
  '/api/staff?page=1&limit=20&status=active',
  '/api/billing/reports?type=summary&preset=this_month',
  '/api/settings/procedures?page=1&limit=20',
]

/**
 * Stale-while-revalidate GET cache for /api requests in this tab.
 * Returns warm entries instantly (<5ms), refreshes in the background when older
 * than 3s, and clears immediately on any write so data stays accurate.
 */
export function ApiSpeedCache() {
  useEffect(() => {
    const orig = window.fetch.bind(window)

    const revalidate = (path: string, input: RequestInfo | URL, init?: RequestInit) => {
      if (inflight.has(path)) return
      const job = orig(input, init)
        .then(async (res) => {
          const type = res.headers.get('content-type') || ''
          if (res.ok && type.includes('json')) {
            const text = await res.text()
            hits.set(path, { at: Date.now(), text })
          }
        })
        .catch(() => {
          // Background refresh failures must not interrupt the active screen.
        })
        .finally(() => {
          inflight.delete(path)
        })
      inflight.set(path, job)
    }

    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = pathOf(input)
      const method = (
        init?.method ||
        (input instanceof Request ? input.method : 'GET')
      ).toUpperCase()

      if (!cacheable(path)) return orig(input, init)

      if (method !== 'GET') {
        hits.clear()
        return orig(input, init)
      }

      const hit = hits.get(path)
      if (hit) {
        const age = Date.now() - hit.at
        if (age < ttlFor(path)) {
          if (age > STALE_AFTER_MS) {
            revalidate(path, input, init)
          }
          return new Response(hit.text, {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        }
      }

      const res = await orig(input, init)
      const type = res.headers.get('content-type') || ''
      if (res.ok && type.includes('json')) {
        const text = await res.clone().text()
        hits.set(path, { at: Date.now(), text })
      }
      return res
    }

    let cancelled = false
    const warm = async () => {
      await Promise.allSettled(
        WARM.map(async (url) => {
          if (cancelled || hits.has(url)) return
          const res = await orig(url)
          if (!res.ok) return
          const text = await res.text()
          hits.set(url, { at: Date.now(), text })
        })
      )
    }
    const timer = window.setTimeout(() => {
      void warm()
    }, 400)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      window.fetch = orig
    }
  }, [])

  return null
}
