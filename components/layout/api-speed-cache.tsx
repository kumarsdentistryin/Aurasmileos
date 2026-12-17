'use client'

import { useEffect } from 'react'

const LIST_TTL_MS = 30_000
const QUEUE_TTL_MS = 5_000

type Hit = { at: number; text: string }

const hits = new Map<string, Hit>()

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
 * Remembers recent GET /api responses in this tab.
 * The next click paints from that copy instead of waiting on the database again.
 * Any save, check-in, or other write drops the copies.
 */
export function ApiSpeedCache() {
  useEffect(() => {
    const orig = window.fetch.bind(window)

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
      if (hit && Date.now() - hit.at < ttlFor(path)) {
        return new Response(hit.text, {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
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
      for (const url of WARM) {
        if (cancelled || hits.has(url)) continue
        try {
          const res = await orig(url)
          if (!res.ok) continue
          const text = await res.text()
          hits.set(url, { at: Date.now(), text })
        } catch {
          // A failed warm-up must not block the screen the user is on.
        }
      }
    }
    const timer = window.setTimeout(() => {
      void warm()
    }, 1200)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      window.fetch = orig
    }
  }, [])

  return null
}
