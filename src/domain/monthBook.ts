import { toDateOnly } from './followUp';

/** A visit with no stored date belongs on today's floor. */
export function visitDate(scheduledDate: string | undefined, todayIso: string): string {
  return scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(scheduledDate) ? scheduledDate : todayIso;
}

/** This month through the end of next month — enough to keep a new booking after refresh. */
export function visibleBookRange(todayIso: string): { from: string; to: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayIso);
  if (!match) return { from: todayIso, to: todayIso };
  const year = Number(match[1]);
  const month = Number(match[2]);
  const from = `${match[1]}-${match[2]}-01`;
  const endMonth = month + 1;
  const endYear = endMonth > 12 ? year + 1 : year;
  const endMonthNorm = endMonth > 12 ? endMonth - 12 : endMonth;
  const lastDay = new Date(Date.UTC(endYear, endMonthNorm, 0)).getUTCDate();
  const to = `${endYear}-${String(endMonthNorm).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { from, to };
}

export interface MonthCell {
  iso: string;
  day: number;
  inMonth: boolean;
}

export function buildMonthCells(year: number, monthIndex: number): MonthCell[] {
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: MonthCell[] = [];
  for (let i = 0; i < firstWeekday; i++) {
    const date = new Date(year, monthIndex, 1 - (firstWeekday - i));
    cells.push({ iso: toDateOnly(date), day: date.getDate(), inMonth: false });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ iso: toDateOnly(new Date(year, monthIndex, day)), day, inMonth: true });
  }
  const tail = new Date(year, monthIndex, daysInMonth);
  let extra = 1;
  while (cells.length % 7 !== 0) {
    const date = new Date(tail);
    date.setDate(tail.getDate() + extra);
    extra += 1;
    cells.push({ iso: toDateOnly(date), day: date.getDate(), inMonth: false });
  }
  return cells;
}
