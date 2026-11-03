import { describe, expect, it } from 'vitest';
import { getVisiblePrimaryTabs } from './Navbar';

describe('authenticated primary navigation', () => {
  it('keeps front desk on Today, Patients, and Clinic', () => {
    expect(getVisiblePrimaryTabs('FRONT_DESK', undefined, false).map((tab) => tab.id)).toEqual([
      'home',
      'crm',
      'operations',
    ]);
  });

  it('keeps associate doctors out of Clinic while retaining patient access', () => {
    expect(getVisiblePrimaryTabs('DOCTOR', 'DOCTOR', false).map((tab) => tab.id)).toEqual([
      'home',
      'operatory',
      'crm',
    ]);
  });

  it('allows owner doctors to access the full owner workspace', () => {
    expect(getVisiblePrimaryTabs('DOCTOR', 'OWNER', false).map((tab) => tab.id)).toEqual([
      'home',
      'operatory',
      'crm',
      'operations',
    ]);
  });
});
