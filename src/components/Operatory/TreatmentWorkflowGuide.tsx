import React from 'react';
import { OperatorySubTab } from '../Header/Navbar';
import { ChevronRight, CheckCircle2, Circle, AlertCircle } from 'lucide-react';

interface TreatmentWorkflowGuideProps {
  currentStep: OperatorySubTab;
  completedSteps: OperatorySubTab[];
  onNavigateToStep: (step: OperatorySubTab) => void;
  hasConsentRequired?: boolean;
  hasUnsavedChanges?: boolean;
}

interface WorkflowStepDefinition {
  id: OperatorySubTab;
  stepNum: number;
  label: string;
  description: string;
  required: boolean;
  consentRequired?: boolean;
}

const WORKFLOW_DEFINITION: WorkflowStepDefinition[] = [
  { 
    id: 'casesheet', 
    stepNum: 1, 
    label: 'Case Sheet', 
    description: 'Document chief complaint, medical history, diagnosis',
    required: true 
  },
  { 
    id: 'odontogram', 
    stepNum: 2, 
    label: 'Teeth Chart', 
    description: 'Chart tooth conditions and treatment needs',
    required: true 
  },
  { 
    id: 'plan', 
    stepNum: 3, 
    label: 'Treatment Plan', 
    description: 'Propose procedures and estimate fees',
    required: true 
  },
  { 
    id: 'consent', 
    stepNum: 4, 
    label: 'Consent', 
    description: 'Get patient authorization for procedures',
    required: false,
    consentRequired: true 
  },
  { 
    id: 'imaging', 
    stepNum: 5, 
    label: 'X-Ray / Images', 
    description: 'Capture clinical photos and radiographs',
    required: false 
  },
  { 
    id: 'prescriptions', 
    stepNum: 6, 
    label: 'Prescriptions', 
    description: 'Write Rx for medications',
    required: false 
  },
  { 
    id: 'billing', 
    stepNum: 7, 
    label: 'Checkout & Bill', 
    description: 'Generate receipt and collect payment',
    required: true 
  },
  { 
    id: 'history', 
    stepNum: 8, 
    label: 'Visit History', 
    description: 'Review complete timeline',
    required: false 
  },
];

/**
 * Treatment workflow guide that shows next recommended step and completion status.
 * Helps dentists navigate the treatment workflow without enforcing rigid linear flow.
 */
