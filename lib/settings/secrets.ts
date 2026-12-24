import { encrypt, decrypt } from '@/lib/encryption'

/**
 * Helpers for settings that hold a secret (SMTP password, SMS API key,
 * gateway webhook secret). Secrets are stored AES-256-GCM encrypted, the same
 * way gateway credentials are, and are masked when read back.
 *
 * Old rows written before encryption existed are plain text. Those are read
 * as-is so existing clinics keep sending mail; the next save encrypts them.
 */

export const MASK_PREFIX = '****'

/** Values the client sends back unchanged, i.e. `****abcd`. */
export function isMaskedValue(value: unknown): boolean {
  return typeof value === 'string' && value.startsWith(MASK_PREFIX)
}

/** Our ciphertext format: iv:ciphertext:tag, all hex. */
const CIPHERTEXT_PATTERN = /^[0-9a-f]{24}:[0-9a-f]*:[0-9a-f]{32}$/i

export function isCiphertext(value: unknown): boolean {
  return typeof value === 'string' && CIPHERTEXT_PATTERN.test(value)
}

export function encryptSecret(value: string): string {
  return encrypt(value)
}

/** Decrypt a stored secret; plain-text (legacy) values come back unchanged. */
export function decryptSecret(value: string | null | undefined): string {
  if (!value) return ''
  if (!isCiphertext(value)) return value
  try {
    return decrypt(value)
  } catch {
    // Wrong or rotated ENCRYPTION_KEY: behave as "not configured" rather than
    // sending a ciphertext as a password.
    return ''
  }
}

export function maskSecret(value: string | null | undefined): string | null {
  if (!value) return null
  return `${MASK_PREFIX}${value.slice(-4)}`
}

/**
 * The individual setting keys that hold a secret, plus the legacy JSON blobs
 * (`sms_settings`, `email_settings`) that carry one inside them.
 */
export const SECRET_SETTING_KEYS = new Set([
  'sms.apiKey',
  'sms.authKey',
  'email.smtp.password',
  'sms_settings',
  'email_settings',
])

export function isSecretSettingKey(key: string): boolean {
  return SECRET_SETTING_KEYS.has(key)
}

/** Secret fields inside the JSON setting blobs. */
export const JSON_SECRET_FIELDS: Record<string, string[]> = {
  sms_settings: ['apiKey', 'authKey'],
  email_settings: ['smtp_password'],
}

/**
 * Value to store when a secret arrives from a client. A masked value (the one
 * we handed out on read) means "keep what is stored"; an empty value also
 * leaves the stored secret alone, because the form loads it masked.
 */
export function secretForWrite(
  incoming: string | null | undefined,
  existing: string | null | undefined
): string | null {
  if (!incoming || isMaskedValue(incoming)) return existing ?? null
  return encryptSecret(incoming)
}
