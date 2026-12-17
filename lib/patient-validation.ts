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
export function computeAgeFromDob(
  dob: Date | string,
  now: Date = new Date()
): number | null {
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
 * Computes medication quantity from frequency & duration strings
 * (e.g. "Twice daily" / "1-0-1" × "5 days" => 10).
 */
export function computeRxQuantity(frequency: string, duration: string): number | null {
  const f = (frequency || '').toLowerCase()
  const d = (duration || '').toLowerCase()
  const daysMatch = d.match(/(\d+)/)
  if (!daysMatch) return null
  const days = parseInt(daysMatch[1], 10)
  if (!Number.isFinite(days) || days <= 0) return null

  let perDay = 1
  if (/1-1-1|thrice|3\s*times|tid/i.test(f)) perDay = 3
  else if (/1-0-1|twice|2\s*times|bd/i.test(f)) perDay = 2
  else if (/4\s*times|qid/i.test(f)) perDay = 4
  else {
    const numMatch = f.match(/(\d+)/)
    if (numMatch) perDay = Math.max(1, parseInt(numMatch[1], 10))
  }
  return perDay * days
}
