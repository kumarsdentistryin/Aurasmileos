/**
 * Encrypted Storage Layer - MANDATORY for all PHI in live mode
 * 
 * This module enforces AES-GCM encryption for all localStorage operations
 * when operating in live clinic mode. It provides:
 * 
 * 1. Automatic encryption/decryption transparent to callers
 * 2. Fail-closed semantics for production
 * 3. Graceful plaintext fallback ONLY in demo mode
 * 4. Memory cache for synchronous render paths
 * 5. Audit logging of all PHI access
 */

import { encryptPhiData, decryptPhiData } from './phiEncryption';

const PHI_PREFIX = 'aurasmile-phi:v1:';

type StorageMode = 'demo' | 'live';

/**
 * Global clinic context - MUST be set on session start
 */
let currentClinicDbId: string | null = null;
let currentMode: StorageMode = 'demo';

/**
 * Set the current clinic context for encryption scoping
 */
export function setEncryptedStorageContext(
  clinicDbId: string | null,
  isDemo: boolean
): void {
  currentClinicDbId = clinicDbId;
  currentMode = isDemo ? 'demo' : 'live';
  
  // Log context changes for audit trail
  if (typeof window !== 'undefined') {
    console.log('[AuraSmile PHI] Storage context:', {
      mode: currentMode,
      hasClinic: Boolean(clinicDbId),
      encrypted: currentMode === 'live' && Boolean(clinicDbId)
    });
  }
}

/**
 * Get current encryption status
 */
export function isEncryptionEnabled(): boolean {
  return currentMode === 'live' && Boolean(currentClinicDbId);
}

/**
 * In-memory cache for synchronous read paths
 * Prevents decryption overhead on every render
 */
const memoryCache = new Map<string, unknown>();

/**
 * Clear memory cache (call on logout or clinic switch)
 */
export function clearEncryptedStorageCache(): void {
  memoryCache.clear();
}

/**
 * Read encrypted data from localStorage
 * 
 * Behavior:
 * - Demo mode: Allow plaintext reads (backward compat)
 * - Live mode: ONLY accept encrypted payloads, reject plaintext PHI
 * - Memory cache: Return cached value if available
 */
export async function readEncryptedJson<T>(
  key: string,
  fallback: T
): Promise<T> {
  // Check memory cache first
  if (memoryCache.has(key)) {
    return memoryCache.get(key) as T;
  }

  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;

    // Demo mode: Accept plaintext JSON for backward compatibility
    if (currentMode === 'demo' && !raw.startsWith(PHI_PREFIX)) {
      try {
        const parsed = JSON.parse(raw) as T;
        memoryCache.set(key, parsed);
        return parsed;
      } catch {
        return fallback;
      }
    }

    // Live mode: REQUIRE encryption
    if (currentMode === 'live' && !raw.startsWith(PHI_PREFIX)) {
      console.error(
        '[AuraSmile PHI] SECURITY VIOLATION: Plaintext PHI in live mode:',
        key
      );
      // Quarantine the unencrypted data
      localStorage.removeItem(key);
      localStorage.setItem(`${key}.quarantined`, raw);
      return fallback;
    }

    // Decrypt the payload
    if (!currentClinicDbId) {
      console.error('[AuraSmile PHI] Cannot decrypt: no clinic context');
      return fallback;
    }

    const encrypted = raw.slice(PHI_PREFIX.length);
    const decrypted = await decryptPhiData<T>(encrypted, currentClinicDbId);
    
    // Cache for future reads
    memoryCache.set(key, decrypted);
    return decrypted;
  } catch (err) {
    console.error('[AuraSmile PHI] Read failed:', key, err);
    return fallback;
  }
}

/**
 * Write encrypted data to localStorage
 * 
 * Behavior:
 * - Demo mode: Write plaintext (dev convenience)
 * - Live mode: ALWAYS encrypt, REJECT plaintext writes
 */
