import type { DentalMaterial, StockLedgerEntry } from '../domain/inventory';
import {
  deductCaseMaterials,
  ledgerEntryFromDeduction,
  procedureIdToPreset,
} from '../domain/inventory';
import { MOCK_INVENTORY_MATERIALS } from '../data/mockPhase2Data';
import {
  readEncryptedJson,
  writeEncryptedJson,
  setEncryptedStorageContext,
} from './encryptedStorage';

const STOCK_KEY = 'aurasmile.inventoryStock.v1';
const LEDGER_KEY = 'aurasmile.inventoryLedger.v1';
const AUTO_DED_KEY = 'aurasmile.inventoryAutoDeductions.v1';

/** Active clinic scope for stock/ledger keys (set by InventoryManager / billing). */
let activeClinicScope: string = 'demo';

export function setInventoryClinicScope(clinicId: string | null | undefined): void {
  activeClinicScope = clinicId?.trim() || 'demo';
}

export function getInventoryClinicScope(): string {
  return activeClinicScope;
}

function stockKey(scope = activeClinicScope): string {
  return `${STOCK_KEY}:${scope}`;
}
function ledgerKey(scope = activeClinicScope): string {
  return `${LEDGER_KEY}:${scope}`;
}
function autoDedKey(scope = activeClinicScope): string {
  return `${AUTO_DED_KEY}:${scope}`;
}

// Memory cache for inventory data
const inventoryCache = new Map<string, DentalMaterial[]>();
const ledgerCache = new Map<string, StockLedgerEntry[]>();
const autoDedCache = new Map<string, AutoDeductionEntry[]>();

export function setInventoryStorageContext(clinicDbId: string | null, isDemo: boolean): void {
  setEncryptedStorageContext(clinicDbId, isDemo);
  if (!clinicDbId || isDemo) {
    inventoryCache.clear();
    ledgerCache.clear();
    autoDedCache.clear();
  }
}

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

/**
 * Load stock for the active clinic scope.
 * In live mode: ONLY load from encrypted storage, NEVER seed demo data.
 * In demo mode: Allow demo seed for convenience.
 */
export async function loadInventoryStockAsync(opts?: { seedDemoIfEmpty?: boolean }): Promise<DentalMaterial[]> {
  const seed = opts?.seedDemoIfEmpty ?? false;
  const key = stockKey();
  
  // Check cache first
  if (inventoryCache.has(key)) {
    return inventoryCache.get(key)!;
  }
  
  // In demo mode, allow seeding
  if (activeClinicScope === 'demo' && seed) {
    const saved = readLocalJson<DentalMaterial[] | null>(key, null);
    if (saved && saved.length > 0) {
      inventoryCache.set(key, saved);
      return saved;
    }
    const seeded = MOCK_INVENTORY_MATERIALS.map((m) => ({ ...m }));
    writeLocalJson(key, seeded);
    inventoryCache.set(key, seeded);
    return seeded;
  }
  
  // In live mode: load from encrypted storage only
  const saved = await readEncryptedJson<DentalMaterial[] | null>(key, null);
  if (saved && saved.length > 0) {
    inventoryCache.set(key, saved);
    return saved;
  }
  
  return [];
}

export function loadInventoryStock(opts?: { seedDemoIfEmpty?: boolean }): DentalMaterial[] {
  const key = stockKey();
  const cached = inventoryCache.get(key);
  if (cached) return cached;
  
  // Sync fallback for backward compat - will be replaced by async call
  const seed = opts?.seedDemoIfEmpty ?? true;
  if (activeClinicScope === 'demo' && seed) {
    const saved = readLocalJson<DentalMaterial[] | null>(key, null);
    if (saved && saved.length > 0) {
      inventoryCache.set(key, saved);
      return saved;
    }
    const seeded = MOCK_INVENTORY_MATERIALS.map((m) => ({ ...m }));
    writeLocalJson(key, seeded);
    inventoryCache.set(key, seeded);
    return seeded;
  }
  
  return [];
}

export async function saveInventoryStockAsync(materials: DentalMaterial[]): Promise<void> {
  const key = stockKey();
  inventoryCache.set(key, materials);
  
  if (activeClinicScope === 'demo') {
    writeLocalJson(key, materials);
  } else {
    await writeEncryptedJson(key, materials);
  }
  
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('aurasmile:inventory_updated'));
  }
}

export function saveInventoryStock(materials: DentalMaterial[]): void {
  const key = stockKey();
  inventoryCache.set(key, materials);
  
  // Fire-and-forget async write
  saveInventoryStockAsync(materials).catch(err => {
    console.error('[AuraSmile PHI] Inventory save failed:', err);
  });
}

export function loadInventoryLedger(): StockLedgerEntry[] {
  return readLocalJson<StockLedgerEntry[]>(ledgerKey(), []);
}

