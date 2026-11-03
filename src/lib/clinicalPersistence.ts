import {
  readEncryptedJson,
  writeEncryptedJson,
  setEncryptedStorageContext,
  clearEncryptedStorageCache,
} from './encryptedStorage';
import { getSupabase, isSupabaseConfigured } from './supabase';
import { SAVE_RETRY_MESSAGE } from './userFacingErrors';
import type { ClinicalCaseSheet } from '../domain/types';
import type { PrescribedDrug } from '../domain/prescription';

export type ConsentPersistPayload = {
  patientId: string;
  patientMrn: string;
  patientName: string;
  procedureCode: string;
  procedureTitle: string;
  doctorName: string;
  doctorRegistration: string;
  branchId: string;
  /** Live clinic UUID — tenancy parity with clinical_receipts */
  clinicDbId?: string | null;
  signedAtIso: string;
  auditHash: string;
  signatureDataUrl: string | null;
  medicalAlertsSummary: string;
};

export type TreatmentSessionSnapshot = {
  patientId: string;
  doctorId: string;
  branchId: string;
  chairId: string;
  operatorySubTab: string;
  startedAtIso: string;
  lastActionAtIso: string;
  lastActionLabel: string;
  actions: Array<{ at: string; label: string }>;
};

const CONSENT_KEY = 'aurasmile.consents.v1';
const SESSION_KEY = 'aurasmile.treatmentSession.v1';
const CASE_SHEET_KEY = 'aurasmile.caseSheets.v1';
const RX_KEY = 'aurasmile.prescriptions.v1';
const IMAGING_KEY = 'aurasmile.patientImages.v1';

