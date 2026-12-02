const DAY_MS = 86_400_000

/**
 * Local calendar day as UTC midnight for Prisma `@db.Date` columns.
 * Avoids IST slip where startOfDay(local) stores as "yesterday" in UTC.
 */
export function toDateColumn(date = new Date()): Date {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
}

export function dateColumnRange(date = new Date()): { start: Date; end: Date } {
  const start = toDateColumn(date)
  const end = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999)
  )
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