export function appendInventoryLedger(entry: StockLedgerEntry): StockLedgerEntry[] {
  const next = [entry, ...loadInventoryLedger()].slice(0, 300);
  writeLocalJson(ledgerKey(), next);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('aurasmile:inventory_updated'));
  }
  return next;
}

/** Apply case material spend from a billed procedure (device ledger). */
export function applyCaseSpendFromProcedure(input: {
  procedureTitle: string;
  doctorName?: string;
  clinicDbId?: string | null;
}): { ok: boolean; spentPaise: number; label: string } {
  if (input.clinicDbId !== undefined) {
    setInventoryClinicScope(input.clinicDbId);
  }
  const preset = procedureIdToPreset(input.procedureTitle);
  if (!preset) return { ok: false, spentPaise: 0, label: input.procedureTitle };
  const materials = loadInventoryStock({ seedDemoIfEmpty: true });
  if (!materials.length) {
    return { ok: false, spentPaise: 0, label: input.procedureTitle };
  }
  const result = deductCaseMaterials(materials, preset);
  if (result.deductedItems.length === 0) {
    return { ok: false, spentPaise: 0, label: input.procedureTitle };
  }
  saveInventoryStock(result.updatedMaterials);
  appendInventoryLedger(
    ledgerEntryFromDeduction(
      preset,
      input.procedureTitle,
      result,
      input.doctorName
    )
  );
  appendAutoDeduction({
    atIso: new Date().toISOString(),
    patientName: input.doctorName,
    procedureTitle: input.procedureTitle,
    items: result.deductedItems.map((i) => ({
      itemName: i.name,
      quantity: i.quantity,
    })),
  });
  return {
    ok: true,
    spentPaise: result.totalDeductedCostPaise,
    label: input.procedureTitle,
  };
}

export type AutoDeductionEntry = {
  atIso: string;
  patientName?: string;
  procedureTitle: string;
  items: { itemName: string; quantity: number }[];
};

function appendAutoDeduction(entry: AutoDeductionEntry): void {
  const prev = readLocalJson<AutoDeductionEntry[]>(autoDedKey(), []);
  writeLocalJson(autoDedKey(), [entry, ...prev].slice(0, 50));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('aurasmile:inventory_updated'));
  }
}

export function listRecentAutoDeductions(limit = 10): AutoDeductionEntry[] {
  return readLocalJson<AutoDeductionEntry[]>(autoDedKey(), []).slice(0, limit);
}

/** Name-based deduction fallback when SKU recipe does not match. */
export function deductInventoryByItemNames(
  deductions: { itemName: string; quantity: number }[],
  meta?: { patientName?: string; procedureTitle?: string; clinicDbId?: string | null }
): { ok: boolean; summary: string } {
  if (meta?.clinicDbId !== undefined) {
    setInventoryClinicScope(meta.clinicDbId);
  }
  if (!deductions.length) return { ok: false, summary: '' };
  const materials = loadInventoryStock({ seedDemoIfEmpty: true });
  if (!materials.length) return { ok: false, summary: '' };
  let changed = false;
  let totalCostPaise = 0;
  const applied: { itemName: string; quantity: number }[] = [];
  const next = materials.map((m) => {
    const hit = deductions.find(
      (d) =>
        m.name.toLowerCase().includes(d.itemName.toLowerCase()) ||
        d.itemName.toLowerCase().includes(m.name.toLowerCase().slice(0, 8))
    );
    if (!hit) return m;
    changed = true;
    const qty = Math.ceil(hit.quantity);
    applied.push({ itemName: m.name, quantity: qty });
    totalCostPaise += m.unitCostPaise * qty;
    return {
      ...m,
      currentStock: Math.max(0, m.currentStock - qty),
    };
  });
  if (!changed) return { ok: false, summary: '' };
  saveInventoryStock(next);
  const label = meta?.procedureTitle || 'Procedure';
  appendInventoryLedger({
    id: `spend-name-${Date.now()}`,
    type: 'CASE_SPEND',
    label,
    quantity: applied.reduce((n, i) => n + i.quantity, 0),
    amountPaise: totalCostPaise,
    atIso: new Date().toISOString(),
    doctorName: meta?.patientName,
  });
  appendAutoDeduction({
    atIso: new Date().toISOString(),
    patientName: meta?.patientName,
    procedureTitle: label,
    items: applied,
  });
  const summary = applied.map((a) => `${a.quantity} ${a.itemName}`).join(', ');
  return { ok: true, summary };
}

export function resetInventoryDemo(): {
  materials: DentalMaterial[];
  ledger: StockLedgerEntry[];
} {
  const materials = MOCK_INVENTORY_MATERIALS.map((m) => ({ ...m }));
  writeLocalJson(stockKey(), materials);
  writeLocalJson(ledgerKey(), []);
  writeLocalJson(autoDedKey(), []);
  return { materials, ledger: [] };
}

export function clearInventoryForClinic(): void {
  writeLocalJson(stockKey(), []);
  writeLocalJson(ledgerKey(), []);
  writeLocalJson(autoDedKey(), []);
}