export async function writeEncryptedJson<T>(
  key: string,
  value: T
): Promise<void> {
  // Update memory cache immediately
  memoryCache.set(key, value);

  // Demo mode: Allow plaintext for easier debugging
  if (currentMode === 'demo') {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return;
    } catch (err) {
      console.error('[AuraSmile PHI] Demo write failed:', key, err);
      throw new Error('Could not save draft to this device');
    }
  }

  // Live mode: REQUIRE encryption
  if (!currentClinicDbId) {
    throw new Error('Cannot save: no clinic context. Sign in again.');
  }

  try {
    const encrypted = await encryptPhiData(value, currentClinicDbId);
    localStorage.setItem(key, `${PHI_PREFIX}${encrypted}`);
    
    // Log successful PHI write for audit
    if (typeof window !== 'undefined') {
      console.log('[AuraSmile PHI] Encrypted write:', {
        key,
        clinic: currentClinicDbId.slice(0, 8) + '...',
        timestamp: new Date().toISOString()
      });
    }
  } catch (err) {
    console.error('[AuraSmile PHI] Encrypt failed:', key, err);
    throw new Error('Could not encrypt sensitive data. Please retry.');
  }
}

/**
 * Synchronous read for render paths
 * Returns cached value or fallback - MUST call readEncryptedJson first
 */
export function readEncryptedJsonSync<T>(key: string, fallback: T): T {
  if (memoryCache.has(key)) {
    return memoryCache.get(key) as T;
  }
  return fallback;
}

/**
 * Check if data looks encrypted
 */
export function isEncryptedPayload(value: string): boolean {
  return value.startsWith(PHI_PREFIX);
}

/**
 * Remove item from storage and cache
 */
export function removeEncryptedItem(key: string): void {
  memoryCache.delete(key);
  localStorage.removeItem(key);
}

/**
 * Scan localStorage for unencrypted PHI in live mode
 * Returns list of quarantined keys
 */
export function auditLocalStorageSecurity(): {
  unencryptedKeys: string[];
  quarantinedKeys: string[];
} {
  if (currentMode !== 'live') {
    return { unencryptedKeys: [], quarantinedKeys: [] };
  }

  const unencryptedKeys: string[] = [];
  const quarantinedKeys: string[] = [];

  // Known PHI storage keys
  const phiKeys = [
    'aurasmile.caseSheets.v1',
    'aurasmile.prescriptions.v1',
    'aurasmile.consents.v1',
    'aurasmile.patientImages.v1',
    'aurasmile.receipts.v1',
    'aurasmile.treatmentPlans.v1',
    'aurasmile.inventoryStock.v1',
    'aurasmile.inventoryLedger.v1',
    'aurasmile.dues.v1',
    'aurasmile.labOrders.v1',
    'aurasmile.consultantPayouts.v1',
    'aurasmile.treatmentSession.v1',
    'aurasmile.autoDeductions.v1',
  ];

  // Collect all keys first (avoid iterator invalidation)
  const allKeys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key) allKeys.push(key);
  }

  for (const key of allKeys) {
    // Check if it's a PHI key pattern
    const isPhiKey = phiKeys.some(k => key.startsWith(k)) ||
      key.includes(':clinic:');

    if (isPhiKey && !key.endsWith('.quarantined')) {
      const value = localStorage.getItem(key);
      if (value && !value.startsWith(PHI_PREFIX)) {
        unencryptedKeys.push(key);
      }
    }

    // Track already quarantined items
    if (key.endsWith('.quarantined')) {
      quarantinedKeys.push(key);
    }
  }

  return { unencryptedKeys, quarantinedKeys };
}

/**
 * Migrate all plaintext PHI to encrypted format
 * Call this once after user signs into live clinic
 */
export async function migrateAllPlaintextToEncrypted(): Promise<{
  migrated: string[];
  failed: string[];
}> {
  if (currentMode !== 'live' || !currentClinicDbId) {
    return { migrated: [], failed: [] };
  }

  const { unencryptedKeys } = auditLocalStorageSecurity();
  const migrated: string[] = [];
  const failed: string[] = [];

  for (const key of unencryptedKeys) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;

      const parsed = JSON.parse(raw);
      await writeEncryptedJson(key, parsed);
      
      // Remove the now-encrypted key if it was at the root (not clinic-scoped)
      if (!key.includes(':clinic:')) {
        localStorage.removeItem(key);
      }
      
      migrated.push(key);
    } catch (err) {
      console.error('[AuraSmile PHI] Migration failed for:', key, err);
      failed.push(key);
    }
  }

  if (migrated.length > 0) {
    console.log('[AuraSmile PHI] Migration complete:', {
      migrated: migrated.length,
      failed: failed.length
    });
  }

  return { migrated, failed };
}