// Set encryption context when clinic is known
export function setClinicalPersistenceContext(
  clinicDbId: string | null,
  isDemo: boolean
): void {
  setEncryptedStorageContext(clinicDbId, isDemo);
  if (!clinicDbId || isDemo) {
    clearEncryptedStorageCache();
  }
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    // Sync read for demo mode only - live mode MUST use async readEncryptedJson
    console.warn(
      '[AuraSmile PHI] sync readLocalJson called - use async readEncryptedJson in live mode'
    );
    try {
    return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

const phiMemory = new Map<string, unknown>();

function clinicPhiKey(key: string, clinicDbId: string): string {
  return `${key}:clinic:${clinicDbId}`;
}

function readPhiMemory<T>(key: string, clinicDbId: string | null | undefined, fallback: T): T {
  if (!clinicDbId) return readLocalJson(key, fallback);
  const cacheKey = clinicPhiKey(key, clinicDbId);
  return (phiMemory.get(cacheKey) as T | undefined) ?? fallback;
}

function rememberPhi(
  key: string,
  clinicDbId: string | null | undefined,
  value: unknown
): void {
  if (!clinicDbId) return;
  phiMemory.set(clinicPhiKey(key, clinicDbId), value);
}

async function readPhiJson<T>(
  key: string,
  clinicDbId: string | null | undefined,
  fallback: T
): Promise<T> {
  if (!clinicDbId) return readLocalJson(key, fallback);
  
  // Use unified encrypted storage layer
  const cacheKey = clinicPhiKey(key, clinicDbId);
  const value = await readEncryptedJson<T>(cacheKey, fallback);
  rememberPhi(key, clinicDbId, value);
  return value;
}

async function writePhiJson(
  key: string,
  value: unknown,
  clinicDbId: string | null | undefined
): Promise<void> {
  if (!clinicDbId) {
    writeLocalJson(key, value);
    return;
  }

  // Use unified encrypted storage layer
  const cacheKey = clinicPhiKey(key, clinicDbId);
  await writeEncryptedJson(cacheKey, value);
  rememberPhi(key, clinicDbId, value);
}

/**
 * Explicit legacy migration. Unscoped plaintext is never assigned to a clinic
 * automatically; the caller must confirm that the browser belongs to this clinic.
 */
export async function migrateLegacyPhiDrafts(
  clinicDbId: string,
  confirmClinicOwnership = false
): Promise<{ migratedKeys: string[]; skipped: boolean }> {
  if (!confirmClinicOwnership) return { migratedKeys: [], skipped: true };

  const migratedKeys: string[] = [];
  for (const key of [CASE_SHEET_KEY, RX_KEY, IMAGING_KEY, CONSENT_KEY]) {
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      await writePhiJson(key, parsed, clinicDbId);
      localStorage.removeItem(key);
      migratedKeys.push(key);
    } catch (err) {
      console.warn('[AuraSmile] legacy draft migration skipped:', err);
    }
  }
  return { migratedKeys, skipped: false };
}

export type StoredCaseSheet = ClinicalCaseSheet & {
  persistedAt: string;
};

export type StoredPrescription = {
  id: string;
  patientId: string;
  patientMrn: string;
  patientName: string;
  doctorName: string;
  doctorRegistration: string;
  diagnosis: string;
  drugs: PrescribedDrug[];
  advice: string;
  issuedAtIso: string;
  persistedAt: string;
  clinicDbId?: string | null;
};

export type StoredPatientImage = {
  id: string;
  patientId: string;
  patientName: string;
  targetToothId?: number;
  title: string;
  captureDate: string;
  imageUrl: string;
  clinicalNotes?: string;
  isCalibrationConfirmed?: boolean;
  confirmedMmPerPixel?: number;
  persistedAt: string;
};

export type ClinicalPersistenceResult =
  | { ok: true; storage: 'local' | 'local+supabase'; id: string }
  | { ok: false; error: string; id: string };

/** Save a case sheet locally as a draft and require confirmation from the clinic record in live mode. */
export async function persistCaseSheet(
  sheet: ClinicalCaseSheet,
  clinicDbId?: string | null
): Promise<ClinicalPersistenceResult> {
  const row: StoredCaseSheet = {
    ...sheet,
    persistedAt: new Date().toISOString(),
  };
  const existing = await readPhiJson<StoredCaseSheet[]>(CASE_SHEET_KEY, clinicDbId, []);
  const updated = [row, ...existing.filter((sheet) => sheet.id !== row.id)].slice(0, 200);
  try {
    await writePhiJson(CASE_SHEET_KEY, updated, clinicDbId);
  } catch {
    return { ok: false, error: SAVE_RETRY_MESSAGE, id: sheet.id };
  }

  if (!clinicDbId || !isSupabaseConfigured()) {
    return { ok: true, storage: 'local', id: sheet.id };
  }
  const sb = getSupabase();
  if (!sb) {
    return { ok: false, error: SAVE_RETRY_MESSAGE, id: sheet.id };
  }

  const { error } = await sb.from('clinical_case_sheets').upsert({
    id: sheet.id,
    clinic_id: clinicDbId,
    patient_id: sheet.patientId,
    target_tooth_id: sheet.targetToothId,
    timestamp: sheet.timestamp,
    chief_complaint: sheet.chiefComplaint,
    clinical_examination_notes: sheet.clinicalExaminationNotes,
    provisional_diagnosis: sheet.provisionalDiagnosis,
    treatment_plan_summary: sheet.treatmentPlanSummary,
    attending_doctor_name: sheet.attendingDoctorName,
    doctor_registration: sheet.doctorRegistrationNumber,
    vitality_tests: sheet.vitalityTests,
    endo_measurements: sheet.endoMeasurements,
    payload: sheet,
  }, { onConflict: 'id' });

  if (error) {
    console.warn('[AuraSmile] Case sheet clinic save failed:', error.message);
    return { ok: false, error: SAVE_RETRY_MESSAGE, id: sheet.id };
  }
  return { ok: true, storage: 'local+supabase', id: sheet.id };
}

export function listCaseSheetsForPatient(
  patientId: string,
  clinicDbId?: string | null
): StoredCaseSheet[] {
  return readPhiMemory<StoredCaseSheet[]>(CASE_SHEET_KEY, clinicDbId, []).filter(
    (s) => s.patientId === patientId
  );
}

export function latestCaseSheetForPatient(
  patientId: string,
  clinicDbId?: string | null
): StoredCaseSheet | null {
  const cached = listCaseSheetsForPatient(patientId, clinicDbId);
  if (cached.length === 0) return null;
  return [...cached].sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))[0];
}

