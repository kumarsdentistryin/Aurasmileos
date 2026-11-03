/**
 * Convert infrastructure failures into calm, provider-neutral copy for clinic staff.
 * Raw provider/database details remain available to developer logs only.
 */
export const SAVE_RETRY_MESSAGE =
  'We could not confirm this record was saved. Your draft is still on this device. Please retry before closing this visit.';

export const GENERIC_ACTION_ERROR =
  'We could not complete that action. Please try again.';

export function toUserFacingError(
  error: unknown,
  fallback = GENERIC_ACTION_ERROR
): string {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const normalized = message.toLowerCase();

  if (!message.trim()) return fallback;

  if (
    normalized.includes('duplicate key') ||
    normalized.includes('unique constraint') ||
    normalized.includes('already exists')
  ) {
    return 'This record already exists. Search for the existing patient or record and try again.';
  }

  if (
    normalized.includes('network') ||
    normalized.includes('fetch') ||
    normalized.includes('timeout') ||
    normalized.includes('offline') ||
    normalized.includes('failed to fetch')
  ) {
    return 'The connection is taking too long. Check the clinic internet connection and retry.';
  }

  if (
    normalized.includes('supabase') ||
    normalized.includes('postgrest') ||
    normalized.includes('pgrst') ||
    normalized.includes('row level security') ||
    normalized.includes('permission denied') ||
    normalized.includes('jwt') ||
    normalized.includes('auth session') ||
    normalized.includes('storage.objects') ||
    normalized.includes('clinic_id') ||
    normalized.includes('constraint')
  ) {
    return fallback;
  }

  // Do not echo long or structured backend errors into the clinical UI.
  if (message.length > 180 || /[{}[\]<>]/.test(message)) return fallback;

  return message;
}
