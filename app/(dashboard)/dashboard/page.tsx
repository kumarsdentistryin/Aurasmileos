import { redirect } from 'next/navigation'
import { getServerSession } from '@/lib/auth'
import { defaultRouteForRole } from '@/lib/roles'

/** Route each role to its primary workspace when hitting `/dashboard`. */
export default async function DashboardPage() {
  const session = await getServerSession()
  const role = (session?.user as { role?: string } | undefined)?.role
  redirect(defaultRouteForRole(role))
}
