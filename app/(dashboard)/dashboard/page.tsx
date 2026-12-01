import { redirect } from 'next/navigation'

/** Today is the product home — keep /dashboard as a quiet alias. */
export default function DashboardPage() {
  redirect('/appointments/queue')
}
