import React from 'react';
import { OperatorySubTab } from '../Header/Navbar';
import {
  FileText,
  Activity,
  CalendarCheck,
  Camera,
  Pill,
  ShieldCheck,
  CreditCard,
  History,
  ChevronRight,
} from 'lucide-react';

interface ClinicalWorkflowBreadcrumbProps {
  activeSubTab: OperatorySubTab;
  onSelectSubTab: (subTab: OperatorySubTab) => void;
  patientName: string;
  mrn?: string;
}

interface WorkflowStep {
  id: OperatorySubTab;
  stepNum: number;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  { id: 'casesheet', stepNum: 1, label: 'Case Sheet', shortLabel: 'Case', icon: FileText },
  { id: 'odontogram', stepNum: 2, label: 'Teeth Chart', shortLabel: 'Chart', icon: Activity },
  { id: 'plan', stepNum: 3, label: 'Plan', shortLabel: 'Plan', icon: CalendarCheck },
  { id: 'imaging', stepNum: 4, label: 'X-Ray', shortLabel: 'X-Ray', icon: Camera },
  { id: 'prescriptions', stepNum: 5, label: 'Rx', shortLabel: 'Rx', icon: Pill },
  { id: 'consent', stepNum: 6, label: 'Consent', shortLabel: 'Consent', icon: ShieldCheck },
  { id: 'billing', stepNum: 7, label: 'Bill', shortLabel: 'Bill', icon: CreditCard },
  { id: 'history', stepNum: 8, label: 'History', shortLabel: 'Log', icon: History },
];

/**
 * Clinical workflow navigation that keeps patient identity separate from the
 * horizontally scrollable step row on tablet widths.
 */
export const ClinicalWorkflowBreadcrumb: React.FC<ClinicalWorkflowBreadcrumbProps> = ({
  activeSubTab,
  onSelectSubTab,
  patientName,
  mrn,
}) => {
  const currentStep = WORKFLOW_STEPS.find((s) => s.id === activeSubTab)?.stepNum ?? 1;
  const stepsRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const active = stepsRef.current?.querySelector<HTMLElement>(
      `[data-workflow-step="${activeSubTab}"]`
    );
    if (!active) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    active.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }, [activeSubTab]);

  const scrollStepsRight = () => {
    const row = stepsRef.current;
    if (!row) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    row.scrollBy({ left: 200, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <nav
      aria-label={`Clinical workflow — step ${currentStep} of 8`}
      className="relative mb-3.5 flex flex-col items-stretch gap-2 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-2 shadow-xs backdrop-blur-xs lg:flex-row lg:items-center"
    >
      <div className="flex w-full min-w-0 items-center gap-2 border-b border-slate-100 pb-2 lg:w-auto lg:border-b-0 lg:border-r lg:pb-0 lg:pr-2">
        <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-brand)]" />
        <span className="max-w-[12rem] truncate text-xs font-semibold text-slate-800" title={patientName}>
          {patientName}
        </span>
        {mrn && <span className="shrink-0 font-mono text-[10px] text-slate-400">#{mrn}</span>}
        <span role="status" aria-live="polite" className="ml-auto shrink-0 text-[10px] font-semibold text-slate-500 lg:ml-1">
          Step {currentStep} of 8
        </span>
      </div>

      <div
        ref={stepsRef}
        className="flex w-full min-w-0 items-center gap-1 overflow-x-auto py-0.5 no-scrollbar lg:flex-1 lg:justify-center"
      >
        {WORKFLOW_STEPS.map((step, idx) => {
          const isActive = activeSubTab === step.id;
          const isPassed = step.stepNum < currentStep;
          const Icon = step.icon;

          return (
            <React.Fragment key={step.id}>
              {idx > 0 && (
                <ChevronRight
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isPassed ? 'text-[var(--color-brand)]' : 'text-slate-300'
                  }`}
                  aria-hidden="true"
                />
              )}
              <button
                type="button"
                data-workflow-step={step.id}
                onClick={() => onSelectSubTab(step.id)}
                aria-current={isActive ? 'step' : undefined}
                className={`tactile-btn group inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium motion-colors lg:min-h-0 ${
                  isActive
                    ? 'bg-[var(--color-brand)] font-semibold text-white shadow-xs ring-2 ring-[var(--color-brand-ring)]'
                    : isPassed
                      ? 'bg-[var(--color-brand-subtle)] text-[var(--color-brand-hover)] hover:bg-[var(--color-brand-subtle)]/70'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    isActive
                      ? 'bg-white text-[var(--color-brand)]'
                      : isPassed
                        ? 'bg-[var(--color-brand)] text-white'
                        : 'bg-slate-200 text-slate-600 group-hover:bg-slate-300'
                  }`}
                >
                  {step.stepNum}
                </span>
                <Icon
                  className={`h-3.5 w-3.5 ${
                    isActive
                      ? 'text-white'
                      : isPassed
                        ? 'text-[var(--color-brand)]'
                        : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">{step.label}</span>
                <span className="sm:hidden">{step.shortLabel}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* On tablet the row remains swipeable; this control is only shown when it cannot cover an action. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-10 rounded-r-xl bg-gradient-to-l from-white/95 to-transparent lg:block"
      />
      <button
        type="button"
        onClick={scrollStepsRight}
        className="tactile-btn clinical-focus absolute inset-y-0 right-1 my-auto hidden h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white/90 text-slate-500 shadow-xs hover:text-slate-900 lg:inline-flex"
        aria-label="Scroll workflow steps right"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
};
