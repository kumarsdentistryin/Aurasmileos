import { redirect } from 'next/navigation'
import { getServerSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { DashboardShell } from '@/components/layout/dashboard-shell'
import { ClinicLocaleProvider } from '@/components/i18n/clinic-locale-provider'
import { cached, userFlagsKey } from '@/lib/ttl-cache'
import { getClinicSubscription } from '@/lib/subscription'
import { subscriptionAccess } from '@/lib/subscription-access'
import Link from 'next/link'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession()

  if (!session?.user) {
    redirect('/login')
  }

  const hospitalId = (session.user as { hospitalId?: string }).hospitalId

  // Fetch account flags and hospital info in parallel to eliminate a sequential DB round-trip.
  const [account, hospital] = await Promise.all([
    cached(userFlagsKey(session.user.id), 20_000, () =>
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: { mustChangePassword: true },
      })
    ),
    hospitalId
      ? cached(`hospital-shell:${hospitalId}`, 60_000, () =>
          prisma.hospital.findUnique({
            where: { id: hospitalId },
            select: {
              name: true,
              plan: true,
              logo: true,
              currency: true,
              onboardingCompleted: true,
            },
          })
        )
      : Promise.resolve(null),
  ])

  if (account?.mustChangePassword) {
    redirect('/change-password')
  }

  // Redirect to onboarding if not complete (except if already on onboarding page)
  if (hospital && !hospital.onboardingCompleted) {
    redirect('/onboarding')
  }

  const su = session.user as { name?: string; email?: string; role?: string }
  const user = {
    name: su.name || 'User',
    email: su.email || '',
    role: su.role || 'RECEPTIONIST',
  }

  const hospitalInfo = hospital
    ? {
        name: hospital.name,
        plan: hospital.plan,
        logo: hospital.logo,
      }
    : undefined

  const access = hospitalId ? subscriptionAccess(await getClinicSubscription(hospitalId)) : null

  return (
    <ClinicLocaleProvider
      currency={hospital?.currency || 'INR'}
      clinicName={hospital?.name}
      userName={user.name}
    >
      <DashboardShell user={user} hospital={hospitalInfo}>
        {access?.message && (
          <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            {access.message}{' '}
            <Link href="/settings/billing" className="font-semibold underline">
              View plans
            </Link>
          </div>
        )}
        {children}
      </DashboardShell>
    </ClinicLocaleProvider>
  )
}
