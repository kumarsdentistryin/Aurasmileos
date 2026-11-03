import type {
  LabOrder,
  LabOrderStatus,
  LabPartnerName,
  RestorationType,
  VitaShade,
} from '../domain/lab';
import { getSupabase, isSupabaseConfigured } from './supabase';
import {
  readEncryptedJson,
  writeEncryptedJson,
  setEncryptedStorageContext,
} from './encryptedStorage';

import { MOCK_LAB_ORDERS } from '../data/mockPhase2Data';

const LOCAL_KEY = 'aurasmile.labOrders.v1';

function scope(clinicId: string | null | undefined): string {
  return clinicId || 'demo';
}

// Memory cache for lab orders
const labCache = new Map<string, LabOrder[]>();

export function setLabOrderStorageContext(clinicDbId: string | null, isDemo: boolean): void {
  setEncryptedStorageContext(clinicDbId, isDemo);
  if (!clinicDbId || isDemo) {
    labCache.clear();
  }
}

export async function readLocalAsync(clinicId: string | null | undefined): Promise<LabOrder[]> {
  const key = `${LOCAL_KEY}:${scope(clinicId)}`;
  const cached = labCache.get(key);
  if (cached && cached.length > 0) return cached;
  
  const rows = await readEncryptedJson<LabOrder[]>(key, []);
  if (rows.length === 0 && scope(clinicId) === 'demo') {
    labCache.set(key, MOCK_LAB_ORDERS);
    return MOCK_LAB_ORDERS;
  }
  labCache.set(key, rows);
  return rows;
}

function readLocal(clinicId: string | null | undefined): LabOrder[] {
  const key = `${LOCAL_KEY}:${scope(clinicId)}`;
  const cached = labCache.get(key);
  if (cached && cached.length > 0) return cached;
  if (scope(clinicId) === 'demo') {
    labCache.set(key, MOCK_LAB_ORDERS);
    return MOCK_LAB_ORDERS;
  }
  return cached || [];
}

export async function writeLocalAsync(clinicId: string | null | undefined, rows: LabOrder[]): Promise<void> {
  const key = `${LOCAL_KEY}:${scope(clinicId)}`;
  const bounded = rows.slice(0, 400);
  labCache.set(key, bounded);
  await writeEncryptedJson(key, bounded);
}

function writeLocal(clinicId: string | null | undefined, rows: LabOrder[]): void {
  const key = `${LOCAL_KEY}:${scope(clinicId)}`;
  const bounded = rows.slice(0, 400);
  labCache.set(key, bounded);
  // Fire-and-forget async write
  writeEncryptedJson(key, bounded).catch(err => {
    console.error('[AuraSmile PHI] Lab order write failed:', err);
  });
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `lab-${Date.now()}`;
}

function useCloud(clinicId: string | null | undefined): boolean {
  return Boolean(clinicId && isSupabaseConfigured());
}

type DbLab = {
  id: string;
  clinic_id: string;
  patient_id: string | null;
  patient_name: string;
  doctor_name: string;
  lab_partner: string;
  tooth_id: number;
  restoration_type: string;
  primary_shade: string;
  cervical_shade: string | null;
  incisal_translucency: string;
  status: string;
  order_date: string;
  expected_delivery_date: string;
  patient_appointment_date: string;
  warranty_years: number;
  warranty_card_number: string | null;
  lab_cost_paise: number;
  notes: string | null;
};

function rowToOrder(row: DbLab): LabOrder {
  return {
    id: row.id,
    patientId: row.patient_id || '',
    patientName: row.patient_name,
    doctorName: row.doctor_name,
    labPartner: row.lab_partner as LabPartnerName,
    toothId: row.tooth_id as LabOrder['toothId'],
    restorationType: row.restoration_type as RestorationType,
    primaryShade: row.primary_shade as VitaShade,
    cervicalShade: (row.cervical_shade as VitaShade) || undefined,
    incisalTranslucency: (row.incisal_translucency as LabOrder['incisalTranslucency']) || 'HIGH',
    status: row.status as LabOrderStatus,
    orderDate: row.order_date,
    expectedDeliveryDate: row.expected_delivery_date,
    patientAppointmentDate: row.patient_appointment_date,
    warrantyYears: row.warranty_years,
    warrantyCardNumber: row.warranty_card_number || undefined,
    labCostPaise: Number(row.lab_cost_paise),
    notes: row.notes || undefined,
  };
}

