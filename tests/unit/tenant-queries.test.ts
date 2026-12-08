import { describe, expect, it } from 'vitest'
import { clinicIdWhere } from '@/lib/tenant-queries'

describe('clinicIdWhere', () => {
  it('always pairs the id with the clinic', () => {
    expect(clinicIdWhere('pat_1', 'hosp_1')).toEqual({ id: 'pat_1', hospitalId: 'hosp_1' })
  })
})
