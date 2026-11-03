import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ClinicalCaseSheet, EndoCanalMeasurement, Patient, ToothId } from '../../domain/types';
import { getAnatomicalToothName } from '../../domain/fdi';
import { FileText, Save, Stethoscope, Plus, Trash2, AlertCircle, Loader2, Pill, Receipt } from 'lucide-react';
import {
  proceduresForSpecialty,
  resolveSpecialtyKey,
  specialtyCaseTitle,
} from '../../lib/specialtyTemplates';
import { inferToothFromComplaint } from '../../domain/complaintTooth';
import { formatPaiseToInr } from '../../domain/financials';
import {
  ADVICE_CHIPS,
  DURATION_CHIPS,
  FINDING_CHIPS,
  PAIN_CHIPS,
  buildAdviceNarrative,
  buildComplaintNarrative,
  buildFindingsNarrative,
  appendClinicalSuggestion,
  removeClinicalSuggestion,
  collapseRepeatedNarrative,
  formatMacroLine,
  macrosForTooth,
  mergeOwnedNarrative,
  replaceComplaintDuration,
  TREATMENT_MACROS,
} from '../../domain/clinicalChips';
import { QuickChip } from '../ui/QuickChip';
import { SavedStatus, StatusBadge } from '../ui/ClinicalPrimitives';
import { syncRemoteCaseSheetsForPatient } from '../../lib/clinicalPersistence';

const CANAL_OPTIONS = [
  'MB1',
  'MB2',
  'DB',
  'Palatal',
  'Mesial',
  'Distal',
  'ML',
  'MB',
  'DL',
  'DB2',
  'Single canal',
  'Other',
] as const;

const REFERENCE_POINT_OPTIONS = [
  'MB Cusp Tip',
  'DB Cusp Tip',
  'Palatal Cusp Tip',
  'ML Cusp Tip',
  'DL Cusp Tip',
  'Incisal Edge',
  'Cusp Tip',
] as const;

const SEALER_OPTIONS = [
  'Bioceramic Sealer',
  'AH Plus',
  'Sealapex',
  'Zinc Oxide Eugenol',
  'MTA-based Sealer',
] as const;

interface CaseSheetProps {
  patient: Patient;
  /** Treating dentist specialty — drives template + procedure list */
  doctorSpecialty?: string;
  doctorName?: string;
  doctorRegistration?: string;
  onSaveCaseSheet?: (caseSheet: ClinicalCaseSheet) => void | Promise<void>;
  onNavigateToSection?: (
    section: 'odontogram' | 'plan' | 'prescriptions' | 'billing' | 'history'
  ) => void;
  persistenceStatus?: string | null;
  readOnly?: boolean;
  /** Latest saved sheet for this patient — hydrate on open */
  initialSheet?: ClinicalCaseSheet | null;
  /** Pre-selected tooth (e.g. from odontogram macro or examination) */
  initialToothId?: ToothId | null;
  /** Complaint from today's visit, used until the doctor writes a note */
  initialComplaint?: string | null;
  /** Live clinic UUID for cross-device cloud sync */
  clinicDbId?: string | null;
}

type CaseSheetDraft = Pick<
  ClinicalCaseSheet,
  'targetToothId' | 'chiefComplaint' | 'clinicalExaminationNotes' | 'provisionalDiagnosis' | 'treatmentPlanSummary'
>;

function draftStorageKey(patientId: string): string {
  return `aurasmile.caseSheetDraft.v1:${patientId}`;
}

function draftHasNarrative(draft: CaseSheetDraft | null | undefined): boolean {
  if (!draft) return false;
  const plan = draft.treatmentPlanSummary?.[0] ?? '';
  const advice = draft.treatmentPlanSummary?.[1] ?? '';
  return Boolean(
    draft.chiefComplaint?.trim() ||
      draft.clinicalExaminationNotes?.trim() ||
      draft.provisionalDiagnosis?.trim() ||
      plan.trim() ||
      advice.trim()
  );
}

