'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { AlertTriangle, RotateCcw, Home } from 'lucide-react'

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Dashboard route error:', error)
  }, [error])

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="max-w-md rounded-xl border bg-white p-8 shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900">Could not load this view</h2>
        <p className="mt-2 text-sm text-slate-600">
          Please try again, or return to Today&apos;s queue.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={reset} size="sm" className="gap-2">
            <RotateCcw className="h-4 w-4" />
            Retry
          </Button>
          <Button variant="outline" size="sm" asChild className="gap-2">
            <Link href="/appointments/queue">
              <Home className="h-4 w-4" />
              Today
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
