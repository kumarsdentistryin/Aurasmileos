import React from 'react';
import { AlertCircle, CheckCircle2, Cloud, Loader2 } from 'lucide-react';

export type ClinicalButtonVariant = 'primary' | 'secondary' | 'danger';

export const ClinicalButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ClinicalButtonVariant;
  }
> = ({ variant = 'secondary', className = '', ...props }) => (
  <button
    {...props}
    className={`clinical-btn clinical-btn-${variant} inline-flex items-center justify-center gap-2 ${className}`.trim()}
  />
);

export const ClinicalCard: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className = '',
  ...props
}) => <div {...props} className={`clinical-card ${className}`.trim()} />;

export const StatusBadge: React.FC<{
  children: React.ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  className?: string;
}> = ({ children, tone = 'neutral', className = '' }) => {
  const toneClass = {
    neutral: 'border-slate-200 bg-slate-50 text-slate-700',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
    danger: 'border-rose-200 bg-rose-50 text-rose-900',
    info: 'border-teal-200 bg-teal-50 text-teal-900',
  }[tone];
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${toneClass} ${className}`.trim()}>
      {children}
    </span>
  );
};

export const SaveSyncStatus: React.FC<{ message?: string | null; className?: string }> = ({
  message,
  className = '',
}) => {
  if (!message) return null;
  const isError = /error|issue|failed|offline/i.test(message);
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium ${
        isError
          ? 'border-rose-200 bg-rose-50 text-rose-900'
          : 'border-slate-200 bg-slate-50 text-slate-700'
      } ${className}`.trim()}
    >
      {isError ? <AlertCircle className="h-3.5 w-3.5 shrink-0" /> : <Cloud className="h-3.5 w-3.5 shrink-0" />}
      <span>{message}</span>
    </div>
  );
};

export const MedicalAlertBadge: React.FC<{
  label: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
}> = ({ label, severity }) => (
  <StatusBadge tone={severity === 'CRITICAL' ? 'danger' : severity === 'WARNING' ? 'warning' : 'info'}>
    {severity === 'CRITICAL' ? <AlertCircle className="mr-1 h-3 w-3" /> : null}
    {label}
  </StatusBadge>
);

export const LoadingStatus: React.FC<{ label: string }> = ({ label }) => (
  <span role="status" className="inline-flex items-center gap-1.5 text-xs text-slate-600">
    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
    {label}
  </span>
);

export const SavedStatus: React.FC<{ label?: string; animated?: boolean }> = ({
  label = 'Saved',
  animated = false,
}) => (
  <span
    className={`inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700${
      animated ? ' saved-pop' : ''
    }`}
  >
    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
    {label}
  </span>
);

export const ClinicalToast: React.FC<{
  message: string;
  tone?: 'success' | 'error' | 'info';
  onDismiss?: () => void;
}> = ({ message, tone = 'info', onDismiss }) => (
  <div
    role={tone === 'error' ? 'alert' : 'status'}
    className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-xs font-medium shadow-sm ${
      tone === 'error'
        ? 'border-rose-200 bg-rose-50 text-rose-900'
        : tone === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
          : 'border-teal-200 bg-teal-50 text-teal-900'
    }`}
  >
    <span>{message}</span>
    {onDismiss && (
      <button type="button" onClick={onDismiss} className="clinical-focus rounded px-1 font-bold" aria-label="Dismiss notification">
        Dismiss
      </button>
    )}
  </div>
);

export const ConfirmationDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
}> = ({ open, title, description, confirmLabel, onConfirm, onCancel, destructive = false }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/35 p-4" role="presentation">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="clinical-confirmation-title"
        className="clinical-card w-full max-w-md p-5 shadow-xl"
      >
        <h2 id="clinical-confirmation-title" className="text-base font-bold text-slate-950">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
        <div className="mt-5 flex justify-end gap-2">
          <ClinicalButton type="button" onClick={onCancel}>Cancel</ClinicalButton>
          <ClinicalButton type="button" variant={destructive ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </ClinicalButton>
        </div>
      </section>
    </div>
  );
};