/**
 * Latest saved case sheet for reopen. An empty in-memory cache is not a
 * confirmed absence — the clinic row is loaded first.
 */
export async function loadLatestCaseSheetForPatient(
  patientId: string,
  clinicDbId?: string | null
): Promise<StoredCaseSheet | null> {
  const remote = await syncRemoteCaseSheetsForPatient(patientId, clinicDbId);
  if (remote.length > 0) return remote[0];
  return latestCaseSheetForPatient(patientId, clinicDbId);
}

/** Hydrate case sheets from Supabase for cross-device sync (tablet <-> desktop) */
export async function syncRemoteCaseSheetsForPatient(
  patientId: string,
  clinicDbId?: string | null
): Promise<StoredCaseSheet[]> {
  const local = await readPhiJson<StoredCaseSheet[]>(CASE_SHEET_KEY, clinicDbId, []);
  const localForPatient = local.filter((s) => s.patientId === patientId);
  if (!clinicDbId || !isSupabaseConfigured()) {
    return localForPatient;
  }
  const sb = getSupabase();
  if (!sb) return localForPatient;

  try {
    // Add 8-second timeout for sync operations to prevent indefinite loading
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Sync timeout: using local records')), 8000)
    );

    const { data, error } = await Promise.race([
      sb
        .from('clinical_case_sheets')
        .select('*')
        .eq('clinic_id', clinicDbId)
        .eq('patient_id', patientId)
        .order('timestamp', { ascending: false }),
      timeoutPromise,
    ]);

    if (error || !data || data.length === 0) {
      return localForPatient;
    }

    const remoteSheets: StoredCaseSheet[] = data.map((row) => {
      const payload = (row.payload && typeof row.payload === 'object') ? row.payload as Partial<StoredCaseSheet> : {};
      const columnPlan = Array.isArray(row.treatment_plan_summary) ? row.treatment_plan_summary : [];
      return {
        ...payload,
        id: row.id,
        patientId: row.patient_id,
        targetToothId: row.target_tooth_id ?? payload.targetToothId,
        timestamp: row.timestamp,
        chiefComplaint: row.chief_complaint || payload.chiefComplaint || '',
        historyOfPresentIllness: payload.historyOfPresentIllness || (row.history_of_present_illness as string) || '',
        clinicalExaminationNotes: row.clinical_examination_notes || payload.clinicalExaminationNotes || '',
        provisionalDiagnosis: row.provisional_diagnosis || payload.provisionalDiagnosis || '',
        radiographicFindings: payload.radiographicFindings || (row.radiographic_findings as string) || '',
        treatmentPlanSummary: columnPlan.length > 0
          ? columnPlan
          : (Array.isArray(payload.treatmentPlanSummary) ? payload.treatmentPlanSummary : []),
        attendingDoctorName: row.attending_doctor_name || payload.attendingDoctorName || '',
        doctorRegistrationNumber: row.doctor_registration || payload.doctorRegistrationNumber || '',
        vitalityTests: row.vitality_tests ?? payload.vitalityTests ?? {},
        endoMeasurements: Array.isArray(row.endo_measurements)
          ? row.endo_measurements
          : (payload.endoMeasurements ?? []),
        persistedAt: row.created_at ?? row.timestamp,
      };
    });

    const existing = readLocalJson<StoredCaseSheet[]>(CASE_SHEET_KEY, []);
    const mergedMap = new Map<string, StoredCaseSheet>();
    for (const r of remoteSheets) mergedMap.set(r.id, r);
    for (const l of existing) mergedMap.set(l.id, l);
    const merged = Array.from(mergedMap.values()).slice(0, 200);
    try {
      await writePhiJson(CASE_SHEET_KEY, merged, clinicDbId);
    } catch (err) {
      console.warn('[AuraSmile] encrypted case-sheet cache update failed:', err);
    }

    return remoteSheets;
  } catch (err) {
    console.warn('[AuraSmile] failed syncing remote case sheets:', err);
    return localForPatient;
  }
}

