import { encryptPhiData, decryptPhiData } from './phiEncryption';
import { getSupabase, isSupabaseConfigured } from './supabase';

export type PaidVia = 'UPI' | 'CASH' | 'CARD' | 'UNPAID';

export type ReceiptPersistPayload = {
  receiptNo: string;
  patientId: string;
  patientMrn: string;
  patientName: string;
  doctorName: string;
  branchId: string;
  clinicDbId: string | null;
  procedureTitle: string;
  taxablePaise: number;
  gstPercent: number;
  cgstPaise: number;
  sgstPaise: number;
  totalPaise: number;
  collectedPaise: number;
  balancePaise: number;
  paidVia: PaidVia;
  upiVpa: string;
  issuedAtIso: string;
};

export type StoredReceipt = ReceiptPersistPayload & {
  id: string;
  persistedAt: string;
  storage: 'local' | 'supabase' | 'local+supabase';
};

const RECEIPT_KEY = 'aurasmile.receipts.v1';

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

const receiptMemory = new Map<string, StoredReceipt[]>();

function receiptCacheKey(clinicDbId: string): string {
  return `${RECEIPT_KEY}:clinic:${clinicDbId}`;
}

async function readClinicReceipts(clinicDbId: string): Promise<StoredReceipt[]> {
  const key = receiptCacheKey(clinicDbId);
  const cached = receiptMemory.get(key);
  if (cached) return cached;

  try {
    const raw = localStorage.getItem(key);
    if (!raw || !raw.startsWith('aurasmile-phi:v1:')) return [];
    const rows = await decryptPhiData<StoredReceipt[]>(raw.slice('aurasmile-phi:v1:'.length), clinicDbId);
    receiptMemory.set(key, rows);
    return rows;
  } catch (err) {
    console.warn('[AuraSmile] encrypted receipt cache could not be read:', err);
    return [];
  }
}

async function writeClinicReceipts(clinicDbId: string, rows: StoredReceipt[]): Promise<void> {
  const key = receiptCacheKey(clinicDbId);
  const bounded = rows.slice(0, 300);
  const encrypted = await encryptPhiData(bounded, clinicDbId);
  localStorage.setItem(key, `aurasmile-phi:v1:${encrypted}`);
  receiptMemory.set(key, bounded);
}

export function listLocalReceipts(patientId?: string, clinicDbId?: string | null): StoredReceipt[] {
  const all = clinicDbId
    ? receiptMemory.get(receiptCacheKey(clinicDbId)) ?? []
    : readLocalJson<StoredReceipt[]>(RECEIPT_KEY, []);
  if (!patientId) return all;
  return all.filter((r) => r.patientId === patientId);
}

