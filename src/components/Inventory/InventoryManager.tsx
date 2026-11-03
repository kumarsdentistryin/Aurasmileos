import React, { useEffect, useMemo, useState } from 'react';
import {
  DentalMaterial,
  MaterialCategory,
  isExpiringSoon,
  isLowStock,
  deductCaseMaterials,
  ClinicalProcedurePreset,
  MaterialDeductionItem,
  recordPurchase,
  summarizeBoughtVsSpent,
  ledgerEntryFromDeduction,
  StockLedgerEntry,
} from '../../domain/inventory';
import { formatPaiseToInr } from '../../domain/financials';
import {
  appendInventoryLedger,
  listRecentAutoDeductions,
  loadInventoryLedger,
  loadInventoryStock,
  resetInventoryDemo,
  saveInventoryStock,
  setInventoryClinicScope,
} from '../../lib/inventoryPersistence';
import { Package, AlertTriangle, ArrowDownRight, RefreshCw, ShieldAlert, Layers, ShoppingCart, Trash2, Plus, X } from 'lucide-react';

interface InventoryManagerProps {
  clinicDbId?: string | null;
}

export const InventoryManager: React.FC<InventoryManagerProps> = ({ clinicDbId = null }) => {
  const isLive = Boolean(clinicDbId);

  const hydrate = () => {
    setInventoryClinicScope(clinicDbId);
    const next = loadInventoryStock({ seedDemoIfEmpty: !isLive });
    setMaterials(next);
    setLedger(loadInventoryLedger());
    setAutoDeductions(listRecentAutoDeductions(10));
    setBuySku(next[0]?.sku ?? '');
  };

  const [persistenceNotice, setPersistenceNotice] = useState<string | null>(null);
  const [materials, setMaterials] = useState<DentalMaterial[]>([]);
  const [ledger, setLedger] = useState<StockLedgerEntry[]>([]);
  const [autoDeductions, setAutoDeductions] = useState(() => listRecentAutoDeductions(10));
  const [lastDeductedItems, setLastDeductedItems] = useState<MaterialDeductionItem[]>([]);
  const [lastDeductedProcedure, setLastDeductedProcedure] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [buySku, setBuySku] = useState('');
  const [buyQty, setBuyQty] = useState(10);

  // New Custom SKU modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<MaterialCategory>('RESTORATIVE');
  const [newManufacturer, setNewManufacturer] = useState('');
  const [newBatch, setNewBatch] = useState('');
  const [newExpiry, setNewExpiry] = useState('');
  const [newUnitCostInr, setNewUnitCostInr] = useState(100);
  const [newInitialStock, setNewInitialStock] = useState(10);
  const [newReorderThreshold, setNewReorderThreshold] = useState(5);

  useEffect(() => {
    hydrate();
    const handleUpdate = () => hydrate();
    window.addEventListener('aurasmile:inventory_updated', handleUpdate);
    return () => {
      window.removeEventListener('aurasmile:inventory_updated', handleUpdate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicDbId]);

  const summary = useMemo(() => summarizeBoughtVsSpent(ledger), [ledger]);

  const persistStock = (next: DentalMaterial[]): boolean => {
    if (isLive) {
      setPersistenceNotice(
        'Clinic inventory changes are unavailable until the shared inventory record is connected. No change was made.'
      );
      return false;
    }
    setMaterials(next);
    saveInventoryStock(next);
    return true;
  };

  const handleSimulateDeduction = (procedure: ClinicalProcedurePreset, label: string) => {
    if (isLive) {
      persistStock(materials);
      return;
    }
    const result = deductCaseMaterials(materials, procedure);
    if (!persistStock(result.updatedMaterials)) return;
    setLastDeductedItems(result.deductedItems);
    setLastDeductedProcedure(label);
    const entry = ledgerEntryFromDeduction(procedure, label, result);
    setLedger(appendInventoryLedger(entry));
    setAutoDeductions(listRecentAutoDeductions(10));
  };

  const handlePurchase = () => {
    if (isLive) {
      persistStock(materials);
      return;
    }
    const { materials: next, entry } = recordPurchase(materials, buySku, buyQty);
    if (!entry) return;
    persistStock(next);
    setLedger(appendInventoryLedger(entry));
  };

  const handleRestockAll = () => {
    if (isLive) {
      persistStock(materials);
      return;
    }
    setInventoryClinicScope(clinicDbId);
    const reset = resetInventoryDemo();
    setMaterials(reset.materials);
    setLedger(reset.ledger);
    setBuySku(reset.materials[0]?.sku ?? '');
    setLastDeductedItems([]);
    setLastDeductedProcedure(null);
    setAutoDeductions([]);
  };

  const handleClearAllStock = () => {
    if (isLive) {
      persistStock(materials);
      return;
    }
    if (confirm('Clear all items from this inventory register? You can add your own real materials or reload standard dental templates.')) {
      persistStock([]);
      setLedger([]);
      setLastDeductedItems([]);
      setLastDeductedProcedure(null);
      setAutoDeductions([]);
    }
  };

  const handleAddNewMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLive) {
      persistStock(materials);
      return;
    }
    if (!newName.trim() || !newSku.trim()) {
      alert('Please provide at least a material name and unique SKU code.');
      return;
    }

    const trimmedSku = newSku.trim().toUpperCase();
    if (materials.some((m) => m.sku === trimmedSku)) {
      alert(`SKU "${trimmedSku}" already exists. Please choose a unique SKU.`);
      return;
    }

    const createdItem: DentalMaterial = {
      id: `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sku: trimmedSku,
      name: newName.trim(),
      category: newCategory,
      manufacturer: newManufacturer.trim() || 'Standard Medical',
      batchNumber: newBatch.trim() || `B-${new Date().getFullYear()}`,
      expiryDate: newExpiry || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      unitCostPaise: Math.round(newUnitCostInr * 100),
      currentStock: Number(newInitialStock) || 0,
      reorderThreshold: Number(newReorderThreshold) || 5,
      packageUnit: 'units',
    };

    const next = [createdItem, ...materials];
    persistStock(next);
    if (!buySku) setBuySku(createdItem.sku);

    // Reset modal form
    setNewSku('');
    setNewName('');
    setNewManufacturer('');
    setNewBatch('');
    setNewExpiry('');
    setNewUnitCostInr(100);
    setNewInitialStock(10);
    setNewReorderThreshold(5);
    setShowAddModal(false);
  };

  const filtered =
    filterCategory === 'ALL'
      ? materials
      : materials.filter((m) => m.category === filterCategory);

  const lowStockCount = materials.filter((m) => isLowStock(m)).length;
  const expiringSoonCount = materials.filter((m) => isExpiringSoon(m, 45)).length;

  return (
    <div className="space-y-4">
      {persistenceNotice && (
        <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
          {persistenceNotice}
        </div>
      )}
      <div
        role="status"
        className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-medium text-slate-700 flex items-center justify-between shadow-2xs"
      >
        <span>
          Real-time Consumables & Material Ledger · Auto-deducts on clinical completion (RCT, Composite, Surgery).
        </span>
        <span className="text-[10px] text-teal-700 font-semibold font-mono">
          {materials.length} SKUs Active
        </span>
      </div>

      {materials.length === 0 && (
        <div className="surface-card p-10 text-center max-w-lg mx-auto">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-4 text-base font-bold text-slate-900">
            {isLive ? 'No stock for this clinic yet' : 'No stock on this device yet'}
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-slate-500">
            {isLive
              ? 'Live clinics start empty — we do not import demo SKUs. Load a starter list, then record real purchases as consignments arrive.'
              : 'New clinics start empty. Load a starter SKU list for Indian operatories, then record purchases as consignments arrive.'}
          </p>
          <button
            type="button"
            onClick={handleRestockAll}
            className="tactile-btn mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-brand)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)]"
          >
            <RefreshCw className="h-4 w-4" />
            Load starter inventory
          </button>
        </div>
      )}

      {materials.length > 0 && (
      <>
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4 rounded-[2px] border border-slate-300">
        <div className="flex items-center space-x-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-[2px] border border-slate-900 bg-slate-900 text-white">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-mono text-base font-extrabold uppercase tracking-tight text-slate-900">
              [ CLINICAL MATERIAL INVENTORY // STOCK REGISTER ]
            </h2>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              LEDGER AUDIT · FIFO RECIPE AUTO-DEDUCTION · 45-DAY EXPIRY RADAR
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="tactile-btn flex items-center space-x-1.5 rounded-[2px] bg-slate-900 px-3 py-1.5 font-mono text-xs font-bold uppercase text-white hover:bg-slate-800"
            title="Register a new custom SKU"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>+ ADD SKU</span>
          </button>
          <button
            type="button"
            onClick={handleClearAllStock}
            className="tactile-btn flex items-center space-x-1.5 rounded border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            title="Clear all stock items"
          >
            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
            <span>Clear Stock</span>
          </button>
          <button
            type="button"
            onClick={handleRestockAll}
            className="tactile-btn flex items-center space-x-1.5 rounded border border-slate-300 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{isLive ? 'Load Starter SKUs' : 'Reset Demo Stock'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="surface-card p-3">
          <span className="text-[11px] font-semibold uppercase text-slate-500">Bought</span>
          <div className="mt-0.5 font-mono text-base font-bold text-slate-900">
            {formatPaiseToInr(summary.boughtPaise)}
          </div>
          <p className="text-[11px] text-slate-400">{summary.purchaseCount} purchases</p>
        </div>
        <div className="surface-card p-3">
          <span className="text-[11px] font-semibold uppercase text-slate-500">Spent (cases)</span>
          <div className="mt-0.5 font-mono text-base font-bold text-rose-800">
            {formatPaiseToInr(summary.spentPaise)}
          </div>
          <p className="text-[11px] text-slate-400">{summary.spendCount} case deductions</p>
        </div>
        <div className="surface-card p-3">
          <span className="text-[11px] font-semibold uppercase text-slate-500">Net (bought − spent)</span>
          <div className="mt-0.5 font-mono text-base font-bold text-[var(--color-brand)]">
            {formatPaiseToInr(summary.netPaise)}
          </div>
        </div>
      </div>

      {lowStockCount > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-700 mt-0.5 shrink-0" />
          <div>
            <div className="text-xs font-bold text-rose-900">
              Low stock items · {lowStockCount}
            </div>
            <p className="text-[11px] text-rose-800 mt-0.5 leading-relaxed">
              {materials
                .filter((m) => isLowStock(m))
                .slice(0, 5)
                .map((m) => m.name)
                .join(' · ')}
              {lowStockCount > 5 ? '…' : ''}
            </p>
          </div>
        </div>
      )}

      <div className="surface-card space-y-3 p-4">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
          <ShoppingCart className="h-4 w-4 text-[var(--color-brand)]" />
          Record purchase (bought)
        </h3>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-[11px] text-slate-600">
            SKU
            <select
              value={buySku}
              onChange={(e) => setBuySku(e.target.value)}
              className="mt-1 block rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs"
            >
              {materials.map((m) => (
                <option key={m.sku} value={m.sku}>
                  {m.sku} · {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[11px] text-slate-600">
            Qty
            <input
              type="number"
              min={1}
              value={buyQty}
              onChange={(e) => setBuyQty(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 block w-20 rounded-md border border-slate-200 px-2 py-1.5 text-xs"
            />
          </label>
          <button
            type="button"
            onClick={handlePurchase}
            className="tactile-btn rounded-md bg-[var(--color-brand)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--color-brand-hover)]"
          >
            Add stock
          </button>
        </div>
      </div>

      <div className="surface-card space-y-3 border-slate-200 p-4">
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-800">
            <Layers className="h-4 w-4 text-[var(--color-brand)]" />
            Case spend (auto-deduct)
          </h3>
          <p className="text-[11px] text-slate-500">
            Simulates chairside completion — decrements recipe SKUs and logs spend
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleSimulateDeduction('MOLAR_RCT', 'Molar Endodontic RCT')}
            className="tactile-btn flex items-center gap-1 rounded bg-[var(--color-brand)] px-3 py-1.5 text-xs font-bold text-white"
          >
            <ArrowDownRight className="h-3.5 w-3.5" />
            Deduct Molar RCT
          </button>
          <button
            type="button"
            onClick={() =>
              handleSimulateDeduction('CLASS_II_COMPOSITE', 'Class II Composite Restoration')
            }
            className="tactile-btn flex items-center gap-1 rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
          >
            <ArrowDownRight className="h-3.5 w-3.5" />
            Deduct Composite
          </button>
          <button
            type="button"
            onClick={() =>
              handleSimulateDeduction('SURGICAL_EXTRACTION', 'Surgical Extraction')
            }
            className="tactile-btn flex items-center gap-1 rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
          >
            <ArrowDownRight className="h-3.5 w-3.5" />
            Deduct Surgical
          </button>
        </div>

        {lastDeductedProcedure && (
          <div className="flex items-start justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              <span className="font-bold text-slate-900">Spent for {lastDeductedProcedure}:</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {lastDeductedItems.map((item) => (
                  <span
                    key={item.sku}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-800"
                  >
                    <span>{item.name}:</span>
                    <strong className="text-rose-700">-{item.quantity}</strong>
                    <span className="text-slate-400">({formatPaiseToInr(item.costPaise)})</span>
                  </span>
                ))}
              </div>
            </div>
            <div className="shrink-0 text-right">
              <span className="text-[11px] text-slate-500">Case cost</span>
              <div className="font-mono text-sm font-bold text-slate-900">
                {formatPaiseToInr(lastDeductedItems.reduce((acc, i) => acc + i.costPaise, 0))}
              </div>
            </div>
          </div>
        )}
      </div>

      {ledger.length > 0 && (
        <div className="surface-card space-y-2 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Ledger (latest)
          </h3>
          <ul className="divide-y divide-slate-100 text-xs">
            {ledger.slice(0, 8).map((e) => (
              <li key={e.id} className="flex items-center justify-between py-1.5">
                <span className="text-slate-700">
                  <span
                    className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      e.type === 'PURCHASE'
                        ? 'bg-teal-50 text-teal-800'
                        : 'bg-rose-50 text-rose-800'
                    }`}
                  >
                    {e.type === 'PURCHASE' ? 'BUY' : 'SPEND'}
                  </span>
                  {e.label}
                  {e.doctorName ? (
                    <span className="text-slate-400"> · {e.doctorName}</span>
                  ) : null}
                </span>
                <span className="font-mono font-semibold text-slate-900">
                  {e.type === 'PURCHASE' ? '+' : '−'}
                  {formatPaiseToInr(e.amountPaise)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="surface-card flex items-center justify-between p-3.5 rounded-[2px] border border-slate-300">
          <div>
            <span className="clinical-label">ACTIVE INVENTORY // SKUS</span>
            <div className="mt-1 font-mono text-lg font-bold text-slate-900">
              {materials.length} <span className="text-xs font-normal text-slate-500">UNITS</span>
            </div>
          </div>
          <Package className="h-6 w-6 text-slate-400" />
        </div>
        <div className="surface-card flex items-center justify-between p-3.5 rounded-[2px] border border-amber-300 bg-amber-50/30">
          <div>
            <span className="clinical-label text-amber-900">RADAR // 45-DAY EXPIRY</span>
            <div className="mt-1 font-mono text-lg font-bold text-amber-900">
              {expiringSoonCount} <span className="text-xs font-normal text-amber-700">ALERT</span>
            </div>
          </div>
          <AlertTriangle className="h-6 w-6 text-amber-600" />
        </div>
        <div className="surface-card flex items-center justify-between p-3.5 rounded-[2px] border border-rose-300 bg-rose-50/30">
          <div>
            <span className="clinical-label text-rose-900">TRIGGER // LOW STOCK</span>
            <div className="mt-1 font-mono text-lg font-bold text-rose-900">
              {lowStockCount} <span className="text-xs font-normal text-rose-700">REORDER</span>
            </div>
          </div>
          <ShieldAlert className="h-6 w-6 text-rose-600" />
        </div>
      </div>

      <div className="surface-card space-y-3 p-4 rounded-[2px] border border-slate-300">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
          <span className="clinical-label">
            STOCK REGISTER // AUDIT & REORDER THRESHOLDS
          </span>
          <select
            aria-label="Filter material inventory by category"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-[2px] border border-slate-300 bg-white px-2 py-1 font-mono text-xs font-semibold text-slate-800"
          >
            <option value="ALL">ALL CATEGORIES</option>
            <option value="ENDODONTICS">ENDODONTICS</option>
            <option value="LOCAL_ANESTHESIA">LOCAL ANESTHESIA</option>
            <option value="RESTORATIVE">RESTORATIVE</option>
            <option value="SURGERY">SURGERY</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full rounded-[2px] border border-slate-300 text-left text-xs">
            <thead className="border-b border-slate-300 bg-slate-100 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-900">
              <tr>
                <th className="p-2.5">SKU & MATERIAL</th>
                <th className="p-2.5">CATEGORY</th>
                <th className="p-2.5">BATCH</th>
                <th className="p-2.5">EXPIRY</th>
                <th className="p-2.5 text-right">UNIT COST</th>
                <th className="p-2.5 text-center">CURRENT STOCK</th>
                <th className="p-2.5 text-center">TELEMETRY STATUS</th>
                <th className="p-2.5 text-center w-12">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((m) => {
                const low = isLowStock(m);
                const expiring = isExpiringSoon(m, 45);
                return (
                  <tr key={m.id} className="bg-white">
                    <td className="p-2.5">
                      <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-1.5">
                        {m.name}
                        {low && (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-rose-800">
                            LOW STOCK
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">{m.sku}</div>
                    </td>
                    <td className="p-2.5 text-slate-600">
                      {m.category}
                      <div className="text-[10px] text-slate-400">{m.manufacturer}</div>
                    </td>
                    <td className="p-2.5 font-mono text-slate-700">{m.batchNumber}</td>
                    <td className={`p-2.5 ${expiring ? 'font-semibold text-amber-700' : 'text-slate-700'}`}>
                      {m.expiryDate}
                    </td>
                    <td className="p-2.5 text-right font-mono">{formatPaiseToInr(m.unitCostPaise)}</td>
                    <td className="p-2.5 text-center font-mono font-bold">{m.currentStock}</td>
                    <td className="p-2.5 text-center">
                      {low ? (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                          REORDER
                        </span>
                      ) : expiring ? (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          EXPIRING
                        </span>
                      ) : (
                        <span className="rounded bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                          OK
                        </span>
                      )}
                    </td>
                    <td className="p-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Remove "${m.name}" (${m.sku}) from stock?`)) {
                            persistStock(materials.filter((item) => item.id !== m.id));
                          }
                        }}
                        className="tactile-btn rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete this SKU"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {autoDeductions.length > 0 && (
        <div className="surface-card space-y-2 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Recent auto-deductions
          </h3>
          <ul className="divide-y divide-slate-100">
            {autoDeductions.map((entry, idx) => (
              <li key={`${entry.atIso}-${idx}`} className="py-2 text-[12px]">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-semibold text-slate-800">{entry.procedureTitle}</span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {new Date(entry.atIso).toLocaleString()}
                  </span>
                </div>
                {entry.patientName && (
                  <div className="text-slate-500 text-[11px]">{entry.patientName}</div>
                )}
                <div className="text-slate-600 mt-0.5">
                  {entry.items.map((i) => `${i.quantity}× ${i.itemName}`).join(' · ')}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      </>
      )}

      {/* Add Custom SKU Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="surface-card w-full max-w-md p-5 shadow-xl animate-[workspaceIn_150ms_ease-out]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center space-x-2">
                <div className="flex h-7 w-7 items-center justify-center rounded bg-teal-50 text-[var(--color-brand)]">
                  <Plus className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Add Clinic Material / SKU</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="tactile-btn rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddNewMaterial} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700">Material Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 3M ESPE RelyX Luting Cement"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs focus:border-[var(--color-brand)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">SKU Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. CEM-RELYX-01"
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value.toUpperCase())}
                    className="mt-1 w-full font-mono rounded border border-slate-200 px-2.5 py-1.5 text-xs focus:border-[var(--color-brand)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as MaterialCategory)}
                    className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs focus:border-[var(--color-brand)] focus:outline-none"
                  >
                    <option value="RESTORATIVE">Restorative</option>
                    <option value="ENDODONTICS">Endodontics</option>
                    <option value="LOCAL_ANESTHESIA">Local Anesthesia</option>
                    <option value="SURGERY">Surgery</option>
                    <option value="PROSTHODONTICS">Prosthodontics</option>
                    <option value="PREVENTIVE">Preventive</option>
                    <option value="STERILIZATION">Sterilization</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">Manufacturer</label>
                  <input
                    type="text"
                    placeholder="e.g. 3M ESPE, Dentsply"
                    value={newManufacturer}
                    onChange={(e) => setNewManufacturer(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs focus:border-[var(--color-brand)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">Batch Number</label>
                  <input
                    type="text"
                    placeholder="e.g. B-2026-90"
                    value={newBatch}
                    onChange={(e) => setNewBatch(e.target.value)}
                    className="mt-1 w-full font-mono rounded border border-slate-200 px-2.5 py-1.5 text-xs focus:border-[var(--color-brand)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">Unit Cost (₹)</label>
                  <input
                    type="number"
                    min={1}
                    value={newUnitCostInr}
                    onChange={(e) => setNewUnitCostInr(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 w-full font-mono rounded border border-slate-200 px-2 py-1.5 text-xs focus:border-[var(--color-brand)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">Initial Qty</label>
                  <input
                    type="number"
                    min={0}
                    value={newInitialStock}
                    onChange={(e) => setNewInitialStock(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full font-mono rounded border border-slate-200 px-2 py-1.5 text-xs focus:border-[var(--color-brand)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">Reorder Alert</label>
                  <input
                    type="number"
                    min={1}
                    value={newReorderThreshold}
                    onChange={(e) => setNewReorderThreshold(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 w-full font-mono rounded border border-slate-200 px-2 py-1.5 text-xs focus:border-[var(--color-brand)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700">Expiry Date</label>
                <input
                  type="date"
                  value={newExpiry}
                  onChange={(e) => setNewExpiry(e.target.value)}
                  className="mt-1 w-full font-mono rounded border border-slate-200 px-2.5 py-1.5 text-xs focus:border-[var(--color-brand)] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="tactile-btn rounded border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="tactile-btn rounded bg-[var(--color-brand)] px-4 py-1.5 text-xs font-bold text-white hover:bg-[var(--color-brand-hover)]"
                >
                  Save Material
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
