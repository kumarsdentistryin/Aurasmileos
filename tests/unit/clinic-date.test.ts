import { describe, it, expect } from 'vitest'
import {
  clinicDateUTC,
  combineClinicDateTimeUTC,
  getClinicNowParts,
  isClinicSlotInPast,
} from '@/lib/clinic-date'

describe('clinic-date timezone helpers', () => {
  it('marks 5:30 PM - 8:30 PM IST slots as past at 10:40 PM IST (17:10 UTC)', () => {
    // 2026-12-17 22:40:00 IST == 2026-12-17 17:10:00 UTC
    const nowUtc = new Date('2026-12-17T17:10:00.000Z')
    const parts = getClinicNowParts('Asia/Kolkata', nowUtc)
    expect(parts.ymd).toBe('2026-12-17')
    expect(parts.hour).toBe(22)
    expect(parts.minute).toBe(40)

    expect(isClinicSlotInPast('2026-12-17', '17:30', 'Asia/Kolkata', nowUtc)).toBe(true)
    expect(isClinicSlotInPast('2026-12-17', '18:00', 'Asia/Kolkata', nowUtc)).toBe(true)
    expect(isClinicSlotInPast('2026-12-17', '20:30', 'Asia/Kolkata', nowUtc)).toBe(true)
    expect(isClinicSlotInPast('2026-12-17', '23:00', 'Asia/Kolkata', nowUtc)).toBe(false)
    expect(isClinicSlotInPast('2026-12-18', '09:00', 'Asia/Kolkata', nowUtc)).toBe(false)
  })

  it('handles 11:59 PM -> 12:01 AM IST midnight rollover accurately', () => {
    // 23:59 IST = 18:29 UTC; 00:01 IST next day = 18:31 UTC
    const beforeMidnight = new Date('2026-12-17T18:29:00.000Z')
    const afterMidnight = new Date('2026-12-17T18:31:00.000Z')

    expect(clinicDateUTC(beforeMidnight, 'Asia/Kolkata').toISOString()).toBe(
      '2026-12-17T00:00:00.000Z'
    )
    expect(clinicDateUTC(afterMidnight, 'Asia/Kolkata').toISOString()).toBe(
      '2026-12-18T00:00:00.000Z'
    )
    expect(isClinicSlotInPast('2026-12-18', '09:00', 'Asia/Kolkata', afterMidnight)).toBe(false)
  })

  it('respects a non-IST clinic timezone (America/New_York)', () => {
    // 17:10 UTC = 12:10 PM EST (UTC-5)
    const nowUtc = new Date('2026-12-17T17:10:00.000Z')
    expect(isClinicSlotInPast('2026-12-17', '11:00', 'America/New_York', nowUtc)).toBe(true)
    expect(isClinicSlotInPast('2026-12-17', '18:00', 'America/New_York', nowUtc)).toBe(false)
  })

  it('combines @db.Date and HH:mm in clinic timezone so 11:00 AM IST maps to 05:30 UTC', () => {
    const combined = combineClinicDateTimeUTC('2026-12-17T00:00:00.000Z', '11:00', 'Asia/Kolkata')
    expect(combined.toISOString()).toBe('2026-12-17T05:30:00.000Z')
  })
})
