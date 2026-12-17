import { describe, it, expect } from 'vitest'
import { FDI_QUADRANTS, hasDentalChartChanges } from '@/lib/dental-chart-constants'

describe('FDI dental chart safety', () => {
  it('orders permanent quadrants facing the patient (molars at edges, incisors at midline)', () => {
    expect(FDI_QUADRANTS.upperRight).toEqual([18, 17, 16, 15, 14, 13, 12, 11])
    expect(FDI_QUADRANTS.upperLeft).toEqual([21, 22, 23, 24, 25, 26, 27, 28])
    expect(FDI_QUADRANTS.lowerRight).toEqual([48, 47, 46, 45, 44, 43, 42, 41])
    expect(FDI_QUADRANTS.lowerLeft).toEqual([31, 32, 33, 34, 35, 36, 37, 38])
  })

  it('orders paediatric quadrants facing the patient (55->51 | 61->65, 85->81 | 71->75)', () => {
    expect(FDI_QUADRANTS.pedoUpperRight).toEqual([55, 54, 53, 52, 51])
    expect(FDI_QUADRANTS.pedoUpperLeft).toEqual([61, 62, 63, 64, 65])
    expect(FDI_QUADRANTS.pedoLowerRight).toEqual([85, 84, 83, 82, 81])
    expect(FDI_QUADRANTS.pedoLowerLeft).toEqual([71, 72, 73, 74, 75])
  })

  it('treats saving an unchanged healthy tooth as a no-op', () => {
    const healthySnapshot = {
      condition: 'HEALTHY',
      severity: 'MILD',
      notes: '',
      mesial: false,
      distal: false,
      occlusal: false,
      buccal: false,
      lingual: false,
    }
    expect(hasDentalChartChanges(healthySnapshot, { ...healthySnapshot })).toBe(false)
    expect(
      hasDentalChartChanges(healthySnapshot, { ...healthySnapshot, condition: 'CARIES' })
    ).toBe(true)
  })
})
