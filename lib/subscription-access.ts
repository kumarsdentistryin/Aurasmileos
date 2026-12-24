import type { SubscriptionStatus } from '@/lib/subscription-plans'

export interface SubscriptionAccessInput {
  status: SubscriptionStatus
  trialEndsAt: string | null
  currentPeriodEnd: string | null
  dunningGraceUntil: string | null
  cancelAtPeriodEnd?: boolean
}

export function effectiveSubscriptionStatus(
  state: SubscriptionAccessInput,
  now = new Date()
): SubscriptionStatus {
  if (state.status === 'TRIALING' && state.trialEndsAt && new Date(state.trialEndsAt) <= now) {
    return 'EXPIRED'
  }
  if (
    state.status === 'ACTIVE' &&
    state.currentPeriodEnd &&
    new Date(state.currentPeriodEnd) <= now
  ) {
    return state.cancelAtPeriodEnd ? 'CANCELLED' : 'PAST_DUE'
  }
  if (
    state.status === 'PAST_DUE' &&
    state.dunningGraceUntil &&
    new Date(state.dunningGraceUntil) <= now
  ) {
    return 'EXPIRED'
  }
  return state.status
}

export function subscriptionAccess(state: SubscriptionAccessInput, now = new Date()) {
  const status = effectiveSubscriptionStatus(state, now)
  return {
    status,
    canWrite: status === 'TRIALING' || status === 'ACTIVE' || status === 'PAST_DUE',
    readOnly: status === 'EXPIRED' || status === 'CANCELLED',
    message:
      status === 'EXPIRED'
        ? 'Your trial or subscription has ended. Your clinic data is still available to view and export. Upgrade to continue adding or editing records.'
        : status === 'CANCELLED'
          ? 'Your subscription is cancelled. Your clinic data is still available to view and export.'
          : status === 'ACTIVE' && state.cancelAtPeriodEnd && state.currentPeriodEnd
            ? `Your subscription is scheduled to cancel on ${new Date(state.currentPeriodEnd).toLocaleDateString('en-IN')}. You keep full access until then.`
            : status === 'PAST_DUE'
              ? 'Payment is past due. Please renew soon to avoid read-only access.'
              : null,
  }
}
