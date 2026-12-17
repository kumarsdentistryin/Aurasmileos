'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export interface MedicalHistoryFormValue {
  drugAllergies: string
  foodAllergies: string
  materialAllergies: string
  hasDiabetes: boolean
  hasHypertension: boolean
  hasHeartDisease: boolean
  hasBleedingDisorder: boolean
  hasAsthma: boolean
  hasThyroid: boolean
  hasEpilepsy: boolean
  isPregnant: boolean
  otherConditions: string
  currentMedications: string
  previousDentalWork: string
  additionalNotes: string
}

export const emptyMedicalHistory: MedicalHistoryFormValue = {
  drugAllergies: '',
  foodAllergies: '',
  materialAllergies: '',
  hasDiabetes: false,
  hasHypertension: false,
  hasHeartDisease: false,
  hasBleedingDisorder: false,
  hasAsthma: false,
  hasThyroid: false,
  hasEpilepsy: false,
  isPregnant: false,
  otherConditions: '',
  currentMedications: '',
  previousDentalWork: '',
  additionalNotes: '',
}

const conditions: Array<[keyof MedicalHistoryFormValue, string]> = [
  ['hasDiabetes', 'Diabetes'],
  ['hasHypertension', 'High blood pressure'],
  ['hasHeartDisease', 'Heart disease'],
  ['hasBleedingDisorder', 'Bleeding disorder'],
  ['hasAsthma', 'Asthma'],
  ['hasThyroid', 'Thyroid disorder'],
  ['hasEpilepsy', 'Epilepsy / seizures'],
  ['isPregnant', 'Pregnant'],
]

export function MedicalHistoryFields({
  value,
  onChange,
}: {
  value: MedicalHistoryFormValue
  onChange: (value: MedicalHistoryFormValue) => void
}) {
  const set = (field: keyof MedicalHistoryFormValue, fieldValue: string | boolean) =>
    onChange({ ...value, [field]: fieldValue })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Medical history & allergies</CardTitle>
        <CardDescription>
          Ask before treatment or prescriptions. Leave blank only if the patient confirms there is
          nothing to record.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="drugAllergies">Drug allergies</Label>
            <Input
              id="drugAllergies"
              placeholder="e.g. Penicillin — rash"
              value={value.drugAllergies}
              onChange={(e) => set('drugAllergies', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="foodAllergies">Food allergies</Label>
            <Input
              id="foodAllergies"
              value={value.foodAllergies}
              onChange={(e) => set('foodAllergies', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="materialAllergies">Material allergies</Label>
            <Input
              id="materialAllergies"
              placeholder="e.g. Latex"
              value={value.materialAllergies}
              onChange={(e) => set('materialAllergies', e.target.value)}
            />
          </div>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">Medical conditions</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {conditions.map(([field, label]) => (
              <label
                key={field}
                className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
              >
                <input
                  type="checkbox"
                  checked={Boolean(value[field])}
                  onChange={(e) => set(field, e.target.checked)}
                  className="h-4 w-4"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="currentMedications">Current medications</Label>
            <Textarea
              id="currentMedications"
              placeholder="Medicine, dose and frequency"
              value={value.currentMedications}
              onChange={(e) => set('currentMedications', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="otherConditions">Other conditions</Label>
            <Textarea
              id="otherConditions"
              value={value.otherConditions}
              onChange={(e) => set('otherConditions', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="previousDentalWork">Previous dental work</Label>
            <Textarea
              id="previousDentalWork"
              value={value.previousDentalWork}
              onChange={(e) => set('previousDentalWork', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="medicalNotes">Medical notes</Label>
            <Textarea
              id="medicalNotes"
              value={value.additionalNotes}
              onChange={(e) => set('additionalNotes', e.target.value)}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
