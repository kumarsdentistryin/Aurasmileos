type Entry = { value: unknown; expires: number }

const store = new Map<string, Entry>()

/** Short-lived process cache for data that is read on every page and API call. */
export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key)
  if (hit && hit.expires > Date.now()) return hit.value as T
  const value = await load()
  store.set(key, { value, expires: Date.now() + ttlMs })
  return value
}

export function forget(key: string) {
  store.delete(key)
}

export function clearCache() {
  store.clear()
}

export function userFlagsKey(userId: string) {
  return `user-flags:${userId}`
}
