import type { ClinicPlan } from './entitlements';
import { getSupabase, isSupabaseConfigured } from './supabase';

export const SUBSCRIPTION_VERIFICATION_FUNCTION = 'verify-subscription-payment';

export type VerifiedPlanActivation = {
  verified: true;
  plan: ClinicPlan;
  paymentReference: string;
};

export type PlanActivationRequest = {
  clinicId: string;
  plan: ClinicPlan;
  billingCycle: 'annual' | 'monthly';
};

/**
 * Ask the trusted server boundary to create/verify activation.
 * Browser checkout callbacks must never update entitlements directly.
 */
export async function requestVerifiedPlanActivation(
  request: PlanActivationRequest
): Promise<VerifiedPlanActivation | { verified: false; error: string }> {
  if (!request.clinicId || !isSupabaseConfigured()) {
    return {
      verified: false,
      error: 'Online plan activation is not available until secure payment confirmation is connected.',
    };
  }

  const sb = getSupabase();
  if (!sb) {
    return {
      verified: false,
      error: 'Online plan activation is not available until secure payment confirmation is connected.',
    };
  }

  const { data, error } = await sb.functions.invoke(SUBSCRIPTION_VERIFICATION_FUNCTION, {
    body: request,
  });
  if (error) {
    console.warn('[AuraSmile] plan verification request failed:', error.message);
    return {
      verified: false,
      error: 'Online plan activation is temporarily unavailable. No charge was attempted.',
    };
  }

  const verified = parseVerifiedPlanActivationResponse(data);
  if (!verified) {
    return {
      verified: false,
      error: 'The plan activation could not be verified. No entitlement was changed.',
    };
  }
  return verified;
}

/** Parse only an explicitly verified server response. */
export function parseVerifiedPlanActivationResponse(
  value: unknown
): VerifiedPlanActivation | null {
  if (!value || typeof value !== 'object') return null;
  const response = value as Record<string, unknown>;
  const plan = response.plan;
  const paymentReference = response.paymentReference;
  const validPlans: ClinicPlan[] = ['starter', 'growth', 'ai_voice'];

  if (
    response.verified !== true ||
    typeof plan !== 'string' ||
    !validPlans.includes(plan as ClinicPlan) ||
    typeof paymentReference !== 'string' ||
    paymentReference.trim().length < 6
  ) {
    return null;
  }

  return {
    verified: true,
    plan: plan as ClinicPlan,
    paymentReference: paymentReference.trim(),
  };
}
