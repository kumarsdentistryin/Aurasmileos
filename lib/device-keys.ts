import { createHash, randomBytes } from 'crypto'

/**
 * Device ingestion keys.
 *
 * A device key is shown once, when it is issued. Only a SHA-256 of it is kept
 * (in `Device.metadata.apiKeyHash`), so reading the database does not reveal a
 * key that can post readings as that device.
 */

export function generateDeviceKey(): string {
  return `dev_${randomBytes(24).toString('hex')}`
}

export function hashDeviceKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

/** The stored hash for a device, from its metadata JSON. */
export function storedDeviceKeyHash(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== 'object') return null
  const value = (metadata as Record<string, unknown>).apiKeyHash
  return typeof value === 'string' && value ? value : null
}
