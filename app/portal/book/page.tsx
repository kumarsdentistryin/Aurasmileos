import { redirect } from 'next/navigation'
import { getAuthenticatedPatient } from '@/lib/patient-auth'
import BookAppointmentClient from './book-client'

/**
 * Portal booking needs a patient session. The previous public page called
 * /api/patient-portal/* without auth and failed silently for walk-ins.
 */
export default async function PortalBookPage() {
  const patient = await getAuthenticatedPatient()
  if (!patient) {
    redirect('/portal/login?next=/portal/book')
  }
  return <BookAppointmentClient />
}
