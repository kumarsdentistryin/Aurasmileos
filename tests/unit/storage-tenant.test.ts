import { describe, expect, it } from 'vitest'
import { keyBelongsToHospital } from '@/lib/storage/keys'

describe('keyBelongsToHospital', () => {
  it('rejects a file owned by another clinic', () => {
    expect(keyBelongsToHospital('clinic-a/patients/p1/xray.png', 'clinic-b')).toBe(false)
    expect(keyBelongsToHospital('/uploads/clinic-a/documents/p1/xray.png', 'clinic-b')).toBe(false)
  })

  it('allows the owning clinic', () => {
    expect(keyBelongsToHospital('clinic-a/patients/p1/xray.png', 'clinic-a')).toBe(true)
  })
})
