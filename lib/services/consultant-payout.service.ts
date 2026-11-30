/**
 * Visiting Consultant & MDS Specialist Payout Split Engine
 * Calculates exact net payouts: (Gross Procedure Fee - Lab Vendor Cost) * Specialist Share %
 */

export interface ConsultantCaseInput {
  treatmentId: string
  procedureName: string
  patientName: string
  grossFeeInr: number
  labCostInr: number
  specialistSharePercent: number
  completedAt: Date
}

export interface ConsultantPayoutSummary {
  grossTotalInr: number
  labDeductionInr: number
  netCommissionableInr: number
  specialistPayoutInr: number
  clinicShareInr: number
  caseCount: number
  breakdown: Array<
    ConsultantCaseInput & {
      netBaseInr: number
      specialistShareInr: number
      clinicShareInr: number
    }
  >
}

export function calculateConsultantPayouts(
  cases: ConsultantCaseInput[]
): ConsultantPayoutSummary {
  let grossTotalInr = 0
  let labDeductionInr = 0
  let netCommissionableInr = 0
  let specialistPayoutInr = 0
  let clinicShareInr = 0

  const breakdown = cases.map((item) => {
    const gross = Math.max(0, Number(item.grossFeeInr) || 0)
    const lab = Math.max(0, Number(item.labCostInr) || 0)
    const pct = Math.min(100, Math.max(0, Number(item.specialistSharePercent) || 0))

    const netBaseInr = Math.max(0, gross - lab)
    const specialistShareInr = Math.round((netBaseInr * pct) / 100)
    const clinicShareForCase = netBaseInr - specialistShareInr

    grossTotalInr += gross
    labDeductionInr += lab
    netCommissionableInr += netBaseInr
    specialistPayoutInr += specialistShareInr
    clinicShareInr += clinicShareForCase

    return {
      ...item,
      netBaseInr,
      specialistShareInr,
      clinicShareInr: clinicShareForCase,
    }
  })

  return {
    grossTotalInr,
    labDeductionInr,
    netCommissionableInr,
    specialistPayoutInr,
    clinicShareInr,
    caseCount: cases.length,
    breakdown,
  }
}
