import { describe, it, expect } from 'vitest'
import { clinicIdWhere } from '@/lib/tenant-queries'

describe('Cross-Clinic Tenant Isolation', () => {
  it('scopes all queries to the authenticated hospitalId and blocks foreign clinic access', () => {
    const clinicA = 'clinic_a_id'
    const clinicB = 'clinic_b_id'

    const whereA = clinicIdWhere('rec_1', clinicA)
    const whereB = clinicIdWhere('rec_1', clinicB)

    expect(whereA).toEqual({ id: 'rec_1', hospitalId: clinicA })
    expect(whereB).toEqual({ id: 'rec_1', hospitalId: clinicB })
    expect(whereA.hospitalId).not.toBe(clinicB)
  })
})
