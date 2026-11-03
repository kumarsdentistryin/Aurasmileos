import { isValidFdiTooth } from './fdi';
import type { ToothId } from './types';

const QUADRANT_TOOTH: Array<{ pattern: RegExp; tooth: ToothId }> = [
  { pattern: /lower\s+right\s+(?:third|wisdom)|mandibular\s+right\s+(?:third|wisdom)/, tooth: 48 },
  { pattern: /lower\s+left\s+(?:third|wisdom)|mandibular\s+left\s+(?:third|wisdom)/, tooth: 38 },
  { pattern: /upper\s+right\s+(?:third|wisdom)|maxillary\s+right\s+(?:third|wisdom)/, tooth: 18 },
  { pattern: /upper\s+left\s+(?:third|wisdom)|maxillary\s+left\s+(?:third|wisdom)/, tooth: 28 },
  { pattern: /lower\s+right|right\s+lower|mandibular\s+right/, tooth: 46 },
  { pattern: /lower\s+left|left\s+lower|mandibular\s+left/, tooth: 36 },
  { pattern: /upper\s+right|right\s+upper|maxillary\s+right/, tooth: 16 },
  { pattern: /upper\s+left|left\s+upper|maxillary\s+left/, tooth: 26 },
  { pattern: /lower\s+(?:front|anterior)|mandibular\s+anterior/, tooth: 41 },
  { pattern: /upper\s+(?:front|anterior)|maxillary\s+anterior/, tooth: 11 },
];

/** FDI tooth named in a complaint, or a quadrant molar when the side is clear. */
export function inferToothFromComplaint(complaint: string | null | undefined): ToothId | null {
  const text = complaint?.trim().toLowerCase() ?? '';
  if (!text) return null;

  const explicit = text.match(/(?:tooth\s*#?\s*|#\s*)(\d{2})\b/);
  if (explicit) {
    const tooth = Number(explicit[1]);
    if (isValidFdiTooth(tooth)) return tooth;
  }

  for (const rule of QUADRANT_TOOTH) {
    if (rule.pattern.test(text)) return rule.tooth;
  }
  return null;
}
