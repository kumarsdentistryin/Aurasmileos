import Link from 'next/link'

export function PublicShell({
  title,
  lastUpdated,
  children,
}: {
  title: string
  lastUpdated?: string
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link href="/" className="text-lg font-bold tracking-tight text-teal-800">
            AuraSmile OS
          </Link>
          <nav className="flex items-center gap-4 text-sm text-slate-600">
            <Link href="/about" className="hover:text-slate-900">About</Link>
            <Link href="/faq" className="hover:text-slate-900">FAQ</Link>
            <Link href="/contact" className="hover:text-slate-900">Contact</Link>
            <Link href="/login" className="font-medium text-teal-700 hover:text-teal-900">Log in</Link>
            <Link
              href="/signup"
              className="rounded-md bg-teal-700 px-3 py-1.5 font-medium text-white hover:bg-teal-800"
            >
              Start Trial
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
        {lastUpdated && (
          <p className="mt-1 text-xs text-slate-500">Last updated: {lastUpdated}</p>
        )}
        <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-700">{children}</div>
      </main>

      <footer className="border-t bg-slate-950 text-slate-300">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs">
          <span>© {new Date().getFullYear()} AuraSmile OS (Legal entity details pending owner completion)</span>
          <div className="flex flex-wrap gap-4">
            <Link href="/terms" className="hover:text-white">Terms</Link>
            <Link href="/privacy" className="hover:text-white">Privacy</Link>
            <Link href="/refund-policy" className="hover:text-white">Refund Policy</Link>
            <Link href="/faq" className="hover:text-white">FAQ</Link>
            <Link href="/about" className="hover:text-white">About</Link>
            <Link href="/contact" className="hover:text-white">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