export async function persistPrescription(
  payload: Omit<StoredPrescription, 'id' | 'persistedAt'>
): Promise<ClinicalPersistenceResult> {
  const id = `rx-${Date.now()}`;
  const row: StoredPrescription = {
    id,
    ...payload,
    persistedAt: new Date().toISOString(),
  };
  const existing = await readPhiJson<StoredPrescription[]>(RX_KEY, payload.clinicDbId, []);
  try {
    await writePhiJson(RX_KEY, [row, ...existing].slice(0, 200), payload.clinicDbId);
  } catch {
    return { ok: false, error: SAVE_RETRY_MESSAGE, id };
  }

  if (!payload.clinicDbId || !isSupabaseConfigured()) {
    return { ok: true, storage: 'local', id };
  }
  const sb = getSupabase();
  if (!sb) return { ok: false, error: SAVE_RETRY_MESSAGE, id };

  const { error } = await sb.from('clinical_prescriptions').insert({
    id,
    clinic_id: payload.clinicDbId,
    patient_id: payload.patientId,
    patient_mrn: payload.patientMrn,
    patient_name: payload.patientName,
    doctor_name: payload.doctorName,
    doctor_registration: payload.doctorRegistration,
    diagnosis: payload.diagnosis,
    drugs: payload.drugs,
    advice: payload.advice,
    issued_at: payload.issuedAtIso,
  });

  if (error) {
    console.warn('[AuraSmile] Prescription clinic save failed:', error.message);
    return { ok: false, error: SAVE_RETRY_MESSAGE, id };
  }
  return { ok: true, storage: 'local+supabase', id };
}

export function listPrescriptionsForPatient(
  patientId: string,
  clinicDbId?: string | null
): StoredPrescription[] {
  return readPhiMemory<StoredPrescription[]>(RX_KEY, clinicDbId, []).filter(
    (r) => r.patientId === patientId
  );
}

export function latestPrescriptionForPatient(
  patientId: string,
  clinicDbId?: string | null
): StoredPrescription | null {
  const rows = readPhiMemory<StoredPrescription[]>(RX_KEY, clinicDbId, []).filter(
    (r) => r.patientId === patientId
  );
  return rows[0] ?? null;
}

