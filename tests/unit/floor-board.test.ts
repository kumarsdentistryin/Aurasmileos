import { describe, expect, it } from 'vitest'
import {
  buildPostOpWhatsAppMessage,
  complaintWithoutTooth,
  extractToothFromComplaint,
  patientGreetingName,
  suggestFeeInrForAppointmentType,
} from '@/lib/floor-board'

describe('floor-board helpers', () => {
  it('suggests INR fees by appointment type', () => {
    expect(suggestFeeInrForAppointmentType('CONSULTATION')).toBe(500)
    expect(suggestFeeInrForAppointmentType('PROCEDURE')).toBe(2500)
    expect(suggestFeeInrForAppointmentType('UNKNOWN')).toBeNull()
  })

  it('extracts FDI tooth markers from complaints', () => {
    expect(extractToothFromComplaint('Deep caries #16 RCT')).toBe('#16')
    expect(extractToothFromComplaint('sensitivity')).toBeNull()
  })

  it('strips the tooth token without leaving broken punctuation', () => {
    expect(complaintWithoutTooth('Pain on #16, sensitivity')).toBe('Pain on, sensitivity')
    expect(complaintWithoutTooth('Deep caries #16 RCT')).toBe('Deep caries RCT')
    expect(complaintWithoutTooth('#16')).toBe('Visit')
    expect(complaintWithoutTooth(null, 'Check up')).toBe('Check up')
  })

  it('greets without honorifics', () => {
    expect(patientGreetingName('Master Sashi Kumar')).toBe('Sashi')
    expect(patientGreetingName('Priya Sundaram')).toBe('Priya')
  })

  it('builds a short clinic-aware post-op WhatsApp', () => {
    const msg = buildPostOpWhatsAppMessage({
      clinicName: 'Kumars Microscopic Dental Care',
      patientName: 'Sashi Kumar',
      procedureName: 'RCT #16',
      doctorName: 'Dr. Prem Kumar',
    })
    expect(msg).toContain('Namaste Sashi ji')
    expect(msg).toContain('RCT #16')
    expect(msg).not.toContain('Dr. Priya')
  })
})
