/**
 * PHI Encryption Layer for localStorage
 * Uses Web Crypto API (AES-GCM) for authenticated encryption
 * Generates clinic-scoped encryption key from clinicDbId
 */

/**
 * Derive a 256-bit encryption key from clinic ID
 * This is deterministic: same clinic ID = same key (for cross-device sync)
 */
async function deriveClinicKey(clinicDbId: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`aurasmile-clinic-${clinicDbId}`);
  
  // Use SubtleCrypto PBKDF2 to derive key
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    data,
    { name: 'PBKDF2' },
    false,
    ['deriveBits', 'deriveKey']
  );
  
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode('aurasmile-salt'),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/**
 * Encrypts a JSON value with authenticated encryption (AES-GCM).
 * Returns base64-encoded (iv + ciphertext + authTag).
 */
export async function encryptPhiData<T>(
  data: T,
  clinicDbId: string
): Promise<string> {
  try {
    const key = await deriveClinicKey(clinicDbId);
    const encoder = new TextEncoder();
    const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV
    
    const plaintext = encoder.encode(JSON.stringify(data));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      plaintext
    );
    
    // Combine IV + ciphertext
    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encrypted), iv.length);
    
    return bytesToBase64(combined);
  } catch (err) {
    console.error('[AuraSmile] PHI encryption failed:', err);
    throw new Error('Failed to encrypt sensitive data');
  }
}

/**
 * Decrypts base64-encoded (iv + ciphertext) back to JSON
 */
export async function decryptPhiData<T>(
  encrypted: string,
  clinicDbId: string
): Promise<T> {
  try {
    const key = await deriveClinicKey(clinicDbId);
    
    // Decode base64
    const combined = base64ToBytes(encrypted);
    
    // Extract IV and ciphertext
    const iv = combined.slice(0, 12);
    const ciphertext = combined.slice(12);
    
    // Decrypt
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );
    
    // Parse JSON
    const decoder = new TextDecoder();
    const plaintext = decoder.decode(decrypted);
    return JSON.parse(plaintext) as T;
  } catch (err) {
    console.error('[AuraSmile] PHI decryption failed:', err);
    throw new Error('Failed to decrypt sensitive data');
  }
}

/**
 * Check if a string looks like encrypted PHI (base64 with valid length)
 */
export function looksLikeEncryptedPhi(text: string): boolean {
  try {
    const combined = base64ToBytes(text);
    // Encrypted data should be: IV (12 bytes) + encrypted (variable) + tag (16 bytes)
    // Minimum: 12 + 0 + 16 = 28 bytes
    return combined.length >= 28;
  } catch {
    return false;
  }
}
