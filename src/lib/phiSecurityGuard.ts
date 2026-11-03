/**
 * PHI Security Guard - Initialization and Monitoring
 * 
 * This module enforces encryption policies on app boot and monitors
 * for security violations during runtime.
 */

import {
  setEncryptedStorageContext,
  auditLocalStorageSecurity,
  migrateAllPlaintextToEncrypted,
  isEncryptionEnabled,
} from './encryptedStorage';
import { setClinicalPersistenceContext } from './clinicalPersistence';
import { setDuesStorageContext } from './duesRepository';
import { setInventoryStorageContext } from './inventoryPersistence';
import { setConsultantPayoutStorageContext } from './consultantPayoutRepository';
import { setLabOrderStorageContext } from './labOrderRepository';
import { setConsultantScheduleStorageContext } from './consultantSchedule';

export type SecurityStatus = {
  mode: 'demo' | 'live';
  encryptionEnabled: boolean;
  unencryptedPhi: string[];
  quarantinedPhi: string[];
  migrationRequired: boolean;
};

/**
 * Initialize PHI security context on session start
 * Call this when clinic session is established
 */
export async function initializePhiSecurity(
  clinicDbId: string | null,
  isDemo: boolean
): Promise<SecurityStatus> {
  // Set context for all encrypted storage consumers
  setEncryptedStorageContext(clinicDbId, isDemo);
  setClinicalPersistenceContext(clinicDbId, isDemo);
  setDuesStorageContext(clinicDbId, isDemo);
  setInventoryStorageContext(clinicDbId, isDemo);
  setConsultantPayoutStorageContext(clinicDbId, isDemo);
  setLabOrderStorageContext(clinicDbId, isDemo);
  setConsultantScheduleStorageContext(clinicDbId, isDemo);

  // In demo mode, no further checks needed
  if (isDemo || !clinicDbId) {
    return {
      mode: 'demo',
      encryptionEnabled: false,
      unencryptedPhi: [],
      quarantinedPhi: [],
      migrationRequired: false,
    };
  }

  // In live mode, audit existing storage
  const { unencryptedKeys, quarantinedKeys } = auditLocalStorageSecurity();

  // Log security status
  console.log('[AuraSmile PHI Security]', {
    mode: 'live',
    clinic: clinicDbId.slice(0, 8) + '...',
    encryptionEnabled: isEncryptionEnabled(),
    unencryptedCount: unencryptedKeys.length,
    quarantinedCount: quarantinedKeys.length,
  });

  // If unencrypted PHI found, quarantine it
  if (unencryptedKeys.length > 0) {
    console.error(
      '[AuraSmile PHI Security] CRITICAL: Unencrypted PHI detected:',
      unencryptedKeys
    );

    // Attempt automatic migration
    const { migrated, failed } = await migrateAllPlaintextToEncrypted();

    if (migrated.length > 0) {
      console.log('[AuraSmile PHI Security] Migrated to encrypted:', migrated);
    }

    if (failed.length > 0) {
      console.error(
        '[AuraSmile PHI Security] Migration failed for:',
        failed
      );
    }
  }

  return {
    mode: 'live',
    encryptionEnabled: isEncryptionEnabled(),
    unencryptedPhi: unencryptedKeys,
    quarantinedPhi: quarantinedKeys,
    migrationRequired: unencryptedKeys.length > 0,
  };
}

/**
 * Runtime security monitor - call periodically to detect violations
 */
export function monitorPhiSecurity(): void {
  if (!isEncryptionEnabled()) {
    return; // Not in live mode, skip monitoring
  }

  const { unencryptedKeys } = auditLocalStorageSecurity();

  if (unencryptedKeys.length > 0) {
    // This is a critical security violation
    console.error(
      '[AuraSmile PHI Security] RUNTIME VIOLATION: Unencrypted PHI detected:',
      unencryptedKeys
    );

    // In a production app, this would:
    // 1. Alert security team
    // 2. Log to SIEM
    // 3. Potentially lock the session
  }
}

/**
 * Verify encryption is working correctly
 * Call this in development/staging to test encryption
 */
export async function verifyEncryptionRoundTrip(): Promise<boolean> {
  if (!isEncryptionEnabled()) {
    console.warn('[AuraSmile PHI Security] Encryption not enabled - verification skipped');
    return false;
  }

  try {
    const { writeEncryptedJson, readEncryptedJson, removeEncryptedItem } = await import(
      './encryptedStorage'
    );

    const testData = {
      test: true,
      timestamp: new Date().toISOString(),
      phi: 'test-phi-data',
    };

    const testKey = 'aurasmile.encryption-test.v1';

    await writeEncryptedJson(testKey, testData);
    const retrieved = await readEncryptedJson<{ test: boolean; phi: string; timestamp: string }>(testKey, { test: false, phi: '', timestamp: '' });
    removeEncryptedItem(testKey);

    const success = retrieved?.test === true && retrieved.phi === 'test-phi-data';

    if (success) {
      console.log('[AuraSmile PHI Security] ✓ Encryption verification passed');
    } else {
      console.error('[AuraSmile PHI Security] ✗ Encryption verification failed');
    }

    return success;
  } catch (err) {
    console.error('[AuraSmile PHI Security] Encryption verification error:', err);
    return false;
  }
}

/**
 * Get security status for UI display
 */
export function getSecurityStatus(): {
  mode: 'demo' | 'live';
  encrypted: boolean;
  status: 'secure' | 'warning' | 'error';
} {
  const encrypted = isEncryptionEnabled();

  return {
    mode: encrypted ? 'live' : 'demo',
    encrypted,
    status: encrypted ? 'secure' : 'warning',
  };
}
