import { describe, expect, it } from 'vitest';
import { parseVerifiedPlanActivationResponse } from '../subscriptionActivation';

describe('server-verified subscription activation boundary', () => {
  it('accepts only an explicitly verified response', () => {
    expect(
      parseVerifiedPlanActivationResponse({
        verified: true,
        plan: 'growth',
        paymentReference: 'pay_123456',
      })
    ).toEqual({ verified: true, plan: 'growth', paymentReference: 'pay_123456' });
  });

  it('rejects browser-style payment callbacks and malformed responses', () => {
    expect(
      parseVerifiedPlanActivationResponse({
        razorpay_payment_id: 'pay_123456',
        plan: 'growth',
      })
    ).toBeNull();
    expect(
      parseVerifiedPlanActivationResponse({
        verified: true,
        plan: 'admin',
        paymentReference: 'pay_123456',
      })
    ).toBeNull();
  });
});
