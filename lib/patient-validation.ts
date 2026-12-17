/**
 * Normalizes an Indian mobile number (10 digits, optional +91 / 91 prefix).
 * Returns the 10-digit string or null if invalid.
 */
export function normalizeIndianPhone(raw: string): string | null {
  if (!raw) return null
  const digits = raw.replace(/[\s\-()]/g, '')
  const match = digits.match(/^(?:\+?91)?([6-9]\d{9})$/)
  return match ? match[1] : null
}

/**
 * Computes whole-year age from a Date of Birth.
 * Returns null if DOB is invalid or in the future relative to `now`.
 */
export function computeAgeFromDob(dob: Date | string, now: Date = new Date()): number | null {
  const d = typeof dob === 'string' ? new Date(dob) : dob
  if (Number.isNaN(d.getTime()) || d.getTime() > now.getTime()) {
    return null
  }
  let age = now.getFullYear() - d.getFullYear()
  const m = now.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) {
    age--
  }
  return Math.max(0, age)
}

/**
 * Computes medication quantity from frequency & duration strings.
 *
 * Handles common Indian prescription patterns: 1-0-1, 1-1-0, BD/TID/QID,
 * twice/thrice daily, weekly dosing, and durations in days, weeks or months.
 * SOS / as-needed dosing returns null because quantity is a clinical choice,
 * not something the software should invent.
 */
export function computeRxQuantity(frequency: string, duration: string): number | null {
  const f = (frequency || '').trim().toLowerCase()
  const d = (duration || '').trim().toLowerCase()
  if (!f || !d || /\bsos\b|as needed|when required|prn/.test(f)) return null

  const durationMatch = d.match(/(\d+(?:\.\d+)?)\s*(day|days|week|weeks|month|months)?/)
  if (!durationMatch) return null
  const amount = Number(durationMatch[1])
  if (!Number.isFinite(amount) || amount <= 0) return null
  const unit = durationMatch[2] || 'days'
  const days = unit.startsWith('week')
    ? amount * 7
    : unit.startsWith('month')
      ? amount * 30
      : amount

  const slotPattern = f.match(
    /(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)(?:\s*-\s*(\d+(?:\.\d+)?))?/
  )
  if (slotPattern) {
    const perDay = slotPattern.slice(1).reduce((sum, value) => sum + (Number(value) || 0), 0)
    return perDay > 0 ? Math.ceil(perDay * days) : null
  }

  if (/once\s+(a\s+)?week|weekly/.test(f)) return Math.max(1, Math.ceil(days / 7))
  if (/alternate\s+day|every\s+other\s+day/.test(f)) return Math.max(1, Math.ceil(days / 2))

  let perDay: number | null = null
  if (/\bqid\b|4\s*times/.test(f)) perDay = 4
  else if (/\btid\b|thrice|3\s*times/.test(f)) perDay = 3
  else if (/\bbd\b|twice|2\s*times/.test(f)) perDay = 2
  else if (/\bod\b|once\s+(a\s+)?day|daily|1\s*time/.test(f)) perDay = 1
  else {
    const tablets = f.match(/(\d+(?:\.\d+)?)\s*(?:tablet|tab|capsule|cap)s?/)
    if (tablets) perDay = Number(tablets[1])
  }

  return perDay && perDay > 0 ? Math.ceil(perDay * days) : null
}