/** Hydrate prescriptions from Supabase for cross-device sync */
export async function syncRemotePrescriptionsForPatient(
  patientId: string,
  clinicDbId?: string | null
): Promise<StoredPrescription[]> {
  const local = await readPhiJson<StoredPrescription[]>(RX_KEY, clinicDbId, []);
  const localForPatient = local.filter((r) => r.patientId === patientId);
  if (!clinicDbId || !isSupabaseConfigured()) {
    return localForPatient;
  }
  const sb = getSupabase();
  if (!sb) return localForPatient;

  try {
    // Add 8-second timeout for sync operations
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Sync timeout: using local records')), 8000)
    );

    const { data, error } = await Promise.race([
      sb
        .from('clinical_prescriptions')
        .select('*')
        .eq('clinic_id', clinicDbId)
        .eq('patient_id', patientId)
        .order('issued_at', { ascending: false }),
      timeoutPromise,
    ]);

    if (error || !data || data.length === 0) {
      return localForPatient;
    }

    const remoteRxs: StoredPrescription[] = data.map((row) => ({
      id: row.id,
      patientId: row.patient_id,
      patientMrn: row.patient_mrn ?? '',
      patientName: row.patient_name ?? '',
      doctorName: row.doctor_name ?? '',
      doctorRegistration: row.doctor_registration ?? '',
      diagnosis: row.diagnosis ?? '',
      drugs: Array.isArray(row.drugs) ? row.drugs : [],
      advice: row.advice ?? '',
      issuedAtIso: row.issued_at,
      persistedAt: row.created_at ?? row.issued_at,
      clinicDbId: row.clinic_id,
    }));

    const existing = readLocalJson<StoredPrescription[]>(RX_KEY, []);
    const mergedMap = new Map<string, StoredPrescription>();
    for (const r of remoteRxs) mergedMap.set(r.id, r);
    for (const l of existing) mergedMap.set(l.id, l);
    const merged = Array.from(mergedMap.values()).slice(0, 200);
    try {
      await writePhiJson(RX_KEY, merged, clinicDbId);
    } catch (err) {
      console.warn('[AuraSmile] encrypted prescription cache update failed:', err);
    }

    return remoteRxs;
  } catch (err) {
    console.warn('[AuraSmile] failed syncing remote prescriptions:', err);
    return localForPatient;
  }
}

export function listPatientImages(
  patientId: string,
  clinicDbId?: string | null
): StoredPatientImage[] {
  return readPhiMemory<StoredPatientImage[]>(IMAGING_KEY, clinicDbId, []).filter(
    (i) => i.patientId === patientId
  );
}

export async function persistPatientImage(
  image: Omit<StoredPatientImage, 'persistedAt'>,
  clinicDbId?: string | null
): Promise<StoredPatientImage> {
  const row: StoredPatientImage = {
    ...image,
    persistedAt: new Date().toISOString(),
  };
  const existing = await readPhiJson<StoredPatientImage[]>(IMAGING_KEY, clinicDbId, []);
  await writePhiJson(IMAGING_KEY, [row, ...existing].slice(0, 80), clinicDbId);

  if (clinicDbId) {
    if (!isSupabaseConfigured()) {
      throw new Error('Clinic image could not be confirmed. Please retry before closing this visit.');
    }
    const sb = getSupabase();
    if (!sb) {
      throw new Error('Clinic image could not be confirmed. Please retry before closing this visit.');
    }
    const { error } = await sb.from('clinical_patient_images').insert({
      id: image.id,
      clinic_id: clinicDbId,
      patient_id: image.patientId,
      patient_name: image.patientName,
      target_tooth_id: image.targetToothId ?? null,
      title: image.title,
      image_url: image.imageUrl,
      clinical_notes: image.clinicalNotes ?? '',
    });
    if (error) {
      console.warn('[AuraSmile] clinic image save failed:', error.message);
      throw new Error('Clinic image could not be confirmed. Please retry before closing this visit.');
    }
  }

  return row;
}

