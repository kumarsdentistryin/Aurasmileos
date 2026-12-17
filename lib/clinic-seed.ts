import { prisma } from '@/lib/prisma'

export const INDIAN_DENTAL_PROCEDURES = [
  {
    code: 'CONS-01',
    name: 'Dental Consultation & Check-up',
    category: 'PREVENTIVE',
    defaultPrice: 300,
    duration: 20,
  },
  {
    code: 'SCAL-01',
    name: 'Oral Prophylaxis (Scaling & Polishing)',
    category: 'PREVENTIVE',
    defaultPrice: 1000,
    duration: 30,
  },
  {
    code: 'COMP-01',
    name: 'Composite Tooth-Coloured Filling',
    category: 'RESTORATIVE',
    defaultPrice: 1200,
    duration: 30,
  },
  {
    code: 'RCT-01',
    name: 'Root Canal Treatment (Single Visit)',
    category: 'ENDODONTIC',
    defaultPrice: 4500,
    duration: 60,
  },
  {
    code: 'RCT-02',
    name: 'Root Canal Treatment (Multi-Visit)',
    category: 'ENDODONTIC',
    defaultPrice: 5000,
    duration: 45,
  },
  {
    code: 'CRN-PFM',
    name: 'PFM Crown (Porcelain Fused to Metal)',
    category: 'PROSTHODONTIC',
    defaultPrice: 4500,
    duration: 30,
  },
  {
    code: 'CRN-ZIR',
    name: 'Zirconia Crown',
    category: 'PROSTHODONTIC',
    defaultPrice: 8500,
    duration: 30,
  },
  {
    code: 'EXT-01',
    name: 'Simple Tooth Extraction',
    category: 'ORAL_SURGERY',
    defaultPrice: 800,
    duration: 20,
  },
  {
    code: 'EXT-02',
    name: 'Surgical / Wisdom Tooth Extraction',
    category: 'ORAL_SURGERY',
    defaultPrice: 3500,
    duration: 45,
  },
  {
    code: 'XRAY-IOPA',
    name: 'IOPA Digital X-Ray',
    category: 'DIAGNOSTIC',
    defaultPrice: 200,
    duration: 10,
  },
  {
    code: 'XRAY-OPG',
    name: 'OPG Full Mouth X-Ray',
    category: 'DIAGNOSTIC',
    defaultPrice: 600,
    duration: 15,
  },
] as const

export const INDIAN_DENTAL_MEDICATIONS = [
  {
    name: 'Amoxicillin 500mg',
    genericName: 'Amoxicillin',
    dosage: '500mg',
    form: 'CAPSULE',
    frequency: '1-0-1',
    duration: '5 days',
  },
  {
    name: 'Augmentin 625 Duo',
    genericName: 'Amoxicillin + Clavulanic Acid',
    dosage: '625mg',
    form: 'TABLET',
    frequency: '1-0-1',
    duration: '5 days',
  },
  {
    name: 'Metronidazole 400mg',
    genericName: 'Metronidazole',
    dosage: '400mg',
    form: 'TABLET',
    frequency: '1-1-1',
    duration: '5 days',
  },
  {
    name: 'Ibuprofen 400mg',
    genericName: 'Ibuprofen',
    dosage: '400mg',
    form: 'TABLET',
    frequency: '1-0-1',
    duration: '3 days',
  },
  {
    name: 'Ketorolac DT 10mg',
    genericName: 'Ketorolac Tromethamine',
    dosage: '10mg',
    form: 'TABLET',
    frequency: 'SOS',
    duration: '3 days',
  },
  {
    name: 'Paracetamol 650mg',
    genericName: 'Paracetamol',
    dosage: '650mg',
    form: 'TABLET',
    frequency: '1-0-1',
    duration: '3 days',
  },
  {
    name: 'Pantoprazole 40mg',
    genericName: 'Pantoprazole',
    dosage: '40mg',
    form: 'TABLET',
    frequency: '1-0-0 (Before Breakfast)',
    duration: '5 days',
  },
  {
    name: 'Chlorhexidine Mouthwash 0.2%',
    genericName: 'Chlorhexidine Gluconate',
    dosage: '10ml',
    form: 'MOUTHWASH',
    frequency: '1-0-1 (Rinse)',
    duration: '7 days',
  },
] as const

type CatalogueClient = Pick<typeof prisma, 'procedure' | 'medication'>

/**
 * Seed a new clinic's starter procedure and medicine catalogue.
 *
 * Idempotent: procedures rely on their (hospitalId, code) unique constraint,
 * medicines are checked by name because the schema has no equivalent unique
 * constraint yet. Existing clinic-edited entries are never overwritten.
 */
export async function seedIndianDentalCatalogue(
  hospitalId: string,
  client: CatalogueClient = prisma
) {
  await client.procedure.createMany({
    data: INDIAN_DENTAL_PROCEDURES.map((procedure) => ({
      hospitalId,
      code: procedure.code,
      name: procedure.name,
      category: procedure.category as never,
      basePrice: procedure.defaultPrice,
      defaultDuration: procedure.duration,
      isActive: true,
    })),
    skipDuplicates: true,
  })

  const existing = await client.medication.findMany({
    where: { hospitalId, name: { in: INDIAN_DENTAL_MEDICATIONS.map((m) => m.name) } },
    select: { name: true },
  })
  const existingNames = new Set(existing.map((medication) => medication.name))
  const missing = INDIAN_DENTAL_MEDICATIONS.filter(
    (medication) => !existingNames.has(medication.name)
  )

  if (missing.length) {
    await client.medication.createMany({
      data: missing.map((medication) => ({
        hospitalId,
        name: medication.name,
        genericName: medication.genericName,
        category: 'Dental',
        form: medication.form,
        strength: medication.dosage,
        defaultDosage: medication.dosage,
        defaultFrequency: medication.frequency,
        defaultDuration: medication.duration,
        isActive: true,
      })),
    })
  }
}
