/** Pure onboarding helpers (no Supabase). */

export const MIN_PASSWORD_LENGTH = 10;

/** Build a short unique branch code from a clinic name. */
export function buildBranchCode(name: string, now = Date.now()): string {
  const letters = name
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 6)
    .toUpperCase();
  return `${letters || 'CLINIC'}-${String(now).slice(-4)}`;
}

export function isPasswordValid(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}

export function isValidInviteEmail(email: string): boolean {
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function validateClinicBasics(input: {
  clinicName: string;
  city: string;
}): string | null {
  if (!input.clinicName.trim()) return 'Enter the clinic legal name to continue.';
  if (!input.city.trim()) return 'Enter the clinic city to continue.';
  return null;
}

export function roleDescription(role: 'OWNER' | 'DOCTOR' | 'FRONT_DESK'): string {
  if (role === 'OWNER') return 'Owns clinic settings, team access, and the full clinic workspace.';
  if (role === 'DOCTOR') return 'Treats assigned patients and manages clinical notes, plans, and Rx.';
  return 'Seats patients, manages the day queue, and handles clinic operations.';
}
