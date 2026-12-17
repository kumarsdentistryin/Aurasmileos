import { z } from 'zod'

const optionalText = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .nullable()
  .transform((value) => value || null)

const optionalBoolean = z.boolean().optional().default(false)

/**
 * Allowlist for patient medical-history writes. Never pass a request body
 * directly to Prisma: unknown fields and invalid enum values should become a
 * clear 400, not a generic 500 or silently stored clinical data.
 */
export const medicalHistorySchema = z
  .object({
    hasAllergies: optionalBoolean,
    drugAllergies: optionalText,
    foodAllergies: optionalText,
    materialAllergies: optionalText,
    hasDiabetes: optionalBoolean,
    diabetesType: optionalText,
    hasHypertension: optionalBoolean,
    hasHeartDisease: optionalBoolean,
    heartCondition: optionalText,
    hasBleedingDisorder: optionalBoolean,
    hasAsthma: optionalBoolean,
    hasThyroid: optionalBoolean,
    thyroidType: optionalText,
    hasHepatitis: optionalBoolean,
    hepatitisType: optionalText,
    hasHiv: optionalBoolean,
    hasEpilepsy: optionalBoolean,
    isPregnant: optionalBoolean,
    pregnancyWeeks: z.number().int().min(0).max(45).optional().nullable(),
    otherConditions: optionalText,
    currentMedications: optionalText,
    previousDentalWork: optionalText,
    lastDentalVisit: z
      .string()
      .optional()
      .nullable()
      .transform((value) => (value ? new Date(value) : null))
      .refine(
        (value) => !value || !Number.isNaN(value.getTime()),
        'Enter a valid last dental visit date'
      ),
    dentalAnxietyLevel: z.number().int().min(0).max(10).optional().nullable(),
    familyDentalHistory: optionalText,
    smokingStatus: z.enum(['NEVER', 'FORMER', 'CURRENT', 'OCCASIONAL']).optional(),
    alcoholConsumption: z.enum(['NEVER', 'OCCASIONAL', 'MODERATE', 'HEAVY']).optional(),
    tobaccoChewing: optionalBoolean,
    additionalNotes: optionalText,
  })
  .strict()
  .transform((history) => ({
    ...history,
    // If allergy details were typed, the warning flag must be on even if the
    // checkbox was missed.
    hasAllergies:
      history.hasAllergies ||
      Boolean(history.drugAllergies || history.foodAllergies || history.materialAllergies),
  }))

export type MedicalHistoryInput = z.infer<typeof medicalHistorySchema>

export function allergySummary(
  history?: {
    hasAllergies?: boolean | null
    drugAllergies?: string | null
    foodAllergies?: string | null
    materialAllergies?: string | null
  } | null
): string | null {
  if (!history) return null
  const parts = [history.drugAllergies, history.foodAllergies, history.materialAllergies]
    .map((value) => value?.trim())
    .filter(Boolean)
  if (parts.length) return parts.join('; ')
  return history.hasAllergies ? 'Allergy recorded — check medical history' : null
}
