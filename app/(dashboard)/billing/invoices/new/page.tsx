import { Suspense } from 'react'
import { InvoiceEditor } from '@/components/billing/invoice-editor'

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ patientId?: string }>
}) {
  const params = await searchParams
  return (
    <Suspense fallback={<div className="page-container text-sm text-muted-foreground">Loading invoice…</div>}>
      <InvoiceEditor prefillPatientId={params.patientId} />
    </Suspense>
  )
}
