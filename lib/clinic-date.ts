/**
 * Calendar-day helpers for Prisma `@db.Date` fields.
 * Local Y-M-D is stored as UTC midnight so IST clinics do not slip to "yesterday".
 */
export function clinicDateUTC(d = new Date()): Date {
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
}

export function clinicDateRange(d = new Date()): { start: Date; end: Date } {
  const start = clinicDateUTC(d)
  const end = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999))
  return { start, end }
}
