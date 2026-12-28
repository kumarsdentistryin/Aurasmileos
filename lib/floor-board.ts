/** Quiet helpers for the Today floor board — Indian desk language. */

const FEE_BY_TYPE_INR: Record<string, number> = {
  CONSULTATION: 500,
  CHECK_UP: 800,
  FOLLOW_UP: 400,
  PROCEDURE: 2500,
  EMERGENCY: 1500,
}

export function suggestFeeInrForAppointmentType(type: string): number | null {
  return FEE_BY_TYPE_INR[type] ?? null
}

export function extractToothFromComplaint(complaint: string | null | undefined): string | null {
  if (!complaint) return null
  const match = complaint.match(/#\s*(\d{1,2})\b/)
  return match ? `#${match[1]}` : null
}

/** Complaint text with the FDI tooth token removed and leftover punctuation cleaned. */
export function complaintWithoutTooth(complaint: string | null | undefined, fallback = 'Visit'): string {
  const raw = (complaint || '').trim()
  if (!raw) return fallback
  const cleaned = raw
    .replace(/#\s*\d{1,2}\b/g, ' ')
    .replace(/\s+,/g, ',')
    .replace(/,{2,}/g, ',')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,.\-—]+|[\s,.\-—]+$/g, '')
    .trim()
  return cleaned || fallback
}

export function patientGreetingName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  const honorifics = new Set(['Master', 'Mr', 'Mrs', 'Ms', 'Dr', 'Baby', 'Miss', 'Smt', 'Shri'])
  const first = parts.find((p) => !honorifics.has(p)) || parts[0] || 'ji'
  return first
}

export function buildArrivalWhatsAppMessage(params: {
  clinicName: string
  patientName: string
  timeLabel: string
  doctorName: string
}): string {
  const name = patientGreetingName(params.patientName)
  return [
    `Namaste ${name} ji,`,
    ``,
    `This is ${params.clinicName}. Your visit is at ${params.timeLabel} with ${params.doctorName}.`,
    `Please reach a little early so we can settle you in the chair on time.`,
  ].join('\n')
}

export function buildVisitWhatsAppMessage(params: {
  clinicName: string
  patientName: string
  complaint?: string | null
}): string {
  const name = patientGreetingName(params.patientName)
  const lines = [
    `Namaste ${name} ji,`,
    ``,
    `Thank you for visiting ${params.clinicName} today.`,
  ]
  if (params.complaint) {
    lines.push(`We noted: ${params.complaint}.`)
  }
  lines.push(`Reply here if you have any discomfort or questions.`)
  return lines.join('\n')
}

/** One short post-op note per completed treatment — clinic-aware, no blast copy. */
export function buildPostOpWhatsAppMessage(params: {
  clinicName: string
  patientName: string
  procedureName: string
  doctorName?: string | null
}): string {
  const name = patientGreetingName(params.patientName)
  const doctor = params.doctorName ? ` with ${params.doctorName}` : ''
  return [
    `Namaste ${name} ji,`,
    ``,
    `This is ${params.clinicName}. After your ${params.procedureName}${doctor}:`,
    `• Take medicines as prescribed`,
    `• Prefer soft food on that side for 24–48 hours`,
    `• Message us if pain or swelling increases`,
    ``,
    `Wishing you a comfortable recovery.`,
  ].join('\n')
}
