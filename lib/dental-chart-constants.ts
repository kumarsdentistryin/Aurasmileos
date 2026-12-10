export const PERMANENT_TOOTH_NUMBERS = [
  11, 12, 13, 14, 15, 16, 17, 18,
  21, 22, 23, 24, 25, 26, 27, 28,
  31, 32, 33, 34, 35, 36, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48,
] as const

export const DECIDUOUS_TOOTH_NUMBERS = [
  51, 52, 53, 54, 55,
  61, 62, 63, 64, 65,
  71, 72, 73, 74, 75,
  81, 82, 83, 84, 85,
] as const

export const ALL_FDI_TOOTH_NUMBERS: number[] = [
  ...PERMANENT_TOOTH_NUMBERS,
  ...DECIDUOUS_TOOTH_NUMBERS,
]

export const ANTERIOR_TOOTH_NUMBERS = new Set<number>([
  11, 12, 13, 21, 22, 23, 31, 32, 33, 41, 42, 43,
  51, 52, 53, 61, 62, 63, 71, 72, 73, 81, 82, 83,
])

/** Exact match to prisma/schema.prisma enum ToothCondition */
export const VALID_TOOTH_CONDITIONS = [
  'HEALTHY',
  'CARIES',
  'FILLED',
  'CROWN',
  'BRIDGE',
  'IMPLANT',
  'ROOT_CANAL',
  'EXTRACTION',
  'MISSING',
  'FRACTURED',
  'SENSITIVE',
  'MOBILITY',
  'ABSCESS',
  'PERIODONTAL',
] as const

export type ValidToothCondition = (typeof VALID_TOOTH_CONDITIONS)[number]

export const VALID_SEVERITIES = ['MILD', 'MODERATE', 'SEVERE'] as const

export function isAnteriorTooth(toothNumber: number): boolean {
  return ANTERIOR_TOOTH_NUMBERS.has(toothNumber)
}

export function getAllowedSurfacesForTooth(toothNumber: number): string[] {
  const isUpper =
    (toothNumber >= 11 && toothNumber <= 28) || (toothNumber >= 51 && toothNumber <= 65)
  const lingualCode = isUpper ? 'P' : 'L'
  if (isAnteriorTooth(toothNumber)) {
    return ['M', 'D', 'I', 'F', lingualCode]
  }
  return ['M', 'D', 'O', 'B', lingualCode]
}
