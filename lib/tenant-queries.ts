import { NextResponse } from 'next/server'

/**
 * Load one clinic-owned row. Callers pass a Prisma findFirst that includes
 * `where: { id, hospitalId }`. A missing row and a row from another clinic
 * both return 404 so ids cannot be used to probe other tenants.
 */
export async function findInClinic<T>(
  load: () => Promise<T | null>,
  notFoundMessage = 'Not found'
): Promise<{ ok: true; record: T } | { ok: false; response: NextResponse }> {
  const record = await load()
  if (!record) {
    return {
      ok: false,
      response: NextResponse.json({ error: notFoundMessage }, { status: 404 }),
    }
  }
  return { ok: true, record }
}

export function clinicIdWhere(id: string, hospitalId: string) {
  return { id, hospitalId }
}
