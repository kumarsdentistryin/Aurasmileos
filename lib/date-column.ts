const DAY_MS = 86_400_000
const CLINIC_TZ = 'Asia/Kolkata'

/** Calendar Y-M-D parts in the clinic timezone (default India). */
function clinicYmd(date = new Date(), timeZone = CLINIC_TZ) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const year = Number(parts.find((p) => p.type === 'year')?.value)
  const month = Number(parts.find((p) => p.type === 'month')?.value)
  const day = Number(parts.find((p) => p.type === 'day')?.value)
  return { year, month, day }
}

/**
 * Clinic calendar day as UTC midnight for Prisma `@db.Date` columns.
 * Uses Asia/Kolkata so a UTC host does not show the wrong Indian clinic day.
 */
export function toDateColumn(date = new Date()): Date {
  const { year, month, day } = clinicYmd(date)
  return new Date(Date.UTC(year, month - 1, day))
}

export function dateColumnRange(date = new Date()): { start: Date; end: Date } {
  const { year, month, day } = clinicYmd(date)
  const start = new Date(Date.UTC(year, month - 1, day))
  const end = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999))
  return { start, end }
}

/**
 * The first UTC midnight at or after `date` (the date itself when it already is
 * one).
 *
 * For `gte` / `lt` filters on DATE columns (Appointment.scheduledDate,
 * Attendance.date, Leave.startDate/endDate, Holiday.date) whose value has a
 * time of day, such as `new Date()`. A DATE compares as midnight, so
 * `scheduledDate >= now` has always meant "from tomorrow" — but only while
 * Prisma sent the full timestamp. Prisma 7's MySQL adapter sends just the date
 * part for a DATE column, which would turn it into "from today". A midnight
 * means the same either way, so `{ gte: ceilToUTCDay(now) }` keeps the meaning.
 */
export function ceilToUTCDay(date: Date): Date {
  const midnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  return new Date(midnight === date.getTime() ? midnight : midnight + DAY_MS)
}
