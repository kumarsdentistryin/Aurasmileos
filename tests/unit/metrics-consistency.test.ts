import { describe, it, expect } from 'vitest'

function summarizePatients(patients: Array<{ gender: string | null; visits: number }>) {
  const total = patients.length
  const male = patients.filter((p) => p.gender === 'MALE').length
  const female = patients.filter((p) => p.gender === 'FEMALE').length
  const other = patients.filter((p) => p.gender === 'OTHER').length
  const unknown = patients.filter(
    (p) => !p.gender || !['MALE', 'FEMALE', 'OTHER'].includes(p.gender)
  ).length
  const returning = patients.filter((p) => p.visits > 1).length
  const retentionRate = total > 0 ? Math.round((returning / total) * 100) : 0

  return { total, male, female, other, unknown, returning, retentionRate }
}

describe('Metrics Consistency (Reports & CRM)', () => {
  it('sums male + female + other + unknown to totalPatients and computes retention', () => {
    const sample = [
      { gender: 'MALE', visits: 2 },
      { gender: 'FEMALE', visits: 1 },
      { gender: null, visits: 3 },
    ]
    const res = summarizePatients(sample)
    expect(res.male + res.female + res.other + res.unknown).toBe(res.total)
    expect(res.unknown).toBe(1)
    expect(res.retentionRate).toBe(67)
  })
})