function clearCaseSheetDraft(patientId: string): void {
  const key = draftStorageKey(patientId);
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
  } catch {
    // private browsing
  }
}
function loadCaseSheetDraft(patientId: string): CaseSheetDraft | null {
  const key = draftStorageKey(patientId);
  try {
    const raw =
      (typeof localStorage !== 'undefined' && localStorage.getItem(key)) ||
      (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(key)) ||
      '';
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CaseSheetDraft;
    if (!draftHasNarrative(parsed)) {
      clearCaseSheetDraft(patientId);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const CaseSheet: React.FC<CaseSheetProps> = ({
  patient,
  doctorSpecialty = 'General Dentistry',
  doctorName = '',
  doctorRegistration = '',
  onSaveCaseSheet,
  onNavigateToSection,
  persistenceStatus: _persistenceStatus = null,
  readOnly = false,
  initialSheet = null,
  initialToothId = null,
  initialComplaint = null,
  clinicDbId = null,
}) => {
  const sessionDraft = useMemo(() => loadCaseSheetDraft(patient.id), [patient.id]);
  const specialtyKey = useMemo(
    () => resolveSpecialtyKey(doctorSpecialty),
    [doctorSpecialty]
  );
  const specialtyProcedures = useMemo(
    () => proceduresForSpecialty(specialtyKey),
    [specialtyKey]
  );
  const showEndoMatrix = specialtyKey === 'ENDODONTICS';
  const [selectedProcedureId, setSelectedProcedureId] = useState<string | null>(
    specialtyProcedures[0]?.id ?? 'consult'
  );
  const savedComplaint =
    sessionDraft?.chiefComplaint?.trim() || initialSheet?.chiefComplaint?.trim() || '';
  const complaintForTooth = savedComplaint || initialComplaint?.trim() || '';
  const namedTooth = /(?:tooth\s*#?\s*|#\s*)\d{2}\b/i.test(complaintForTooth)
    ? inferToothFromComplaint(complaintForTooth)
    : null;
  const savedTooth = sessionDraft?.targetToothId ?? initialSheet?.targetToothId ?? null;
  const [selectedTooth, setSelectedTooth] = useState<ToothId>(
    namedTooth ?? savedTooth ?? initialToothId ?? 16
  );
  const toothOptions = useMemo(() => {
    const charted = Object.keys(patient.dentalChart)
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id));
    const seen = new Set(charted);
    const extras = [16, 21, 36, 46, 54, 64].filter((id) => !seen.has(id));
    if (!seen.has(selectedTooth) && !extras.includes(selectedTooth)) extras.unshift(selectedTooth);
    return [
      ...charted.map((id) => ({
        id,
        label: `Tooth #${id} (${patient.dentalChart[id]?.condition ?? 'SOUND'})`,
      })),
      ...extras.map((id) => ({ id, label: `Tooth #${id}` })),
    ];
  }, [patient.dentalChart, selectedTooth]);
  const [painChipIds, setPainChipIds] = useState<string[]>([]);
  const [durationChipId, setDurationChipId] = useState<string | null>(null);
  const [findingChipIds, setFindingChipIds] = useState<string[]>([]);
  const [adviceChipIds, setAdviceChipIds] = useState<string[]>([]);
  const [selectedMacroId, setSelectedMacroId] = useState<string | null>(null);
  const [coldTest, setColdTest] = useState<string>(
    initialSheet?.vitalityTests.coldTest ?? 'NOT_TESTED'
  );
  const [eptReading, setEptReading] = useState<string>(
    initialSheet?.vitalityTests.electricPulpTest ?? 'Not recorded'
  );
  const [percussion, setPercussion] = useState<string>(
    initialSheet?.vitalityTests.percussionTest ?? 'NOT_TESTED'
  );
  const [palpation, setPalpation] = useState<string>(
    initialSheet?.vitalityTests.palpationTest ?? 'NOT_TESTED'
  );
  const [probingDepth, setProbingDepth] = useState<number>(
    initialSheet?.vitalityTests.periodontalProbingDepthMm ?? 0
  );
  const [mobility, setMobility] = useState<string>(
    initialSheet?.vitalityTests.mobilityGrade ?? 'NOT_TESTED'
  );
  const toothState = patient.dentalChart[selectedTooth];
  const toothCondition = toothState?.condition;
  const toothIsRecorded = toothCondition !== undefined;

  // Custom editable state initialized from initialSheet or chips
  const [customComplaint, setCustomComplaint] = useState<string>(() =>
    collapseRepeatedNarrative(
      sessionDraft?.chiefComplaint?.trim() ||
        initialSheet?.chiefComplaint?.trim() ||
        initialComplaint?.trim() ||
        ''
    )
  );
  const [customNotes, setCustomNotes] = useState<string>(
    sessionDraft?.clinicalExaminationNotes ?? initialSheet?.clinicalExaminationNotes ?? ''
  );
  const [customAdvice, setCustomAdvice] = useState<string>(
    sessionDraft?.treatmentPlanSummary?.[1] ?? initialSheet?.treatmentPlanSummary?.[1] ?? ''
  );
  const [suggestionNotice, setSuggestionNotice] = useState(false);
  const [suggestionEntries, setSuggestionEntries] = useState<
    Array<{ field: 'complaint' | 'findings' | 'diagnosis' | 'plan' | 'advice'; text: string }>
  >([]);

  const rememberSuggestion = (
    field: 'complaint' | 'findings' | 'diagnosis' | 'plan' | 'advice',
    text: string
  ) => {
    if (!text.trim()) return;
    setSuggestionEntries((entries) =>
      entries.some((entry) => entry.field === field && entry.text === text)
        ? entries
        : [...entries, { field, text }]
    );
  };

  // When chips change, update the text fields
  const complaintLine = useRef('');
  const findingsLine = useRef('');
  const adviceLine = useRef('');

  const scrollToSection = (id: string) => {
    const node = document.getElementById(id);
    if (!node) return;
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  const handleTogglePainChip = (id: string) => {
    const next = toggleId(painChipIds, id);
    setPainChipIds(next);
    const line =
      next.length === 0 && !durationChipId
        ? ''
        : buildComplaintNarrative(next, durationChipId, selectedTooth);
    setCustomComplaint((current) => mergeOwnedNarrative(current, complaintLine.current, line));
    complaintLine.current = line;
    if (next.length > 0 && durationChipId) scrollToSection('findings');
  };

  const handleToggleDurationChip = (id: string) => {
    const next = durationChipId === id ? null : id;
    setDurationChipId(next);
    const durationNarrative = DURATION_CHIPS.find((chip) => chip.id === next)?.narrative ?? '';
    setCustomComplaint((current) => {
      const line =
        painChipIds.length > 0
          ? buildComplaintNarrative(painChipIds, next, selectedTooth)
          : next
            ? replaceComplaintDuration(current, durationNarrative, selectedTooth)
            : replaceComplaintDuration(current, '', selectedTooth);
      complaintLine.current = line;
      return line;
    });
    if (next) scrollToSection('findings');
  };

  const handleToggleFindingChip = (id: string) => {
    const next = toggleId(findingChipIds, id);
    setFindingChipIds(next);
    const line = next.length === 0 ? '' : buildFindingsNarrative(next, selectedTooth);
    setCustomNotes((current) => mergeOwnedNarrative(current, findingsLine.current, line));
    findingsLine.current = line;
    if (next.includes(id)) scrollToSection('diagnosis');
  };

  const handleToggleAdviceChip = (id: string) => {
    const next = toggleId(adviceChipIds, id);
    setAdviceChipIds(next);
    const line = next.length === 0 ? '' : buildAdviceNarrative(next);
    setCustomAdvice((current) => mergeOwnedNarrative(current, adviceLine.current, line));
    adviceLine.current = line;
  };

  const applyMacro = (macroId: string) => {
    const macros = toothCondition ? macrosForTooth(toothCondition, selectedTooth) : [];
    const macro = macros.find((item) => item.id === macroId);
    if (!macro) return;
    const diagnosisSuggestion = `${macro.diagnosis} in relation to #${selectedTooth}`;
    const planSuggestion = formatMacroLine(macro, selectedTooth);
    const previous = macros.find((item) => item.id === selectedMacroId);
    const previousDiagnosis = previous
      ? `${previous.diagnosis} in relation to #${selectedTooth}`
      : '';
    const previousPlan = previous ? formatMacroLine(previous, selectedTooth) : '';
    if (selectedMacroId === macro.id) {
      setSelectedMacroId(null);
      setDiagnosis((current) => removeClinicalSuggestion(current, diagnosisSuggestion));
      setTreatmentPlan((current) => removeClinicalSuggestion(current, planSuggestion));
      return;
    }
    setSelectedMacroId(macro.id);
    setDiagnosis((current) =>
      appendClinicalSuggestion(
        previousDiagnosis ? removeClinicalSuggestion(current, previousDiagnosis) : current,
        diagnosisSuggestion
      )
    );
    setTreatmentPlan((current) =>
      appendClinicalSuggestion(
        previousPlan ? removeClinicalSuggestion(current, previousPlan) : current,
        planSuggestion
      )
    );
    rememberSuggestion('diagnosis', diagnosisSuggestion);
    rememberSuggestion('plan', planSuggestion);
    setSuggestionNotice(true);
    scrollToSection('diagnosis');
  };

  const [canals, setCanals] = useState<EndoCanalMeasurement[]>(
    initialSheet?.endoMeasurements ?? []
  );

  const [diagnosis, setDiagnosis] = useState<string>(
    sessionDraft?.provisionalDiagnosis ?? initialSheet?.provisionalDiagnosis ?? ''
  );
  const [treatmentPlan, setTreatmentPlan] = useState<string>(
    sessionDraft?.treatmentPlanSummary?.[0] ?? initialSheet?.treatmentPlanSummary?.[0] ?? ''
  );
  const [savedNotification, setSavedNotification] = useState<boolean>(false);
  const [autoSaveLabel, setAutoSaveLabel] = useState<string | null>(null);
  const sheetIdRef = useRef(initialSheet?.id || `cs-${patient.id}-${Date.now()}`);
  const skipAutoSave = useRef(true);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hydrateNote, setHydrateNote] = useState<string | null>(() =>
    initialSheet
      ? `Loaded notes from ${new Date(initialSheet.timestamp).toLocaleString()}`
      : null
  );

  useEffect(() => {
    setCustomComplaint((current) => {
      const next = collapseRepeatedNarrative(current);
      return next === current ? current : next;
    });
    if ([18, 28, 38, 48].includes(selectedTooth)) return;
    const disimpaction = TREATMENT_MACROS.find((macro) => macro.id === 'surgical-disimpact');
    if (!disimpaction) return;
    const diagnosisSuggestion = `${disimpaction.diagnosis} in relation to #${selectedTooth}`;
    const planSuggestion = formatMacroLine(disimpaction, selectedTooth);
    setDiagnosis((current) =>
      current.includes(diagnosisSuggestion) ? removeClinicalSuggestion(current, diagnosisSuggestion) : current
    );
    setTreatmentPlan((current) =>
      current.includes(planSuggestion) ? removeClinicalSuggestion(current, planSuggestion) : current
    );
  }, [selectedTooth, customComplaint]);

  useEffect(() => {
    let cancelled = false;
    if (clinicDbId) {
      void syncRemoteCaseSheetsForPatient(patient.id, clinicDbId).then((sheets) => {
        if (!cancelled && sheets.length > 0 && !initialSheet && !sessionDraft) {
          const latest = sheets[0];
          if (latest.chiefComplaint) setCustomComplaint(latest.chiefComplaint);
          if (latest.clinicalExaminationNotes) setCustomNotes(latest.clinicalExaminationNotes);
          if (latest.provisionalDiagnosis) setDiagnosis(latest.provisionalDiagnosis);
          if (latest.treatmentPlanSummary?.[0]) setTreatmentPlan(latest.treatmentPlanSummary[0]);
          if (latest.treatmentPlanSummary?.[1]) setCustomAdvice(latest.treatmentPlanSummary[1]);
          if (latest.targetToothId) setSelectedTooth(latest.targetToothId);
          setHydrateNote(`Loaded from the clinic record · ${new Date(latest.timestamp).toLocaleString()}`);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [patient.id, clinicDbId, initialSheet, sessionDraft]);

  useEffect(() => {
    if (readOnly) return;
    const payload: CaseSheetDraft = {
      targetToothId: selectedTooth,
      chiefComplaint: customComplaint,
      clinicalExaminationNotes: customNotes,
      provisionalDiagnosis: diagnosis,
      treatmentPlanSummary: [treatmentPlan, customAdvice].filter(Boolean),
    };
    if (!draftHasNarrative(payload)) {
      clearCaseSheetDraft(patient.id);
      return;
    }
    const serialized = JSON.stringify(payload);
    try {
      const key = draftStorageKey(patient.id);
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, serialized);
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, serialized);
    } catch {
      // quota or private browsing tolerance
    }
  }, [
    patient.id,
    readOnly,
    selectedTooth,
    customComplaint,
    customNotes,
    diagnosis,
    treatmentPlan,
    customAdvice,
  ]);

  const toggleId = (ids: string[], id: string) =>
    ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];

  const removeAddedSuggestions = () => {
    setCustomComplaint((current) =>
      suggestionEntries
        .filter((entry) => entry.field === 'complaint')
        .reduce((text, entry) => removeClinicalSuggestion(text, entry.text), current)
    );
    setCustomNotes((current) =>
      suggestionEntries
        .filter((entry) => entry.field === 'findings')
        .reduce((text, entry) => removeClinicalSuggestion(text, entry.text), current)
    );
    setDiagnosis((current) =>
      suggestionEntries
        .filter((entry) => entry.field === 'diagnosis')
        .reduce((text, entry) => removeClinicalSuggestion(text, entry.text), current)
    );
    setTreatmentPlan((current) =>
      suggestionEntries
        .filter((entry) => entry.field === 'plan')
        .reduce((text, entry) => removeClinicalSuggestion(text, entry.text), current)
    );
    setCustomAdvice((current) =>
      suggestionEntries
        .filter((entry) => entry.field === 'advice')
        .reduce((text, entry) => removeClinicalSuggestion(text, entry.text), current)
    );
    setSuggestionEntries([]);
    setSuggestionNotice(false);
  };

  const handleUpdateCanal = (index: number, field: keyof EndoCanalMeasurement, value: any) => {
    const updated = [...canals];
    updated[index] = { ...updated[index], [field]: value };
    setCanals(updated);
  };

  const handleAddCanal = () => {
    setCanals([
      ...canals,
      {
        canal: 'Distal',
        referencePoint: 'Cusp Tip',
        workingLengthMm: 21.0,
        apexLocatorReading: '0.0 (Apex)',
        masterApicalFile: '25 / 0.04',
        masterGuttaPerchaCone: '25 / 0.04',
        sealerType: 'Bioceramic Sealer',
      },
    ]);
  };

  const handleRemoveCanal = (index: number) => {
    setCanals(canals.filter((_, i) => i !== index));
  };

  const buildSheet = (): ClinicalCaseSheet => ({
    id: sheetIdRef.current,
    patientId: patient.id,
    targetToothId: selectedTooth,
    timestamp: new Date().toISOString(),
    chiefComplaint: customComplaint,
    historyOfPresentIllness: '',
    clinicalExaminationNotes: customNotes,
    vitalityTests: {
      coldTest: coldTest as any,
      electricPulpTest: eptReading,
      percussionTest: percussion as any,
      palpationTest: palpation as any,
      periodontalProbingDepthMm: probingDepth,
      mobilityGrade: mobility as any,
    },
    endoMeasurements: canals,
    radiographicFindings: '',
    provisionalDiagnosis: diagnosis,
    treatmentPlanSummary: [treatmentPlan, customAdvice].filter(Boolean),
    attendingDoctorName: doctorName || doctorSpecialty,
    doctorRegistrationNumber: doctorRegistration,
  });

  const handleSave = async (): Promise<'saved' | 'empty' | 'failed'> => {
    if (readOnly || !onSaveCaseSheet) return 'empty';
    if (!draftHasNarrative(buildSheet())) return 'empty';
    setSaving(true);
    setSaveError(null);
    setAutoSaveLabel('Saving…');
    try {
      await onSaveCaseSheet(buildSheet());
      setAutoSaveLabel('Saved');
      const draftKey = draftStorageKey(patient.id);
      if (typeof localStorage !== 'undefined') localStorage.removeItem(draftKey);
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(draftKey);
      setSavedNotification(true);
      setTimeout(() => setSavedNotification(false), 3000);
      return 'saved';
    } catch (error) {
      setAutoSaveLabel(null);
      setSaveError(error instanceof Error ? error.message : 'Case sheet could not be saved. Please retry.');
      return 'failed';
    } finally {
      setSaving(false);
    }
  };

  const saveAndOpen = async (section: 'prescriptions' | 'billing') => {
    const result = await handleSave();
    if (result === 'failed') return;
    onNavigateToSection?.(section);
  };

  useEffect(() => {
    if (readOnly || !onSaveCaseSheet) return;
    if (skipAutoSave.current) {
      skipAutoSave.current = false;
      return;
    }
    if (!draftHasNarrative({
      targetToothId: selectedTooth,
      chiefComplaint: customComplaint,
      clinicalExaminationNotes: customNotes,
      provisionalDiagnosis: diagnosis,
      treatmentPlanSummary: [treatmentPlan, customAdvice].filter(Boolean),
    })) {
      return;
    }
    const timer = window.setTimeout(() => {
      void handleSave();
    }, 700);
    return () => window.clearTimeout(timer);
  }, [
    customComplaint,
    customNotes,
    diagnosis,
    treatmentPlan,
    customAdvice,
    selectedTooth,
    coldTest,
    eptReading,
    percussion,
    palpation,
    probingDepth,
    mobility,
    canals,
  ]);

  return (
    <div className={`space-y-4 pb-24 ${readOnly ? 'pointer-events-none opacity-70' : ''}`}>
      {/* Header Banner */}
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center space-x-3.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/80 flex items-center justify-center text-teal-700 shadow-3xs shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-base font-bold tracking-tight text-slate-900">
                {specialtyCaseTitle(specialtyKey)} · Clinical Intake
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Patient: <strong className="text-slate-800">{patient.fullName}</strong> ({patient.gender}, {patient.age}y) · Protocol: <span className="text-teal-700 font-semibold">{doctorSpecialty}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-amber-800">
                {suggestionNotice ? 'Suggestions present · review' : 'Editable draft'}
              </span>
              <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 font-bold text-teal-800">
                Target: Tooth #{selectedTooth}
              </span>
              {initialSheet && (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-slate-600">
                  Prior record preserved
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-1.5">
            <span className="text-xs font-semibold text-slate-500">TARGET SITE:</span>
            <select
              aria-label="Select Target Tooth for Case Sheet"
              value={selectedTooth}
              onChange={(e) => setSelectedTooth(Number(e.target.value) as ToothId)}
              className="text-xs font-semibold bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 shadow-3xs focus:border-teal-500 outline-none"
            >
              {toothOptions.map((tooth) => (
                <option key={tooth.id} value={tooth.id}>
                  {tooth.label}
                </option>
              ))}
            </select>
          </div>

          {readOnly ? (
            <span className="clinical-label text-slate-500">
              STATUS: READ-ONLY
            </span>
          ) : (
            <span className="inline-flex min-h-10 items-center gap-1.5 font-mono text-[11px] font-semibold text-teal-800">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {autoSaveLabel ?? 'Autosave on'}
            </span>
          )}
        </div>
      </div>

      <div
        className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs"
        aria-label="This visit"
      >
        <span className="font-bold uppercase tracking-wider text-teal-900">This visit</span>
        <span className="text-slate-700">
          Patient: <strong className="text-slate-900">{patient.fullName}</strong>
        </span>
        <span className="text-slate-700">
          Tooth FDI <strong className="font-mono text-slate-900">#{selectedTooth}</strong>
          {' · '}
          {getAnatomicalToothName(selectedTooth)}
        </span>
      </div>

      {savedNotification && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
          <SavedStatus animated label="Case sheet saved · narrative retained" />
        </div>
      )}
      {saveError && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <div>
            <strong>Save failed.</strong>
            <p className="mt-0.5">{saveError}</p>
          </div>
        </div>
      )}
      {suggestionNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
        >
          <span>
            The line under the chips is the visit note. Tap a chip again to take that point off. It saves on its own.
          </span>
          <button
            type="button"
            onClick={removeAddedSuggestions}
            className="tactile-btn min-h-8 rounded-md border border-amber-300 bg-white px-2.5 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
          >
            Remove added suggestions
          </button>
        </div>
      )}
      <div className="flex items-center justify-between px-1 py-1">
        <div className="flex items-center gap-2">
          <StatusBadge tone={initialSheet ? 'info' : 'neutral'}>
            {initialSheet ? 'Draft loaded' : 'New visit clinical note'}
          </StatusBadge>
          <span className="text-xs text-slate-500 font-medium">
            Subjective complaints, clinical findings & endodontic measurements
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateToSection?.('odontogram')}
            className="tactile-btn text-xs font-semibold px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 flex items-center gap-1.5 transition-colors"
          >
            <span>Open Teeth Chart (Odontogram)</span>
            <span className="text-[10px] bg-teal-200/70 px-1.5 py-0.5 rounded font-mono">2</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateToSection?.('plan')}
            className="tactile-btn text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
          >
            <span>Treatment Plan</span>
            <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded font-mono">3</span>
          </button>
        </div>
      </div>

      <section id="history-fields" aria-labelledby="history-fields-title" className="surface-card border border-slate-200 p-4">
        <h3 id="history-fields-title" className="text-xs font-bold uppercase tracking-wider text-slate-800">
          Medical and dental history
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Review the patient&apos;s recorded alerts and existing tooth conditions before documenting today&apos;s findings.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Medical alerts</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {patient.medicalAlerts.length ? `${patient.medicalAlerts.length} recorded alert${patient.medicalAlerts.length === 1 ? '' : 's'}` : 'No recorded alerts'}
            </p>
            <p className="mt-1 text-[11px] text-slate-600">
              {patient.medicalAlerts.length
                ? patient.medicalAlerts.map((alert) => alert.label).join(' · ')
                : 'Confirm history with the patient before treatment.'}
            </p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Dental chart context</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {Object.keys(patient.dentalChart).length} recorded tooth{Object.keys(patient.dentalChart).length === 1 ? '' : ' states'}
            </p>
            <p className="mt-1 text-[11px] text-slate-600">
              Existing chart findings remain in the Teeth Chart step; this summary does not overwrite them.
            </p>
          </div>
        </div>
      </section>

      {/* Specialty procedure picker */}
      <div className="surface-card p-3.5">
        <div className="flex items-center gap-1.5 mb-2">
          <Stethoscope className="w-3.5 h-3.5 text-[var(--color-aegean)]" />
          <h3 className="text-[13px] font-semibold text-slate-900">
            Treatment advised ({doctorSpecialty})
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {specialtyProcedures.map((proc) => {
            const active = selectedProcedureId === proc.id;
            return (
              <QuickChip
                key={proc.id}
                label={`${proc.label} · ${formatPaiseToInr(proc.typicalFeePaise, false)}`}
                selected={active}
                onClick={() => {
                  const suggestion = `${proc.label} for tooth #${selectedTooth}${
                    proc.needsConsent ? ' · consent required' : ''
                  }`;
                  if (active) {
                    setSelectedProcedureId(null);
                    setTreatmentPlan((current) => removeClinicalSuggestion(current, suggestion));
                    return;
                  }
                  setSelectedProcedureId(proc.id);
                  setTreatmentPlan((current) =>
                    appendClinicalSuggestion(current, suggestion)
                  );
                  scrollToSection('plan');
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Condition-aware treatment macros — only show if tooth state is recorded */}
      {toothIsRecorded && (
      <div className="surface-card p-3.5">
        <h3 className="text-[13px] font-semibold text-slate-900 mb-2">
          Smart plan for #{selectedTooth} ({toothCondition})
        </h3>
        <div className="flex flex-wrap gap-2">
          {toothCondition && macrosForTooth(toothCondition, selectedTooth).map((macro) => (
            <QuickChip
              key={macro.id}
              label={`${macro.label} · ${macro.minutes}m · ${formatPaiseToInr(macro.typicalFeePaise, false)}`}
              selected={selectedMacroId === macro.id}
              onClick={() => applyMacro(macro.id)}
            />
          ))}
        </div>
      </div>
      )}

      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between text-xs">
        <div>
          <span className="text-slate-500">Selected Clinical Site: </span>
          <strong className="text-slate-900 font-bold">{getAnatomicalToothName(selectedTooth)}</strong>
        </div>
        <div className="flex items-center space-x-3 text-slate-600">
          <span>
            Operating Specialist:{' '}
            <strong>{doctorName || doctorSpecialty}</strong>
          </span>
          {doctorRegistration ? (
            <span>
              Reg: <strong>{doctorRegistration}</strong>
            </span>
          ) : null}
        </div>
      </div>

      {(hydrateNote || savedNotification) && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-900">
          {savedNotification ? 'Notes saved on this device.' : hydrateNote}
        </div>
      )}

      {/* Zero-typing complaint + findings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div id="complaint" className="surface-card scroll-mt-24 p-4 space-y-3 rounded-xl border border-slate-200/90 shadow-xs bg-white">
          <div className="flex items-center justify-between">
            <label className="text-[13px] font-semibold text-slate-900">
              Chief Complaint & Symptom Onset
            </label>
            <span className="text-[10px] font-semibold text-slate-400">Patient Story</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PAIN_CHIPS.map((c) => (
              <QuickChip
                key={c.id}
                label={c.label}
                selected={painChipIds.includes(c.id)}
                onClick={() => handleTogglePainChip(c.id)}
              />
            ))}
          </div>
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mt-1">Duration Specs</p>
          <div className="flex flex-wrap gap-2">
            {DURATION_CHIPS.map((c) => (
              <QuickChip
                key={c.id}
                label={c.label}
                selected={durationChipId === c.id}
                muted
                onClick={() => handleToggleDurationChip(c.id)}
              />
            ))}
          </div>
          <textarea
            rows={2}
            value={customComplaint}
            onChange={(e) => setCustomComplaint(e.target.value)}
            placeholder="Tap chips above or type custom chief complaint & symptom onset..."
            className="w-full text-xs font-sans text-slate-900 border border-slate-200 rounded-lg p-2.5 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all leading-relaxed"
          />
        </div>

        <div id="findings" className="surface-card scroll-mt-24 p-4 space-y-3 rounded-xl border border-slate-200/90 shadow-xs bg-white">
          <div className="flex items-center justify-between">
            <label className="text-[13px] font-semibold text-slate-900">
              Objective Clinical Examination
            </label>
            <span className="text-[10px] font-semibold text-slate-400">Chairside Findings</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {FINDING_CHIPS.map((c) => (
              <QuickChip
                key={c.id}
                label={c.label}
                selected={findingChipIds.includes(c.id)}
                onClick={() => handleToggleFindingChip(c.id)}
              />
            ))}
          </div>
          <textarea
            rows={4}
            value={customNotes}
            onChange={(e) => setCustomNotes(e.target.value)}
            placeholder="Tap examination chips above or type clinical findings..."
            className="w-full text-[12px] font-mono text-slate-900 border border-slate-300 rounded-[2px] p-2 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[var(--color-brand)]"
          />
        </div>
      </div>

      {/* Diagnosis, plan, and advice stay with the complaint on this visit */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div id="diagnosis" className="surface-card scroll-mt-24 p-4 space-y-2.5 rounded-xl border border-slate-200/90 shadow-xs bg-white">
          <div className="flex items-center justify-between">
            <label className="text-[13px] font-semibold text-slate-900">
              Provisional Diagnosis & Impression
            </label>
            <span className="text-[10px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
              {suggestionEntries.some((entry) => entry.field === 'diagnosis')
                ? 'Clinical Suggestion'
                : 'Doctor Assessment'}
            </span>
          </div>
          <textarea
            rows={3}
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            placeholder="Tap smart plan chip above or enter clinical diagnosis..."
            className="w-full text-xs font-sans p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
          />
        </div>

        <div id="plan" className="surface-card scroll-mt-24 p-4 space-y-2.5 rounded-xl border border-slate-200/90 shadow-xs bg-white">
          <div className="flex items-center justify-between">
            <label className="text-[13px] font-semibold text-slate-900">
              Treatment Directives & Clinical Advice
            </label>
            <span className="text-[10px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">
              {suggestionEntries.some((entry) => entry.field === 'plan')
                ? 'Clinical Suggestion'
                : 'Action Plan'}
            </span>
          </div>
          <textarea
            rows={2}
            value={treatmentPlan}
            onChange={(e) => setTreatmentPlan(e.target.value)}
            placeholder="Tap procedure above or type custom treatment directive..."
            className="w-full text-xs font-sans p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            {ADVICE_CHIPS.map((c) => (
              <QuickChip
                key={c.id}
                label={c.label}
                selected={adviceChipIds.includes(c.id)}
                muted
                onClick={() => handleToggleAdviceChip(c.id)}
              />
            ))}
          </div>
          <p className="text-[11px] text-slate-500">
            Tap advice to write the line. Tap again to remove it. Words you type yourself stay.
          </p>
          <textarea
            rows={2}
            value={customAdvice}
            onChange={(e) => setCustomAdvice(e.target.value)}
            placeholder="Post-op instructions, saline rinses, soft diet advice (editable)..."
            className="w-full text-xs font-sans text-slate-800 bg-slate-50/70 p-2.5 rounded-lg border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all leading-relaxed"
          />
        </div>
      </div>

      <details
        id="diagnostic-tests"
        className="surface-card scroll-mt-4 rounded-[2px] border border-slate-300 p-4"
        {...(showEndoMatrix ? { open: true } : {})}
      >
        <summary className="cursor-pointer text-sm font-bold text-slate-900">
          Pulp tests
          <span className="mt-0.5 block text-[11px] font-medium text-slate-500">
            Cold, electric pulp test, percussion, and mobility. Leave closed for a routine visit.
          </span>
        </summary>
        <div className="mt-3">

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div>
            <label className="block font-mono text-[10px] font-bold text-slate-700 uppercase mb-1">COLD TEST (ENDO-FROST):</label>
            <select
              aria-label="Cold Test Result"
              value={coldTest}
              onChange={(e) => setColdTest(e.target.value)}
              className="w-full text-xs p-1.5 rounded border border-slate-200 font-medium bg-slate-50"
            >
              <option value="NOT_TESTED">Not tested</option>
              <option value="NORMAL">Normal (Transient)</option>
              <option value="HYPERSENSITIVE">Hypersensitive</option>
              <option value="LINGERING">Lingering Pain (&gt;10s)</option>
              <option value="NON_RESPONSIVE">Non-Responsive (Necrotic)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Electric Pulp Test:</label>
            <select
              aria-label="Electric Pulp Test Result"
              value={eptReading}
              onChange={(e) => setEptReading(e.target.value)}
              className="w-full text-xs p-1.5 rounded border border-slate-200 font-medium bg-slate-50"
            >
              <option value="1-20 / Normal">1–20 / Normal response</option>
              <option value="21-40 / Mild delay">21–40 / Mild delay</option>
              <option value="41-60 / Delayed">41–60 / Delayed</option>
              <option value="72/80 (Delayed / Degenerating)">72/80 · Delayed / Degenerating</option>
              <option value="80/80 Non-responsive (Necrotic)">80/80 · Non-responsive (Necrotic)</option>
              <option value="False positive (metal restoration)">False positive (metal restoration)</option>
              <option value="Not recorded">Not recorded</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Vertical Percussion:</label>
            <select
              aria-label="Vertical Percussion Test Result"
              value={percussion}
              onChange={(e) => setPercussion(e.target.value)}
              className="w-full text-xs p-1.5 rounded border border-slate-200 font-medium bg-slate-50"
            >
              <option value="NOT_TESTED">Not tested</option>
              <option value="NEGATIVE">Negative (No Pain)</option>
              <option value="MILD_TENDERNESS">Mild Tenderness</option>
              <option value="SEVERE_PAIN">Severe Pain (Acute Periodontitis)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Vestibular Palpation:</label>
            <select
              aria-label="Vestibular Palpation Test Result"
              value={palpation}
              onChange={(e) => setPalpation(e.target.value)}
              className="w-full text-xs p-1.5 rounded border border-slate-200 font-medium bg-slate-50"
            >
              <option value="NOT_TESTED">Not tested</option>
              <option value="NEGATIVE">Negative</option>
              <option value="TENDER">Tender at Apex</option>
              <option value="SWELLING_PRESENT">Fluctuant Swelling</option>
            </select>
          </div>

          <div>
            <label htmlFor="probing-depth-mm" className="block text-[11px] font-semibold text-slate-600 mb-1">Probing Depth (mm):</label>
            <input
              id="probing-depth-mm"
              type="number"
              step="0.5"
              value={probingDepth}
              onChange={(e) => setProbingDepth(parseFloat(e.target.value) || 0)}
              className="w-full text-xs p-1.5 rounded border border-slate-200 font-mono bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Mobility Grade:</label>
            <select
              aria-label="Mobility Grade Test Result"
              value={mobility}
              onChange={(e) => setMobility(e.target.value)}
              className="w-full text-xs p-1.5 rounded border border-slate-200 font-medium bg-slate-50"
            >
              <option value="NOT_TESTED">Not tested</option>
              <option value="GRADE_0">Grade 0 (Physiologic)</option>
              <option value="GRADE_I">Grade I (&lt;1mm horizontal)</option>
              <option value="GRADE_II">Grade II (&gt;1mm horizontal)</option>
              <option value="GRADE_III">Grade III (Vertical depressible)</option>
            </select>
          </div>
        </div>
        </div>
      </details>

      {/* Section 3: Endodontic canal matrix — only for endodontists */}
      {showEndoMatrix && (
      <div className="surface-card p-4 rounded-[2px] border border-slate-300">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
          <div>
            <span className="clinical-label">
              ENDODONTIC WORKING LENGTH & OBTURATION TELEMETRY
            </span>
            <p className="text-[11px] font-mono text-slate-500 mt-0.5">
              ELECTRONIC APEX LOCATOR · MAF & CONE FIT VERIFICATION
            </p>
          </div>
          <button
            onClick={handleAddCanal}
            className="tactile-btn flex items-center space-x-1 font-mono text-xs bg-[var(--color-brand)] hover:bg-[var(--color-brand-hover)] text-white px-2.5 py-1 rounded-[2px] font-bold uppercase shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ ADD CANAL</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border border-slate-300 rounded-[2px]">
            <thead className="bg-slate-100 text-slate-900 uppercase font-mono font-bold text-[10px] tracking-wider border-b border-slate-300">
              <tr>
                <th className="p-2">CANAL</th>
                <th className="p-2">REFERENCE POINT</th>
                <th className="p-2 font-mono">WL (MM)</th>
                <th className="p-2">APEX LOCATOR</th>
                <th className="p-2">MAF FILE</th>
                <th className="p-2">GP CONE</th>
                <th className="p-2">SEALER</th>
                <th className="p-2 text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-sans">
              {canals.map((c, idx) => (
                <tr key={idx} className="hover:bg-slate-50/80">
                  <td className="p-2">
                    <select
                      aria-label={`Canal name row ${idx + 1}`}
                      value={c.canal}
                      onChange={(e) => handleUpdateCanal(idx, 'canal', e.target.value)}
                      className="w-full min-w-[96px] font-mono font-bold text-xs p-1.5 rounded border border-slate-200 bg-blue-50 text-blue-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25"
                    >
                      {!CANAL_OPTIONS.includes(c.canal as (typeof CANAL_OPTIONS)[number]) && (
                        <option value={c.canal}>{c.canal}</option>
                      )}
                      {CANAL_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <select
                      aria-label={`Reference point row ${idx + 1}`}
                      value={c.referencePoint}
                      onChange={(e) => handleUpdateCanal(idx, 'referencePoint', e.target.value)}
                      className="w-full min-w-[120px] text-xs p-1.5 rounded border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/25"
                    >
                      {!REFERENCE_POINT_OPTIONS.includes(
                        c.referencePoint as (typeof REFERENCE_POINT_OPTIONS)[number]
                      ) && <option value={c.referencePoint}>{c.referencePoint}</option>}
                      {REFERENCE_POINT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      aria-label={`Working length for canal ${c.canal}`}
                      step="0.5"
                      value={c.workingLengthMm}
                      onChange={(e) => handleUpdateCanal(idx, 'workingLengthMm', parseFloat(e.target.value) || 0)}
                      className="w-20 font-mono font-bold text-xs p-1 rounded border border-slate-200 bg-emerald-50 text-emerald-900"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={c.apexLocatorReading}
                      onChange={(e) => handleUpdateCanal(idx, 'apexLocatorReading', e.target.value)}
                      className="w-full text-xs p-1 rounded border border-slate-200 font-mono"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={c.masterApicalFile}
                      onChange={(e) => handleUpdateCanal(idx, 'masterApicalFile', e.target.value)}
                      className="w-full text-xs p-1 rounded border border-slate-200 font-mono"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={c.masterGuttaPerchaCone}
                      onChange={(e) => handleUpdateCanal(idx, 'masterGuttaPerchaCone', e.target.value)}
                      className="w-full text-xs p-1 rounded border border-slate-200 font-mono"
                    />
                  </td>
                  <td className="p-2">
                    <select
                      aria-label={`Sealer row ${idx + 1}`}
                      value={c.sealerType}
                      onChange={(e) => handleUpdateCanal(idx, 'sealerType', e.target.value)}
                      className="w-full min-w-[130px] text-xs p-1.5 rounded border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/25"
                    >
                      {!SEALER_OPTIONS.includes(c.sealerType as (typeof SEALER_OPTIONS)[number]) && (
                        <option value={c.sealerType}>{c.sealerType}</option>
                      )}
                      {SEALER_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveCanal(idx)}
                      className="tactile-btn text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50"
                      title="Remove Canal"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}

      <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-md backdrop-blur-sm">
        <p className="min-w-0 text-xs text-slate-600">
          <span className="font-mono font-bold text-slate-900">#{selectedTooth}</span>
          {' · '}
          {getAnatomicalToothName(selectedTooth)}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={readOnly || saving}
            className="tactile-btn inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            Save note
          </button>
          <button
            type="button"
            onClick={() => void saveAndOpen('prescriptions')}
            disabled={readOnly || saving}
            className="tactile-btn inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 text-sm font-bold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
          >
            <Pill className="h-4 w-4" />
            Write Rx
          </button>
          <button
            type="button"
            onClick={() => void saveAndOpen('billing')}
            disabled={readOnly || saving}
            className="tactile-btn inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[var(--color-brand)] px-3.5 text-sm font-bold text-white hover:bg-[var(--color-brand-hover)] disabled:opacity-50"
          >
            <Receipt className="h-4 w-4" />
            Bill
          </button>
        </div>
      </div>
    </div>
  );
};
