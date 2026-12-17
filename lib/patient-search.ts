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
        { patientId: { contains: token } },
        { firstName: { contains: token } },
        { lastName: { contains: token } },
        { phone: { contains: token } },
        { email: { contains: token } },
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
        { patient: { patientId: { contains: token } } },
        { patient: { firstName: { contains: token } } },
        { patient: { lastName: { contains: token } } },
        { patient: { phone: { contains: token } } },
      ],
    })),
  }
}