function orderToInsert(clinicId: string, order: LabOrder) {
  return {
    id: order.id,
    clinic_id: clinicId,
    patient_id: order.patientId || null,
    patient_name: order.patientName,
    doctor_name: order.doctorName,
    lab_partner: order.labPartner,
    tooth_id: order.toothId,
    restoration_type: order.restorationType,
    primary_shade: order.primaryShade,
    cervical_shade: order.cervicalShade ?? null,
    incisal_translucency: order.incisalTranslucency,
    status: order.status,
    order_date: order.orderDate,
    expected_delivery_date: order.expectedDeliveryDate,
    patient_appointment_date: order.patientAppointmentDate,
    warranty_years: order.warrantyYears,
    warranty_card_number: order.warrantyCardNumber ?? null,
    lab_cost_paise: order.labCostPaise,
    notes: order.notes ?? null,
  };
}

export async function listLabOrders(clinicId: string | null): Promise<LabOrder[]> {
  if (!useCloud(clinicId)) return readLocal(clinicId);
  const sb = getSupabase();
  if (!sb || !clinicId) return readLocal(clinicId);

  const { data, error } = await sb
    .from('lab_orders')
    .select('*')
    .eq('clinic_id', clinicId)
    .order('order_date', { ascending: false });

  if (error || !data) return readLocal(clinicId);
  const rows = (data as DbLab[]).map(rowToOrder);
  writeLocal(clinicId, rows);
  return rows;
}

export function countOpenLabOrders(orders: LabOrder[]): number {
  return orders.filter(
    (o) =>
      o.status === 'SENT_TO_LAB' ||
      o.status === 'IN_FABRICATION' ||
      o.status === 'RECEIVED_IN_CLINIC' ||
      o.status === 'TRY_IN_SCHEDULED'
  ).length;
}

export async function countPendingLabSlips(clinicId: string | null): Promise<number> {
  const orders = await listLabOrders(clinicId);
  return countOpenLabOrders(orders);
}

export async function createLabOrder(
  clinicId: string | null,
  input: Omit<LabOrder, 'id'>
): Promise<{ ok: true; order: LabOrder } | { ok: false; error: string }> {
  const order: LabOrder = { id: newId(), ...input };

  if (!useCloud(clinicId) || !clinicId) {
    writeLocal(clinicId, [order, ...readLocal(clinicId)]);
    return { ok: true, order };
  }
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'Lab slip could not be saved with the clinic record. Please retry.' };

  const { error } = await sb.from('lab_orders').insert(orderToInsert(clinicId, order));
  if (error) return { ok: false, error: 'Lab slip could not be saved with the clinic record. Please retry.' };
  writeLocal(clinicId, [order, ...readLocal(clinicId)]);
  return { ok: true, order };
}

export async function updateLabOrderStatus(
  clinicId: string | null,
  orderId: string,
  status: LabOrderStatus
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!useCloud(clinicId) || !clinicId) {
    const next = readLocal(clinicId).map((o) => (o.id === orderId ? { ...o, status } : o));
    writeLocal(clinicId, next);
    return { ok: true };
  }
  const sb = getSupabase();
  if (!sb) return { ok: false, error: 'Lab status could not be saved with the clinic record. Please retry.' };

  const { error } = await sb
    .from('lab_orders')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', orderId)
    .eq('clinic_id', clinicId);

  if (error) return { ok: false, error: 'Lab status could not be saved with the clinic record. Please retry.' };
  const next = readLocal(clinicId).map((o) => (o.id === orderId ? { ...o, status } : o));
  writeLocal(clinicId, next);
  return { ok: true };
}
