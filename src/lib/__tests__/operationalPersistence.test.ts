import { describe, expect, it, vi } from 'vitest';

vi.mock('../supabase', () => ({
  getSupabase: () => null,
  isSupabaseConfigured: () => true,
}));

import { saveDue } from '../duesRepository';
import { createLabOrder } from '../labOrderRepository';

describe('live operational persistence fails closed', () => {
  it('does not report a clinic balance as saved when the client is unavailable', async () => {
    const result = await saveDue('clinic-1', {
      patientId: 'patient-1',
      patientName: 'Test Patient',
      totalPaise: 10000,
      collectedPaise: 0,
      balancePaise: 10000,
      procedureName: 'Consultation',
      dueDate: '2026-10-05',
    });

    expect(result.ok).toBe(false);
  });

  it('does not report a clinic lab slip as saved when the client is unavailable', async () => {
    const result = await createLabOrder('clinic-1', {
      patientId: 'patient-1',
      patientName: 'Test Patient',
      doctorName: 'Dr. Test',
      labPartner: 'DentCare Dental Lab',
      toothId: 16,
      restorationType: 'ZIRCONIA_MONOLITHIC',
      primaryShade: 'A2',
      incisalTranslucency: 'HIGH',
      status: 'SENT_TO_LAB',
      orderDate: '2026-10-05',
      expectedDeliveryDate: '2026-10-12',
      patientAppointmentDate: '2026-10-13 10:00',
      warrantyYears: 10,
      labCostPaise: 220000,
    });

    expect(result.ok).toBe(false);
  });
});