export const TreatmentWorkflowGuide: React.FC<TreatmentWorkflowGuideProps> = ({
  currentStep,
  completedSteps,
  onNavigateToStep,
  hasConsentRequired = false,
  hasUnsavedChanges = false,
}) => {
  const currentStepDef = WORKFLOW_DEFINITION.find((s) => s.id === currentStep);
  const currentStepNum = currentStepDef?.stepNum ?? 1;
  
  // Find next recommended step
  const nextStep = WORKFLOW_DEFINITION.find((s) => 
    s.stepNum > currentStepNum && !completedSteps.includes(s.id)
  );
  
  // Find previous incomplete required step
  const previousRequiredIncomplete = WORKFLOW_DEFINITION.find((s) => 
    s.stepNum < currentStepNum && s.required && !completedSteps.includes(s.id)
  );

  // Calculate completion percentage
  const requiredSteps = WORKFLOW_DEFINITION.filter((s) => s.required);
  const completedRequired = requiredSteps.filter((s) => 
    completedSteps.includes(s.id)
  ).length;
  const completionPercentage = Math.round(
    (completedRequired / requiredSteps.length) * 100
  );

  // Determine if consent is needed before billing
  const shouldShowConsentWarning = 
    currentStep === 'billing' && 
    hasConsentRequired && 
    !completedSteps.includes('consent');

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3">
      {/* Progress Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-700">Treatment Progress</span>
          <span className="text-[10px] font-mono text-slate-500">
            {completedRequired}/{requiredSteps.length} required
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-24 rounded-full bg-slate-200 overflow-hidden">
            <div 
              className="h-full bg-[var(--color-brand)] transition-all duration-300"
              style={{ width: `${completionPercentage}%` }}
            />
          </div>
          <span className="text-[10px] font-mono text-slate-600">{completionPercentage}%</span>
        </div>
      </div>

      {/* Consent Warning */}
      {shouldShowConsentWarning && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold">Consent required before billing</strong>
            <p className="mt-0.5 text-[11px] text-amber-800">
              This patient has complex procedures that need signed consent. Navigate to Consent (Step 4) before collecting payment.
            </p>
          </div>
        </div>
      )}

      {/* Previous Required Step Warning */}
      {previousRequiredIncomplete && previousRequiredIncomplete.id !== 'billing' && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold">Incomplete required step: {previousRequiredIncomplete.label}</strong>
            <p className="mt-0.5 text-[11px] text-amber-800">
              Complete {previousRequiredIncomplete.label} (Step {previousRequiredIncomplete.stepNum}) before proceeding.
            </p>
            <button
              type="button"
              onClick={() => onNavigateToStep(previousRequiredIncomplete.id)}
              className="mt-1.5 text-[11px] font-semibold text-amber-900 underline hover:text-amber-700"
            >
              Go to {previousRequiredIncomplete.label} →
            </button>
          </div>
        </div>
      )}

      {/* Next Step Recommendation */}
      {nextStep && !previousRequiredIncomplete && (
        <div className="flex items-center justify-between rounded-lg border border-[var(--color-brand)]/30 bg-white p-2.5">
          <div className="flex items-center gap-2">
            <Circle className="h-4 w-4 text-[var(--color-brand)]" />
            <div>
              <span className="text-[10px] text-slate-500">Next recommended step:</span>
              <p className="text-xs font-semibold text-slate-900">
                {nextStep.label} - {nextStep.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateToStep(nextStep.id)}
            className="tactile-btn inline-flex items-center gap-1 rounded-md bg-[var(--color-brand)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-brand-hover)] transition-colors"
          >
            Go to Step {nextStep.stepNum}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* All Required Steps Complete */}
      {!nextStep && !previousRequiredIncomplete && completionPercentage === 100 && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold">All required steps complete ✓</strong>
            <p className="mt-0.5 text-[11px] text-emerald-800">
              You can proceed to checkout or add optional steps (X-Ray, Rx) as needed.
            </p>
          </div>
        </div>
      )}

      {/* Quick Step Checklist */}
      <details className="text-xs">
        <summary className="cursor-pointer font-semibold text-slate-700 hover:text-slate-900">
          View all steps ({WORKFLOW_DEFINITION.length})
        </summary>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {WORKFLOW_DEFINITION.map((step) => {
            const isCompleted = completedSteps.includes(step.id);
            const isCurrent = currentStep === step.id;
            const isRequired = step.required;
            
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onNavigateToStep(step.id)}
                className={`flex items-center gap-1.5 rounded border p-2 text-left transition-colors ${
                  isCurrent
                    ? 'border-[var(--color-brand)] bg-[var(--color-brand-subtle)]'
                    : isCompleted
                      ? 'border-slate-200 bg-emerald-50 hover:bg-emerald-100'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Circle className={`h-3.5 w-3.5 ${isRequired ? 'text-amber-500' : 'text-slate-300'}`} />
                )}
                <div className="min-w-0">
                  <div className={`font-medium truncate ${isCurrent ? 'text-[var(--color-brand)]' : 'text-slate-900'}`}>
                    {step.stepNum}. {step.label}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {isRequired ? 'Required' : 'Optional'}
                    {step.consentRequired && ' · Consent'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </details>

      {/* Unsaved Changes Warning */}
      {hasUnsavedChanges && (
        <div className="flex items-center gap-1.5 text-[10px] text-amber-700">
          <AlertCircle className="h-3 w-3" />
          <span>You have unsaved changes in this section</span>
        </div>
      )}
    </div>
  );
};
