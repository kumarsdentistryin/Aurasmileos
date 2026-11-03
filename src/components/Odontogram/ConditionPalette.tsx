import React from 'react';
import { ToothCondition } from '../../domain/types';
import { conditionTaxonomyKind } from '../../domain/toothTaxonomy';

interface ConditionPaletteProps {
  selectedCondition: ToothCondition;
  onSelectCondition: (cond: ToothCondition) => void;
}

interface ConditionItem {
  id: ToothCondition;
  label: string;
  shortLabel: string;
  /** Inline muted anatomical swatch */
  swatch: string;
  description: string;
}

export const CONDITION_ITEMS: ConditionItem[] = [
  {
    id: 'SOUND',
    label: 'Sound / Healthy',
    shortLabel: 'Sound',
    swatch: '#FAF9F5',
    description: 'Intact natural tooth structure without pathology',
  },
  {
    id: 'CARIES',
    label: 'Caries / Decay',
    shortLabel: 'Caries',
    swatch: '#B91C1C',
    description: 'Active enamel or dentinal cavitation',
  },
  {
    id: 'COMPOSITE',
    label: 'Composite Filling',
    shortLabel: 'Composite',
    swatch: '#3B6998',
    description: 'Resin tooth-colored restoration',
  },
  {
    id: 'AMALGAM',
    label: 'Amalgam Restoration',
    shortLabel: 'Amalgam',
    swatch: '#475569',
    description: 'Silver dental amalgam filling',
  },
  {
    id: 'CROWN',
    label: 'Crown / Cap',
    shortLabel: 'Crown',
    swatch: '#B45309',
    description: 'Full-coverage monolithic zirconia, PFM, or ceramic crown',
  },
  {
    id: 'RCT',
    label: 'Root Canal (RCT)',
    shortLabel: 'RCT',
    swatch: '#166534',
    description: 'Endodontically treated and obturated canals',
  },
  {
    id: 'EXTRACTION_INDICATED',
    label: 'Extraction Indicated',
    shortLabel: 'Extract',
    swatch: '#9F1239',
    description: 'Grossly decayed or unrestorable tooth marked for exodontia',
  },
  {
    id: 'MISSING',
    label: 'Missing / Extracted',
    shortLabel: 'Missing',
    swatch: '#64748B',
    description: 'Edentulous space or previously extracted unit',
  },
  {
    id: 'IMPLANT',
    label: 'Dental Implant',
    shortLabel: 'Implant',
    swatch: '#5B4B8A',
    description: 'Endosseous titanium implant fixture',
  },
  {
    id: 'FRACTURE',
    label: 'Tooth Fracture',
    shortLabel: 'Fracture',
    swatch: '#C2410C',
    description: 'Traumatic Ellis Class I/II/III crown-root fracture',
  },
];

/**
 * Wrapping condition toolstrip — glove-sized chips, swatch always visible.
 */
export const ConditionPalette: React.FC<ConditionPaletteProps> = ({
  selectedCondition,
  onSelectCondition,
}) => {
  return (
    <div className="surface-card p-3">
      <p className="mb-2 text-xs font-medium text-slate-500">Condition</p>
      <div className="flex flex-wrap gap-1.5">
        {CONDITION_ITEMS.map((item) => {
          const isSelected = selectedCondition === item.id;
          const kind = conditionTaxonomyKind(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectCondition(item.id)}
              title={`${item.description} · ${kind}`}
              className={`tactile-btn inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap motion-colors ${
                isSelected
                  ? 'border-[var(--color-brand)] bg-[var(--color-brand)] text-white shadow-xs'
                  : 'border-[var(--color-border)] bg-white text-slate-700 hover:border-[var(--color-brand)] hover:text-[var(--color-brand)]'
              }`}
            >
              <span
                className="h-2 w-2 shrink-0 rounded-sm border border-slate-300"
                style={{ backgroundColor: item.swatch }}
              />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
