import { describe, expect, it } from 'vitest';
import { SAVE_RETRY_MESSAGE, toUserFacingError } from '../userFacingErrors';

describe('user-facing infrastructure error copy', () => {
  it('does not expose provider or database details', () => {
    expect(
      toUserFacingError(
        new Error('Supabase error: duplicate key violates patients_clinic_id_mrn_key'),
        'Could not save the patient record.'
      )
    ).toBe('This record already exists. Search for the existing patient or record and try again.');
  });

  it('maps network failures to an actionable clinic message', () => {
    expect(toUserFacingError(new Error('Failed to fetch'))).toContain('connection');
  });

  it('keeps the clinical save retry contract provider-neutral', () => {
    expect(SAVE_RETRY_MESSAGE).not.toMatch(/supabase|database|cloud/i);
    expect(SAVE_RETRY_MESSAGE).toContain('retry');
  });
});
