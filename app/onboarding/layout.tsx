import { redirect } from 'next/navigation'
import { getServerSession } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ClinicLocaleProvider } from '@/components/i18n/clinic-locale-provider'

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession()

  if (!session?.user) {
    redirect('/login')
  }

  const hospitalId = (session.user as { hospitalId?: string }).hospitalId
  const hospital = hospitalId
    ? await prisma.hospital.findUnique({
        where: { id: hospitalId },
        select: { currency: true, onboardingCompleted: true },
      })
    : null

  if (hospital?.onboardingCompleted) {
    redirect('/dashboard')
  }

  return (
    <ClinicLocaleProvider currency={hospital?.currency || 'INR'}>
      <div className="min-h-screen bg-[#F8FAFC] py-6 sm:py-10">{children}</div>
    </ClinicLocaleProvider>
  )
}
