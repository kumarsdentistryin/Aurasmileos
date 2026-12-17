export const DEFAULT_CLINIC_TIMEZONE = 'Asia/Kolkata'

export interface ClinicDateParts {
  year: number
  month: number // 1-12
  day: number // 1-31
  hour: number // 0-23
  minute: number // 0-59
  ymd: string // YYYY-MM-DD
}

/**
 * Extract calendar date & wall-clock time parts in the given IANA timezone.
 */
export function getClinicNowParts(
  timeZone: string = DEFAULT_CLINIC_TIMEZONE,
  now: Date = new Date()
): ClinicDateParts {
  const tz = timeZone || DEFAULT_CLINIC_TIMEZONE
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const parts = formatter.formatToParts(now)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0)

  const year = get('year')
  const month = get('month')
  const day = get('day')
  const rawHour = get('hour')
  const hour = rawHour === 24 ? 0 : rawHour
  const minute = get('minute')
  const ymd = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

  return { year, month, day, hour, minute, ymd }
}

/**
 * Calendar-day helpers for Prisma `@db.Date` fields.
 * Clinic Y-M-D is stored as UTC midnight so IST clinics do not slip to "yesterday".
 */
export function clinicDateUTC(
  d: Date = new Date(),
  timeZone: string = DEFAULT_CLINIC_TIMEZONE
): Date {
  const { year, month, day } = getClinicNowParts(timeZone, d)
  return new Date(Date.UTC(year, month - 1, day))
}

export function clinicDateRange(
  d: Date = new Date(),
  timeZone: string = DEFAULT_CLINIC_TIMEZONE
): { start: Date; end: Date } {
  const { year, month, day } = getClinicNowParts(timeZone, d)
  const start = new Date(Date.UTC(year, month - 1, day))
  const end = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999))
  return { start, end }
}

/**
 * Returns true if `dateYmd` ("YYYY-MM-DD") + `hhmm` ("HH:mm") is in the past
 * relative to `now` in `timeZone`.
 */
export function isClinicSlotInPast(
  dateYmd: string,
  hhmm: string,
  timeZone: string = DEFAULT_CLINIC_TIMEZONE,
  now: Date = new Date()
): boolean {
  const current = getClinicNowParts(timeZone, now)
  if (dateYmd < current.ymd) return true
  if (dateYmd > current.ymd) return false

  const [slotH, slotM] = hhmm.split(':').map(Number)
  if (!Number.isFinite(slotH) || !Number.isFinite(slotM)) return false
  return slotH < current.hour || (slotH === current.hour && slotM <= current.minute)
}

/**
 * Combines a Prisma `@db.Date` (UTC midnight) + "HH:mm" wall-clock time in `timeZone`
 * into an accurate UTC instant for timeline sorting/display.
 */
export function combineClinicDateTimeUTC(
  date: Date | string,
  hhmm: string,
  timeZone: string = DEFAULT_CLINIC_TIMEZONE
): Date {
  const d = typeof date === 'string' ? new Date(date) : date
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth()
  const day = d.getUTCDate()
  const [hh, mm] = hhmm.split(':').map(Number)
  const utcGuess = new Date(Date.UTC(y, m, day, hh || 0, mm || 0, 0, 0))
  const tzParts = getClinicNowParts(timeZone, utcGuess)
  const tzAsUtcMs = Date.UTC(
    tzParts.year,
    tzParts.month - 1,
    tzParts.day,
    tzParts.hour,
    tzParts.minute,
    0,
    0
  )
  const offsetMs = tzAsUtcMs - utcGuess.getTime()
  return new Date(utcGuess.getTime() - offsetMs)
}
