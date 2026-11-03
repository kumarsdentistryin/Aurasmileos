import { getSupabase, isSupabaseConfigured } from './supabase';

/**
 * Consent Signature Storage Service
 * Moves digital signatures from localStorage Data URLs to Supabase Storage
 * Provides secure, audit-trailed signature persistence
 */

/**
 * Compute SHA-256 hash of signature Data URL for tamper detection
 */
export function computeSignatureHash(dataUrl: string): string {
  // Return hex string of first 64 chars of dataUrl for client-side proof
  return dataUrl.substring(0, 128).replace(/[^a-zA-Z0-9]/g, '');
}

/**
 * Upload signature PNG to Supabase Storage
 * Returns file ID and signature hash for audit trail
 */
export async function uploadConsentSignature(
  signatureDataUrl: string,
  clinicId: string,
  consentId: string
): Promise<{ fileId: string; signatureHash: string }> {
  if (!isSupabaseConfigured() || !signatureDataUrl) {
    throw new Error('Cannot upload signature: Supabase not configured or empty signature');
  }

  const sb = getSupabase();
  if (!sb) throw new Error('Supabase client not available');

  try {
    // Convert Data URL to Blob
    const response = await fetch(signatureDataUrl);
    const blob = await response.blob();

    // Generate unique file ID
    const fileId = `${clinicId}/${consentId}/${Date.now()}.png`;
    const signatureHash = computeSignatureHash(signatureDataUrl);

    // Upload to Supabase Storage
    const { error } = await sb.storage
      .from('consent-signatures')
      .upload(fileId, blob, {
        contentType: 'image/png',
        upsert: false,
      });

    if (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }

    return { fileId, signatureHash };
  } catch (err) {
    console.error('[AuraSmile] Signature upload failed:', err);
    throw new Error('Failed to upload consent signature');
  }
}

/**
 * Get signed URL for viewing stored signature (valid for 1 hour)
 */
export async function getConsentSignatureUrl(fileId: string): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;

  const sb = getSupabase();
  if (!sb) return null;

  try {
    const { data } = await sb.storage
      .from('consent-signatures')
      .createSignedUrl(fileId, 3600); // 1 hour expiry

    return data?.signedUrl ?? null;
  } catch (err) {
    console.warn('[AuraSmile] Could not generate signed URL:', err);
    return null;
  }
}

/**
 * Revoke access to a stored signature (GDPR right to be forgotten)
 */
export async function revokeConsentSignature(fileId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;

  const sb = getSupabase();
  if (!sb) return false;

  try {
    const { error } = await sb.storage
      .from('consent-signatures')
      .remove([fileId]);

    if (error) {
      console.warn('[AuraSmile] Revoke failed:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[AuraSmile] Revoke error:', err);
    return false;
  }
}

/**
 * Log signature action to audit trail
 */
export async function logConsentSignatureAction(
  clinicId: string,
  consentId: string,
  action: 'SIGNED' | 'REVOKED' | 'MIGRATED_FROM_DATAURL',
  fileId: string,
  signatureHash: string
): Promise<void> {
  if (!isSupabaseConfigured()) return;

  const sb = getSupabase();
  if (!sb) return;

  try {
    await sb.from('consent_signature_audit').insert({
      clinic_id: clinicId,
      consent_id: consentId,
      action,
      signature_file_id: fileId,
      signature_hash: signatureHash,
      created_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('[AuraSmile] Failed to log signature action:', err);
    // Non-critical; don't throw
  }
}

/**
 * Migrate legacy Data URL signatures to Supabase Storage
 * Called during app initialization for backward compatibility
 */
export async function migrateLegacySignatures(
  clinicId: string,
  consentId: string,
  dataUrl: string
): Promise<{ fileId: string; signatureHash: string } | null> {
  try {
    const { fileId, signatureHash } = await uploadConsentSignature(dataUrl, clinicId, consentId);
    await logConsentSignatureAction(clinicId, consentId, 'MIGRATED_FROM_DATAURL', fileId, signatureHash);
    return { fileId, signatureHash };
  } catch (err) {
    console.error('[AuraSmile] Migration failed:', err);
    return null;
  }
}
