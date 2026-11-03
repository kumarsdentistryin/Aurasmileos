import React from 'react';

type QuickChipProps = {
  label: string;
  selected?: boolean;
  onClick: () => void;
  title?: string;
  muted?: boolean;
  disabled?: boolean;
};

/** Glove-friendly 1-tap clinical chip — Precision surgical teal select, crisp matte idle. */
export const QuickChip: React.FC<QuickChipProps> = ({
  label,
  selected = false,
  onClick,
  title,
  muted = false,
  disabled = false,
}) => (
  <button
    type="button"
    title={title}
    disabled={disabled}
    aria-pressed={selected}
    onClick={onClick}
    className={`tactile-btn clinical-focus inline-flex items-center min-h-10 px-3 py-1.5 rounded-full border text-[13px] font-medium leading-none motion-colors disabled:pointer-events-none disabled:opacity-40 select-none ${
      selected
        ? 'bg-[var(--color-brand)] text-white border-[var(--color-brand)]'
        : muted
          ? 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
          : 'bg-white text-slate-800 border-slate-200 hover:border-[var(--color-brand)] hover:text-[var(--color-brand)]'
    }`}
  >
    {label}
  </button>
);
