import { describe, expect, it } from 'vitest';
import { decryptPhiData, encryptPhiData, looksLikeEncryptedPhi } from '../phiEncryption';

describe('clinic-scoped PHI encryption', () => {
  it('round-trips structured clinical data', async () => {
    const source = {
      patientId: 'patient-1',
      diagnosis: 'Deep caries on tooth 16',
      alerts: ['Type 2 diabetes'],
    };
    const encrypted = await encryptPhiData(source, 'clinic-1');

    expect(encrypted).not.toContain('Deep caries');
    expect(looksLikeEncryptedPhi(encrypted)).toBe(true);
    await expect(decryptPhiData<typeof source>(encrypted, 'clinic-1')).resolves.toEqual(source);
  });

  it('rejects decryption with a different clinic key', async () => {
    const encrypted = await encryptPhiData({ patientId: 'patient-1' }, 'clinic-1');
    await expect(decryptPhiData(encrypted, 'clinic-2')).rejects.toThrow(
      'Failed to decrypt sensitive data'
    );
  });
});
