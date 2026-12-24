/**
 * Build a Prisma `where` fragment for patient search.
 *
 * A full-name search such as "Karthik Sharma" must not be compared with the
 * firstName or lastName column as one phrase. Every token has to match at
 * least one searchable field, which also makes "Sharma Karthik" work.
 */
export function patientSearchWhere(search: string) {
  const tokens = search.trim().split(/\s+/).filter(Boolean).slice(0, 6)
  if (tokens.length === 0) return {}

  return {
    AND: tokens.map((token) => ({
      OR: [
        { patientId: { contains: token, mode: 'insensitive' as const } },
        { firstName: { contains: token, mode: 'insensitive' as const } },
        { lastName: { contains: token, mode: 'insensitive' as const } },
        { phone: { contains: token } },
        { email: { contains: token, mode: 'insensitive' as const } },
      ],
    })),
  }
}

export function nestedPatientSearchWhere(search: string) {
  const tokens = search.trim().split(/\s+/).filter(Boolean).slice(0, 6)
  if (tokens.length === 0) return {}

  return {
    AND: tokens.map((token) => ({
      OR: [
        { patient: { patientId: { contains: token, mode: 'insensitive' as const } } },
        { patient: { firstName: { contains: token, mode: 'insensitive' as const } } },
        { patient: { lastName: { contains: token, mode: 'insensitive' as const } } },
        { patient: { phone: { contains: token } } },
      ],
    })),
  }
}
