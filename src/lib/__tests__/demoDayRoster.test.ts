import { describe, expect, it } from 'vitest';
import { buildDemoDayRoster } from '../demoDayRoster';

describe('buildDemoDayRoster', () => {
  it('opens the demo day with someone in each lane', () => {
    const statuses = buildDemoDayRoster().map((visit) => visit.status);
    expect(statuses).toContain('IN_CHAIR');
    expect(statuses).toContain('WAITING_IN_LOBBY');
    expect(statuses).toContain('CONFIRMED');
    expect(statuses).toContain('COMPLETED');
  });
});