export async function syncRemotePatientImagesForPatient(
  patientId: string,
  clinicDbId?: string | null
): Promise<StoredPatientImage[]> {
  const local = await readPhiJson<StoredPatientImage[]>(IMAGING_KEY, clinicDbId, []);
  const localForPatient = local.filter((image) => image.patientId === patientId);
  if (!clinicDbId || !isSupabaseConfigured()) {
    return localForPatient;
  }
  const sb = getSupabase();
  if (!sb) return localForPatient;

  try {
    // Add 8-second timeout for sync operations
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Sync timeout: using local records')), 8000)
    );

    const { data, error } = await Promise.race([
      sb
        .from('clinical_patient_images')
        .select('*')
        .eq('clinic_id', clinicDbId)
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false }),
      timeoutPromise,
    ]);

    if (error || !data || data.length === 0) {
      return localForPatient;
    }

    const remoteImages: StoredPatientImage[] = data.map((row) => ({
      id: row.id,
      patientId: row.patient_id,
      patientName: row.patient_name ?? '',
      targetToothId: row.target_tooth_id ?? undefined,
      title: row.title ?? '',
      captureDate: row.created_at ? new Date(row.created_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      imageUrl: row.image_url,
      clinicalNotes: row.clinical_notes ?? '',
      persistedAt: row.created_at ?? new Date().toISOString(),
    }));

    const existing = readLocalJson<StoredPatientImage[]>(IMAGING_KEY, []);
    const mergedMap = new Map<string, StoredPatientImage>();
    for (const r of remoteImages) mergedMap.set(r.id, r);
    for (const l of existing) mergedMap.set(l.id, l);
    const merged = Array.from(mergedMap.values()).slice(0, 80);
    try {
      await writePhiJson(IMAGING_KEY, merged, clinicDbId);
    } catch (err) {
      console.warn('[AuraSmile] encrypted imaging cache update failed:', err);
    }

    return remoteImages;
  } catch (err) {
    console.warn('[AuraSmile] failed syncing remote patient images:', err);
    return localForPatient;
  }
}

/** Persist consent locally for recovery, then require clinic-record confirmation in live mode. */
export async function persistConsent(
  payload: ConsentPersistPayload
): Promise<ClinicalPersistenceResult> {
  const id = `consent-${Date.now()}`;
  const localRow = { id, ...payload, persistedAt: new Date().toISOString() };
  const existing = await readPhiJson<typeof localRow[]>(CONSENT_KEY, payload.clinicDbId, []);
  try {
    await writePhiJson(CONSENT_KEY, [localRow, ...existing].slice(0, 200), payload.clinicDbId);
  } catch {
    return { ok: false, error: SAVE_RETRY_MESSAGE, id };
  }

  if (!payload.clinicDbId) {
    return { ok: true, storage: 'local', id };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, error: SAVE_RETRY_MESSAGE, id };
  }

  const sb = getSupabase();
  if (!sb) return { ok: false, error: SAVE_RETRY_MESSAGE, id };

  const { error } = await sb.from('clinical_consents').insert({
    id,
    clinic_id: payload.clinicDbId || null,
    patient_id: payload.patientId,
    patient_mrn: payload.patientMrn,
    patient_name: payload.patientName,
    procedure_code: payload.procedureCode,
    procedure_title: payload.procedureTitle,
    doctor_name: payload.doctorName,
    doctor_registration: payload.doctorRegistration,
    branch_id: payload.branchId,
    signed_at: payload.signedAtIso,
    audit_hash: payload.auditHash,
    signature_data_url: payload.signatureDataUrl,
    medical_alerts_summary: payload.medicalAlertsSummary,
  });

  if (error) {
    console.warn('[AuraSmile] Consent clinic save failed:', error.message);
    return { ok: false, error: SAVE_RETRY_MESSAGE, id };
  }

  return { ok: true, storage: 'local+supabase', id };
}

export function listLocalConsents(clinicDbId?: string | null): ConsentPersistPayload[] {
  return readPhiMemory<ConsentPersistPayload[]>(CONSENT_KEY, clinicDbId, []);
}

export function saveTreatmentSession(snapshot: TreatmentSessionSnapshot): void {
  writeLocalJson(SESSION_KEY, snapshot);
}

export function loadTreatmentSession(): TreatmentSessionSnapshot | null {
  return readLocalJson<TreatmentSessionSnapshot | null>(SESSION_KEY, null);
}

export function clearTreatmentSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function appendTreatmentAction(label: string): TreatmentSessionSnapshot | null {
  const current = loadTreatmentSession();
  if (!current) return null;
  const now = new Date().toISOString();
  const next: TreatmentSessionSnapshot = {
    ...current,
    lastActionAtIso: now,
    lastActionLabel: label,
    actions: [...current.actions, { at: now, label }].slice(-80),
  };
  saveTreatmentSession(next);
  return next;
}
