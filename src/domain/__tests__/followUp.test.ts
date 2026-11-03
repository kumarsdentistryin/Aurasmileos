import { describe, expect, it } from 'vitest';
import {
  addDaysDateOnly,
  buildFollowUpQueue,
  classifyFollowUp,
  followUpDraftDate,
  nextVisitLabel,
  omitPatientsOnBook,
  scheduledNextDate,
  toDateOnly,
} from '../followUp';
import type { FollowUpPatient } from '../followUp';

function stubPatient(
  partial: Partial<FollowUpPatient> & Pick<FollowUpPatient, 'id' | 'fullName'>
): FollowUpPatient {
  return {
    phoneNumber: '+919900000000',
    assignedDoctorName: 'Dr Test',
    ...partial,
  };
}

describe('follow-up queue', () => {
  it('classifies overdue / today / upcoming', () => {
    expect(classifyFollowUp('2026-09-10', '2026-09-17').status).toBe('OVERDUE');
    expect(classifyFollowUp('2026-09-17', '2026-09-17').status).toBe('DUE_TODAY');
    expect(classifyFollowUp('2026-09-20', '2026-09-17').status).toBe('UPCOMING');
    expect(classifyFollowUp(undefined, '2026-09-17').status).toBe('UNSCHEDULED');
  });

  it('orders overdue before upcoming and skips unscheduled', () => {
    const rows = buildFollowUpQueue(
      [
        stubPatient({ id: 'a', fullName: 'A', nextAppointmentDate: '2026-09-20' }),
        stubPatient({ id: 'b', fullName: 'B', nextAppointmentDate: '2026-09-10' }),
        stubPatient({ id: 'c', fullName: 'C' }),
        stubPatient({ id: 'd', fullName: 'D', nextAppointmentDate: '2026-09-17' }),
      ],
      '2026-09-17'
    );
    expect(rows.map((r) => r.patient.id)).toEqual(['b', 'd', 'a']);
  });

  it('adds days for presets', () => {
    expect(addDaysDateOnly('2026-09-17', 7)).toBe('2026-09-24');
    expect(toDateOnly(new Date(2026, 8, 17))).toBe('2026-09-17');
  });

  it('drops a follow-up date that has already passed', () => {
    expect(followUpDraftDate('2026-09-16', '2026-10-24')).toBe('');
    expect(followUpDraftDate('2026-10-31', '2026-10-24')).toBe('2026-10-31');
  });

  it('does not chase a patient who is already on the book', () => {
    const rows = buildFollowUpQueue(
      [
        stubPatient({ id: 'seated', fullName: 'Rajesh', nextAppointmentDate: '2026-09-10' }),
        stubPatient({ id: 'absent', fullName: 'Kavya', nextAppointmentDate: '2026-09-10' }),
      ],
      '2026-09-17'
    );
    expect(omitPatientsOnBook(rows, ['seated']).map((row) => row.patient.id)).toEqual(['absent']);
  });

  it('parses dated strings with time suffix', () => {
    expect(classifyFollowUp('2026-09-16 10:30 AM', '2026-09-17').status).toBe('OVERDUE');
  });

  it('does not treat the word Today as a booked recall', () => {
    expect(scheduledNextDate('Today')).toBeNull();
    expect(nextVisitLabel('Today', '2026-10-24')).toBeNull();
    expect(classifyFollowUp('Today', '2026-10-24').status).toBe('UNSCHEDULED');
    expect(scheduledNextDate('2026-11-02')).toBe('2026-11-02');
    expect(nextVisitLabel('2026-10-24', '2026-10-24')).toBe('Today');
    expect(nextVisitLabel('2026-11-02', '2026-10-24')).toBe('2 Nov 2026');
  });
});
