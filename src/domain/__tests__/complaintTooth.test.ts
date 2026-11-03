import { describe, expect, it } from 'vitest';
import { inferToothFromComplaint } from '../complaintTooth';

describe('inferToothFromComplaint', () => {
  it('reads an explicit FDI tooth', () => {
    expect(inferToothFromComplaint('Pain on tooth #84')).toBe(84);
    expect(inferToothFromComplaint('Deep caries on tooth #16')).toBe(16);
  });

  it('maps a lower-right complaint to the lower right first molar', () => {
    expect(inferToothFromComplaint('Tooth pain lower right')).toBe(46);
  });

  it('does not guess when the complaint names no tooth', () => {
    expect(inferToothFromComplaint('Checkup')).toBeNull();
    expect(inferToothFromComplaint('')).toBeNull();
  });
});
