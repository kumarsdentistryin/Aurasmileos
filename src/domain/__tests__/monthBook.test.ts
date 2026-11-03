import { describe, expect, it } from 'vitest';
import { buildMonthCells, visibleBookRange, visitDate } from '../monthBook';

describe('monthBook', () => {
  it('keeps an undated visit on today and a dated visit on its day', () => {
    expect(visitDate(undefined, '2026-10-24')).toBe('2026-10-24');
    expect(visitDate('2026-11-02', '2026-10-24')).toBe('2026-11-02');
  });

  it('covers this month through the end of next month', () => {
    expect(visibleBookRange('2026-10-24')).toEqual({ from: '2026-10-01', to: '2026-11-30' });
    expect(visibleBookRange('2026-12-02')).toEqual({ from: '2026-12-01', to: '2027-01-31' });
  });

  it('starts October 2026 on Thursday and lists each day once', () => {
    const cells = buildMonthCells(2026, 9);
    const october = cells.filter((cell) => cell.inMonth);
    expect(october[0]).toMatchObject({ iso: '2026-10-01', day: 1 });
    expect(cells.findIndex((cell) => cell.iso === '2026-10-01')).toBe(4);
    expect(october).toHaveLength(31);
    expect(new Set(october.map((cell) => cell.iso)).size).toBe(31);
  });
});