/** Always write locally; also insert to Supabase when live clinic is bound. */
export async function persistReceipt(
  payload: ReceiptPersistPayload
): Promise<{ ok: true; storage: StoredReceipt['storage']; id: string } | { ok: false; error: string }> {
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `rcp-${Date.now()}`;

  const localRow: StoredReceipt = {
    id,
    ...payload,
    persistedAt: new Date().toISOString(),
    storage: 'local',
  };

  const existing = payload.clinicDbId
    ? await readClinicReceipts(payload.clinicDbId)
    : readLocalJson<StoredReceipt[]>(RECEIPT_KEY, []);
  if (payload.clinicDbId) {
    try {
      await writeClinicReceipts(payload.clinicDbId, [localRow, ...existing]);
    } catch {
      return { ok: false, error: 'Receipt draft could not be protected on this device. Please retry.' };
    }
  } else {
    writeLocalJson(RECEIPT_KEY, [localRow, ...existing].slice(0, 300));
  }

  if (!isSupabaseConfigured() || !payload.clinicDbId) {
    return { ok: true, storage: 'local', id };
  }

  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'Receipt could not be confirmed. Please retry before closing this visit.' };

  const insertRow = {
    id,
    clinic_id: payload.clinicDbId,
    branch_id: payload.branchId,
    receipt_no: payload.receiptNo,
    patient_id: payload.patientId,
    patient_mrn: payload.patientMrn,
    patient_name: payload.patientName,
    doctor_name: payload.doctorName,
    procedure_title: payload.procedureTitle,
    taxable_paise: payload.taxablePaise,
    gst_percent: payload.gstPercent,
    cgst_paise: payload.cgstPaise,
    sgst_paise: payload.sgstPaise,
    total_paise: payload.totalPaise,
    collected_paise: payload.collectedPaise,
    balance_paise: payload.balancePaise,
    paid_via: payload.paidVia,
    upi_vpa: payload.upiVpa || null,
    issued_at: payload.issuedAtIso,
  };
  let { error } = await sb.from('clinical_receipts').insert(insertRow);
  if (error && /collected_paise|balance_paise/.test(error.message)) {
    const { collected_paise: _collected, balance_paise: _balance, ...legacyRow } = insertRow;
    ({ error } = await sb.from('clinical_receipts').insert(legacyRow));
  }

  if (error) {
    console.warn('[AuraSmile] Receipt clinic save failed:', error.message);
    return {
      ok: false,
      error: 'Receipt could not be confirmed. Your draft remains on this device; please retry before closing this visit.',
    };
  }

  const withRemote: StoredReceipt = { ...localRow, storage: 'local+supabase' };
  try {
    await writeClinicReceipts(
      payload.clinicDbId,
      [withRemote, ...existing.filter((r) => r.id !== id)]
    );
  } catch {
    return {
      ok: false,
      error: 'Receipt was confirmed but its protected device copy could not be updated. Please retry.',
    };
  }

  return { ok: true, storage: 'local+supabase', id };
}

export async function listReceiptsForPatient(
  patientId: string,
  clinicDbId: string | null
): Promise<StoredReceipt[]> {
  const local = listLocalReceipts(patientId, clinicDbId);

  if (!clinicDbId || !isSupabaseConfigured()) {
    return local;
  }

  const sb = getSupabase();
  if (!sb) return local;

  const { data, error } = await sb
    .from('clinical_receipts')
    .select('*')
    .eq('patient_id', patientId)
    .eq('clinic_id', clinicDbId)
    .order('issued_at', { ascending: false })
    .limit(20);

  if (error || !data?.length) {
    if (error) console.warn('[AuraSmile] listReceipts:', error.message);
    return local;
  }

  const remote: StoredReceipt[] = data.map((row) => ({
    id: row.id as string,
    receiptNo: row.receipt_no as string,
    patientId: row.patient_id as string,
    patientMrn: row.patient_mrn as string,
    patientName: row.patient_name as string,
    doctorName: row.doctor_name as string,
    branchId: row.branch_id as string,
    clinicDbId: (row.clinic_id as string) ?? null,
    procedureTitle: row.procedure_title as string,
    taxablePaise: row.taxable_paise as number,
    gstPercent: Number(row.gst_percent),
    cgstPaise: row.cgst_paise as number,
    sgstPaise: row.sgst_paise as number,
    totalPaise: row.total_paise as number,
    collectedPaise:
      typeof row.collected_paise === 'number'
        ? row.collected_paise
        : row.paid_via === 'UNPAID'
          ? 0
          : (row.total_paise as number),
    balancePaise:
      typeof row.balance_paise === 'number'
        ? row.balance_paise
        : row.paid_via === 'UNPAID'
          ? (row.total_paise as number)
          : 0,
    paidVia: row.paid_via as PaidVia,
    upiVpa: (row.upi_vpa as string) || '',
    issuedAtIso: row.issued_at as string,
    persistedAt: (row.created_at as string) || (row.issued_at as string),
    storage: 'supabase',
  }));

  const byId = new Map<string, StoredReceipt>();
  for (const row of [...remote, ...local]) {
    if (!byId.has(row.id)) byId.set(row.id, row);
  }
  const sorted = Array.from(byId.values()).sort(
    (a, b) => new Date(b.issuedAtIso).getTime() - new Date(a.issuedAtIso).getTime()
  );
  try {
    await writeClinicReceipts(clinicDbId, sorted);
  } catch (err) {
    console.warn('[AuraSmile] encrypted receipt cache update failed:', err);
  }
  return sorted;
}
