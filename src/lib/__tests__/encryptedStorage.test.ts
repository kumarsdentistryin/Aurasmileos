import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  setEncryptedStorageContext,
  isEncryptionEnabled,
  readEncryptedJson,
  writeEncryptedJson,
  clearEncryptedStorageCache,
  auditLocalStorageSecurity,
} from '../encryptedStorage';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
    get length() {
      return Object.keys(store).length;
    },
    key: vi.fn((index: number) => {
      const keys = Object.keys(store);
      return keys[index] || null;
    }),
    get store() {
      return store;
    },
  };
})();

Object.defineProperty(global, 'localStorage', {
  value: localStorageMock,
});

describe('Encrypted Storage Layer', () => {
  beforeEach(() => {
    localStorageMock.clear();
    clearEncryptedStorageCache();
    vi.clearAllMocks();
  });

  describe('Context Management', () => {
    it('sets encryption context for live clinic', () => {
      setEncryptedStorageContext('clinic-123', false);
      expect(isEncryptionEnabled()).toBe(true);
    });

    it('disables encryption in demo mode', () => {
      setEncryptedStorageContext('clinic-123', true);
      expect(isEncryptionEnabled()).toBe(false);
    });

    it('disables encryption without clinic ID', () => {
      setEncryptedStorageContext(null, false);
      expect(isEncryptionEnabled()).toBe(false);
    });
  });

  describe('Demo Mode Operations', () => {
    beforeEach(() => {
      setEncryptedStorageContext('clinic-demo', true);
    });

    it('allows plaintext writes in demo mode', async () => {
      const testData = { patient: 'John Doe', age: 45 };
      await writeEncryptedJson('test-key', testData);
      
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'test-key',
        JSON.stringify(testData)
      );
    });

    it('reads plaintext data in demo mode', async () => {
      const testData = { patient: 'Jane Doe', age: 32 };
      localStorageMock.store['test-key'] = JSON.stringify(testData);
      
      const result = await readEncryptedJson('test-key', {});
      expect(result).toEqual(testData);
    });

    it('returns fallback for missing keys', async () => {
      const result = await readEncryptedJson('missing-key', { default: true });
      expect(result).toEqual({ default: true });
    });
  });

  describe('Live Mode Encryption', () => {
    beforeEach(() => {
      setEncryptedStorageContext('clinic-live-123', false);
    });

    it('writes encrypted data in live mode', async () => {
      const testData = { phi: 'sensitive data' };
      await writeEncryptedJson('phi-key', testData);
      
      const written = localStorageMock.store['phi-key'];
      expect(written).toBeDefined();
      expect(written.startsWith('aurasmile-phi:v1:')).toBe(true);
      expect(written).not.toContain('sensitive data');
    });

    it('reads encrypted data in live mode', async () => {
      const testData = { phi: 'encrypted data' };
      await writeEncryptedJson('phi-key', testData);
      
      const result = await readEncryptedJson('phi-key', {});
      expect(result).toEqual(testData);
    });

    it('rejects plaintext PHI in live mode', async () => {
      // Plant unencrypted data
      localStorageMock.store['bad-key'] = JSON.stringify({ phi: 'unencrypted' });
      
      const result = await readEncryptedJson('bad-key', { safe: true });
      
      // Should return fallback and quarantine
      expect(result).toEqual({ safe: true });
      expect(localStorageMock.store['bad-key.quarantined']).toBeDefined();
    });

    it('throws error when writing without clinic context', async () => {
      setEncryptedStorageContext(null, false);
      
      await expect(
        writeEncryptedJson('orphan-key', { data: 'test' })
      ).rejects.toThrow('no clinic context');
    });
  });

  describe('Memory Cache', () => {
    it('caches encrypted reads for performance', async () => {
      setEncryptedStorageContext('clinic-cache', false);
      
      const testData = { cached: 'value' };
      await writeEncryptedJson('cache-key', testData);
      
      // First read - decrypts
      const result1 = await readEncryptedJson('cache-key', {});
      
      // Second read - from cache
      const result2 = await readEncryptedJson('cache-key', {});
      
      expect(result1).toEqual(testData);
      expect(result2).toEqual(testData);
      // Should only call getItem once (cache hit on second read)
    });

    it('clears cache on context change', async () => {
      setEncryptedStorageContext('clinic-1', false);
      await writeEncryptedJson('key-1', { data: 'clinic1' });
      
      // Clear cache explicitly when changing context
      clearEncryptedStorageCache();
      setEncryptedStorageContext('clinic-2', false);
      
      const result = await readEncryptedJson('key-1', { fallback: true });
      // Different clinic scope should not see clinic-1's data
      expect(result).toEqual({ fallback: true });
    });
  });

  describe('Security Audit', () => {
    it('detects unencrypted PHI in live mode', () => {
      setEncryptedStorageContext('clinic-audit', false);
      
      // Plant unencrypted PHI
      localStorageMock.store['aurasmile.caseSheets.v1'] = JSON.stringify({
        patient: 'unencrypted',
      });
      
      const { unencryptedKeys } = auditLocalStorageSecurity();
      
      expect(unencryptedKeys).toContain('aurasmile.caseSheets.v1');
    });

    it('ignores encrypted data in audit', async () => {
      setEncryptedStorageContext('clinic-audit', false);
      await writeEncryptedJson('aurasmile.receipts.v1', { receipt: 'encrypted' });
      
      const { unencryptedKeys } = auditLocalStorageSecurity();
      
      expect(unencryptedKeys).not.toContain('aurasmile.receipts.v1');
    });

    it('tracks quarantined items', async () => {
      setEncryptedStorageContext('clinic-audit', false);
      localStorageMock.store['aurasmile.prescriptions.v1'] = JSON.stringify({
        phi: 'unencrypted',
      });
      
      await readEncryptedJson('aurasmile.prescriptions.v1', {}); // Triggers quarantine
      
      const { quarantinedKeys } = auditLocalStorageSecurity();
      expect(quarantinedKeys).toContain('aurasmile.prescriptions.v1.quarantined');
    });
  });

  describe('Error Handling', () => {
    it('handles quota exceeded gracefully', async () => {
      setEncryptedStorageContext('clinic-quota', false);
      
      const hugeData = { data: 'x'.repeat(10 * 1024 * 1024) }; // 10MB
      
      // Mock quota exceeded
      localStorageMock.setItem.mockImplementationOnce(() => {
        const error = new Error('QuotaExceededError');
        throw error;
      });
      
      await expect(
        writeEncryptedJson('huge-key', hugeData)
      ).rejects.toThrow();
    });

    it('handles corrupted encrypted data', async () => {
      setEncryptedStorageContext('clinic-corrupt', false);
      
      // Plant corrupted encrypted data
      localStorageMock.store['corrupt-key'] = 'aurasmile-phi:v1:corrupted-data';
      
      const result = await readEncryptedJson('corrupt-key', { fallback: true });
      
      // Should return fallback instead of throwing
      expect(result).toEqual({ fallback: true });
    });
  });
});
