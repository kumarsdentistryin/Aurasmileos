/**
 * Server-side prescription safety checks.
 *
 * The prescribing screen can warn, but only the API decides what is saved: a
 * request that arrives without the screen (mobile, AI action, script) gets the
 * same checks. An allergy clash is refused unless the doctor gives a reason.
 */

export const ALLOWED_ROUTES = [
  'oral',
  'sublingual',
  'buccal',
  'topical',
  'gingival',
  'intralesional',
  'intramuscular',
  'intravenous',
  'subcutaneous',
  'inhalation',
  'nasal',
  'ophthalmic',
  'otic',
  'rectal',
] as const

export interface MedicationRow {
  medicationId?: string | null
  medicationName?: string | null
  dosage?: string | null
  frequency?: string | null
  duration?: string | null
  route?: string | null
  timing?: string | null
  quantity?: number | null
  instructions?: string | null
}

export interface AllergyText {
  drugAllergies?: string | null
  foodAllergies?: string | null
  materialAllergies?: string | null
}

export interface SafetyProblem {
  row: number
  field: string
  message: string
}

export interface SafetyConflict {
  row: number
  medication: string
  allergen: string
  source: 'allergy' | 'contraindication'
  message: string
}

const MAX_TEXT = 200

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * Validate the fields of every medication row. A row that cannot be saved is
 * reported, never dropped silently: the caller gets one problem per bad field.
 */
export function validateMedicationRows(rows: MedicationRow[]): SafetyProblem[] {
  const problems: SafetyProblem[] = []

  rows.forEach((row, index) => {
    const name = text(row.medicationName)
    const dosage = text(row.dosage)
    const frequency = text(row.frequency)
    const duration = text(row.duration)
    const route = text(row.route) || 'Oral'

    if (!name) {
      problems.push({ row: index, field: 'medicationName', message: 'Medication name is required' })
    } else if (name.length > MAX_TEXT) {
      problems.push({ row: index, field: 'medicationName', message: 'Medication name is too long' })
    }

    if (!dosage) {
      problems.push({ row: index, field: 'dosage', message: 'Dosage is required' })
    } else if (dosage.length > 100 || !/\d/.test(dosage)) {
      problems.push({
        row: index,
        field: 'dosage',
        message: 'Dosage must state an amount, for example "500 mg"',
      })
    }

    if (!frequency) {
      problems.push({ row: index, field: 'frequency', message: 'Frequency is required' })
    } else if (frequency.length > 100) {
      problems.push({ row: index, field: 'frequency', message: 'Frequency is too long' })
    }

    if (!duration) {
      problems.push({ row: index, field: 'duration', message: 'Duration is required' })
    } else if (duration.length > 100 || !/\d/.test(duration)) {
      problems.push({
        row: index,
        field: 'duration',
        message: 'Duration must state a length, for example "5 days"',
      })
    }

    if (!ALLOWED_ROUTES.includes(route.toLowerCase() as (typeof ALLOWED_ROUTES)[number])) {
      problems.push({
        row: index,
        field: 'route',
        message: `Route must be one of: ${ALLOWED_ROUTES.join(', ')}`,
      })
    }

    if (row.quantity !== undefined && row.quantity !== null) {
      const quantity = Number(row.quantity)
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10_000) {
        problems.push({
          row: index,
          field: 'quantity',
          message: 'Quantity must be a whole number from 1 to 10000',
        })
      }
    }
  })

  return problems
}

/**
 * Drugs that share an allergy family. Text matching alone misses the common
 * case (a penicillin allergy versus Amoxicillin); this is a safety net, not a
 * formulary, so the doctor still sees the reason and must confirm.
 */
const ALLERGY_FAMILIES: string[][] = [
  [
    'penicillin',
    'amoxicillin',
    'amoxycillin',
    'ampicillin',
    'co-amoxiclav',
    'augmentin',
    'cloxacillin',
    'flucloxacillin',
    'piperacillin',
  ],
  ['cephalosporin', 'cephalexin', 'cefixime', 'ceftriaxone', 'cefuroxime', 'cefazolin'],
  ['nsaid', 'ibuprofen', 'aspirin', 'diclofenac', 'naproxen', 'aceclofenac', 'ketorolac', 'nimesulide'],
  ['sulfa', 'sulfonamide', 'sulfamethoxazole', 'cotrimoxazole', 'sulfadiazine'],
  ['tetracycline', 'doxycycline', 'minocycline'],
]

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function matchesTerm(haystack: string, term: string): boolean {
  if (!haystack || !term) return false
  const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(term)}(?:$|[^a-z0-9])`, 'i')
  return re.test(haystack)
}

function inSameAllergyFamily(term: string, drugName: string): boolean {
  const family = ALLERGY_FAMILIES.find((group) =>
    group.some((member) => matchesTerm(term, member) || matchesTerm(member, term))
  )
  if (!family) return false
  return family.some((member) => matchesTerm(drugName, member))
}

/** Split free-text allergy notes into searchable terms ("Penicillin, Sulfa"). */
export function allergyTerms(allergies: AllergyText | null | undefined): string[] {
  if (!allergies) return []
  const raw = [allergies.drugAllergies, allergies.foodAllergies, allergies.materialAllergies]
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    .join(',')

  return raw
    .split(/[,;\n/]+/)
    .map((term) => term.trim().toLowerCase())
    .filter((term) => term.length >= 3)
}

/**
 * Compare the prescription against the patient's recorded allergies and each
 * medication's contraindication text.
 */
export function findAllergyConflicts(
  rows: MedicationRow[],
  allergies: AllergyText | null | undefined,
  knownMedications: { id: string; name: string; genericName?: string | null; contraindications?: string | null }[]
): SafetyConflict[] {
  const terms = allergyTerms(allergies)
  const conflicts: SafetyConflict[] = []

  rows.forEach((row, index) => {
    const name = text(row.medicationName).toLowerCase()
    if (!name) return

    const record = row.medicationId
      ? knownMedications.find((medication) => medication.id === row.medicationId)
      : undefined
    const generic = text(record?.genericName).toLowerCase()
    const contraindications = text(record?.contraindications).toLowerCase()

    for (const term of terms) {
      if (
        matchesTerm(name, term) ||
        (name.length >= 3 && matchesTerm(term, name)) ||
        (generic && (matchesTerm(generic, term) || inSameAllergyFamily(term, generic))) ||
        inSameAllergyFamily(term, name)
      ) {
        conflicts.push({
          row: index,
          medication: text(row.medicationName),
          allergen: term,
          source: 'allergy',
          message: `${text(row.medicationName)} matches the recorded allergy "${term}"`,
        })
        continue
      }

      if (contraindications && matchesTerm(contraindications, term)) {
        conflicts.push({
          row: index,
          medication: text(row.medicationName),
          allergen: term,
          source: 'contraindication',
          message: `${text(row.medicationName)} is contraindicated for the recorded allergy "${term}"`,
        })
      }
    }
  })

  return conflicts
}
