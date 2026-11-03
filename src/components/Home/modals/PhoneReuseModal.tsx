import React from 'react';
import { X } from 'lucide-react';

export interface PhoneReusePromptData {
  source: 'walkin' | 'book';
  match: { id: string; fullName: string; phoneNumber: string };
}

export interface PhoneReuseModalProps {
  prompt: PhoneReusePromptData | null;
  onClose: () => void;
  onReuseExisting: () => void;
  onCreateNew: () => void;
}

export const PhoneReuseModal: React.FC<PhoneReuseModalProps> = ({
  prompt,
  onClose,
  onReuseExisting,
  onCreateNew,
}) => {
  if (!prompt) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/50"
        aria-label="Dismiss patient match confirm"
        onClick={onClose}
      />
      <div
        role="alertdialog"
        aria-labelledby="phone-reuse-title"
        aria-describedby="phone-reuse-desc"
        className="relative w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-xl p-5 space-y-3"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 id="phone-reuse-title" className="text-sm font-bold text-slate-900">
            Existing patient with this mobile
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
            aria-label="Cancel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p id="phone-reuse-desc" className="text-xs text-slate-600 leading-relaxed">
          <span className="font-semibold text-slate-800">
            {prompt.match.fullName}
          </span>{' '}
          already uses {prompt.match.phoneNumber}. Reuse their chart for this{' '}
          {prompt.source === 'walkin' ? 'walk-in' : 'booking'}, or create a new patient record?
        </p>
        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={onReuseExisting}
            className="tactile-btn w-full text-xs font-semibold py-2.5 rounded-md bg-blue-600 text-white hover:bg-blue-700"
          >
            Reuse existing patient
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="w-full text-xs font-semibold py-2.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Create as new patient
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full text-[11px] font-medium py-2 text-slate-500 hover:text-slate-700"
          >
            Cancel — edit details
          </button>
        </div>
      </div>
    </div>
  );
};
