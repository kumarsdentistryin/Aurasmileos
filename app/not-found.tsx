import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { FileQuestion, Home } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <div className="max-w-md rounded-xl border bg-white p-8 shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-700">
          <FileQuestion className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-semibold text-slate-900">Page not found</h1>
        <p className="mt-2 text-sm text-slate-600">
          The page or record you are looking for does not exist or has been moved.
        </p>
        <div className="mt-6 flex justify-center">
          <Button asChild className="gap-2">
            <Link href="/appointments/queue">
              <Home className="h-4 w-4" />
              Back to Today
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
