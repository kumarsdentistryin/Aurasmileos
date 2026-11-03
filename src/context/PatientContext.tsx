import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ClinicalCaseSheet, Patient, ToothId, ToothState } from '../domain/types';
import { TreatmentPlanLine, createPlanLineFromMacro } from '../domain/treatmentPlan';
import { useClinicSessionContext } from './ClinicSessionContext';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  collectDirtyPatients,
  filterPatientsForViewer,
  fingerprintPatient,
  seedPatientFingerprints,
  viewerSeesFullRoster,
} from '../lib/doctorScope';
import {
  listPatientsForClinic,
  updatePatientNextAppointment,
  updatePatientTreatmentPlanLines,
  upsertPatient,
} from '../lib/patientRepository';
import {
  appendTreatmentAction,
  persistCaseSheet,
} from '../lib/clinicalPersistence';
import {
  mergePatientPlanLines,
  resolveTreatmentPlanLines,
  saveTreatmentPlanLines,
} from '../lib/treatmentPlanPersistence';
import { toUserFacingError } from '../lib/userFacingErrors';
import { MOCK_PATIENTS } from '../data/mockPatients';

function newEntityId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** Unique per clinic without counting loaded rows (those collide across tablets). */
function nextClinicMrn(branchCode: string): string {
  const branch =
    branchCode.replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() || 'CLINIC';
  const day = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const suffix =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
      : Math.random().toString(36).slice(2, 8).toUpperCase();
  return `AS-${branch}-${day}-${suffix}`;
}

export interface PatientContextValue {
  patients: Patient[];
  setPatients: React.Dispatch<React.SetStateAction<Patient[]>>;
  isLoadingPatients: boolean;
  currentPatientId: string;
  setCurrentPatientId: React.Dispatch<React.SetStateAction<string>>;
  visiblePatients: Patient[];
  treatPatient: Patient | null;
  lastChartedToothId: ToothId | null;
  setLastChartedToothId: React.Dispatch<React.SetStateAction<ToothId | null>>;
  treatmentPlanLines: TreatmentPlanLine[];
  setTreatmentPlanLines: React.Dispatch<React.SetStateAction<TreatmentPlanLine[]>>;
  syncNote: string | null;
  setSyncNote: React.Dispatch<React.SetStateAction<string | null>>;
  handleUpdateToothState: (toothId: ToothId, newState: ToothState) => void;
  handleResetChart: () => void;
  handleTreatmentPlanLinesChange: (next: TreatmentPlanLine[]) => void;
  handleChartMacroToPlan: (
    macro: { id: string; label: string; typicalFeePaise: number; minutes: number },
    toothId: ToothId
  ) => void;
  handleSaveCaseSheet: (sheet: ClinicalCaseSheet) => Promise<void>;
  handleEnsurePatient: (draft: {
    idHint: string | null;
    fullName: string;
    age: number;
    gender: 'M' | 'F' | 'OTHER';
    phone: string;
    chiefComplaint: string;
    assignedDoctor: string;
    assignedMemberId?: string | null;
    chairLabel: string;
    confirmReuse?: boolean;
  }) => string;
  handleScheduleFollowUp: (patientId: string, nextDate: string) => void;
}

const PatientContext = createContext<PatientContextValue | null>(null);

export const usePatientContext = (): PatientContextValue => {
  const ctx = useContext(PatientContext);
  if (!ctx) {
    throw new Error('usePatientContext must be used within PatientProvider');
  }
  return ctx;
};

export const PatientProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentDoctor,
    liveClinicId,
    demo,
    isLiveClinic,
    planClinicKey,
    clinicWritable,
    viewerMemberId,
    isFrontDesk,
    isLocked,
  } = useClinicSessionContext();

  const [patients, setPatients] = useState<Patient[]>(() => {
    if (demo || (typeof window !== 'undefined' && window.location.search.includes('demo=1'))) {
      return MOCK_PATIENTS;
    }
    return [];
  });
  const [isLoadingPatients, setIsLoadingPatients] = useState<boolean>(false);
  const [currentPatientId, setCurrentPatientId] = useState<string>('');
  const [lastChartedToothId, setLastChartedToothId] = useState<ToothId | null>(null);
  const [treatmentPlanLines, setTreatmentPlanLines] = useState<TreatmentPlanLine[]>([]);
  const [syncNote, setSyncNote] = useState<string | null>(null);

  const patientsRef = useRef(patients);
  patientsRef.current = patients;
  const persistTimer = useRef<number | null>(null);
  const planPersistTimer = useRef<number | null>(null);
  const planHydratedFor = useRef<string | null>(null);
  const hydrateKey = useRef<string | null>(null);
  const persistedFingerprints = useRef<Map<string, string>>(new Map());

  const visiblePatients = useMemo(
    () =>
      filterPatientsForViewer(
        patients,
        currentDoctor.doctor.displayName,
        currentDoctor.doctor.role,
        viewerMemberId,
        currentDoctor.doctor.memberRole
      ),
    [
      patients,
      currentDoctor.doctor.displayName,
      currentDoctor.doctor.role,
      viewerMemberId,
      currentDoctor.doctor.memberRole,
    ]
  );

  const treatPatient =
    visiblePatients.find((p) => p.id === currentPatientId) ?? null;

  useEffect(() => {
    if (isFrontDesk) return;
    if (visiblePatients.length === 0) {
      if (currentPatientId) setCurrentPatientId('');
      return;
    }
    if (currentPatientId && !visiblePatients.some((p) => p.id === currentPatientId)) {
      setCurrentPatientId('');
    }
  }, [currentDoctor.doctor.id, isFrontDesk, visiblePatients, currentPatientId, demo, patients]);

  // Load durable treatment plan lines when active patient changes
  useEffect(() => {
    if (!currentPatientId) {
      planHydratedFor.current = null;
      return;
    }
    const patient = patients.find((p) => p.id === currentPatientId);
    const hydrateToken = `${planClinicKey}:${currentPatientId}:${
      patient ? 'hit' : patients.length === 0 ? 'empty' : 'miss'
    }:${patient?.treatmentPlanLines === undefined ? 'nocol' : 'col'}`;
    if (planHydratedFor.current === hydrateToken) return;
    if (!patient && isLiveClinic && patients.length === 0) return;
    if (!patient && patients.length > 0) return;
    planHydratedFor.current = hydrateToken;
    const own = resolveTreatmentPlanLines(
      planClinicKey,
      currentPatientId,
      patient?.treatmentPlanLines
    );
    setTreatmentPlanLines((prev) => mergePatientPlanLines(prev, currentPatientId, own));
  }, [currentPatientId, planClinicKey, patients, isLiveClinic]);

  // Hydrate patients when live clinic / viewer identity is known
  useEffect(() => {
    if (!liveClinicId || !isSupabaseConfigured() || demo) {
      if (demo && hydrateKey.current !== 'demo') {
        hydrateKey.current = 'demo';
        setPatients(MOCK_PATIENTS);
        setCurrentPatientId((prev) =>
          prev && MOCK_PATIENTS.some((p) => p.id === prev) ? prev : ''
        );
        persistedFingerprints.current = seedPatientFingerprints(MOCK_PATIENTS);
      }
      return;
    }

    const role = currentDoctor.doctor.role;
    const displayName = currentDoctor.doctor.displayName;
    const memberId = viewerMemberId;
    const scopeKey = `${liveClinicId}:${role}:${memberId ?? ''}`;
    if (hydrateKey.current === scopeKey) return;

    let cancelled = false;
    if (patients.length === 0) {
      setIsLoadingPatients(true);
    }

    (async () => {
      try {
        const memberRole = currentDoctor.doctor.memberRole;
        const doctorMemberFilter =
          !viewerSeesFullRoster(role, memberRole) && memberId ? memberId : undefined;
        const dbPatients = await listPatientsForClinic(liveClinicId, {
          assignedMemberId: doctorMemberFilter,
        });
        if (cancelled) return;
        const scopedPatients = filterPatientsForViewer(
          dbPatients,
          displayName,
          role,
          memberId,
          memberRole
        );
        hydrateKey.current = scopeKey;
        setPatients(scopedPatients);
        setCurrentPatientId((prev) =>
          prev && scopedPatients.some((p) => p.id === prev) ? prev : ''
        );
        persistedFingerprints.current = seedPatientFingerprints(scopedPatients);
        setSyncNote(
          scopedPatients.length === 0
            ? 'Clinic ready — no patients yet. New walk-ins will be saved to the clinic record.'
            : `Synced ${scopedPatients.length} patients`
        );
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Sync failed';
        console.warn('[AuraSmile] Cloud sync unavailable, using local clinical records:', message);
        setSyncNote('Could not load the clinic record. Reopen the clinic once the connection is back.');
        setPatients([]);
        setCurrentPatientId('');
        persistedFingerprints.current = seedPatientFingerprints([]);
      } finally {
        if (!cancelled) {
          setIsLoadingPatients(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (hydrateKey.current !== scopeKey) {
        hydrateKey.current = null;
      }
    };
  }, [
    liveClinicId,
    demo,
    currentDoctor.branch.id,
    currentDoctor.doctor.role,
    currentDoctor.doctor.displayName,
    viewerMemberId,
    currentDoctor.doctor.memberRole,
  ]);

  // Debounced auto-save dirty patients to Supabase
  useEffect(() => {
    if (!liveClinicId || !isSupabaseConfigured() || isLocked || demo) return;

    if (persistTimer.current) {
      window.clearTimeout(persistTimer.current);
    }

    persistTimer.current = window.setTimeout(() => {
      const snapshot = patientsRef.current;
      const visible = filterPatientsForViewer(
        snapshot,
        currentDoctor.doctor.displayName,
        currentDoctor.doctor.role,
        viewerMemberId
      );
      const dirty = collectDirtyPatients(visible, persistedFingerprints.current);
      if (dirty.length === 0) return;
      if (!clinicWritable) return;

      void (async () => {
        for (const patient of dirty) {
          const result = await upsertPatient(liveClinicId, patient);
          if (!result.ok) {
            setSyncNote(
              `Patient record could not be saved: ${toUserFacingError(
                result.error,
                'We could not save this patient record. Please retry.'
              )}`
            );
            return;
          }
          persistedFingerprints.current.set(patient.id, fingerprintPatient(patient));
        }
        setSyncNote(
          `Saved ${dirty.length} patient record(s) · ${new Date().toLocaleTimeString()}`
        );
      })();
    }, 900);

    return () => {
      if (persistTimer.current) window.clearTimeout(persistTimer.current);
    };
  }, [
    patients,
    liveClinicId,
    isLocked,
    demo,
    clinicWritable,
    currentDoctor.doctor.displayName,
    currentDoctor.doctor.role,
    viewerMemberId,
  ]);

  const flashReadOnly = () => {
    setSyncNote('Pilot ended — read-only. Contact AuraSmile to continue.');
  };

  const handleUpdateToothState = (toothId: ToothId, newState: ToothState) => {
    if (!treatPatient) return;
    if (!clinicWritable) {
      flashReadOnly();
      return;
    }
    setPatients((prev) =>
      prev.map((p) => {
        if (p.id !== treatPatient.id) return p;
        return {
          ...p,
          dentalChart: {
            ...p.dentalChart,
            [toothId]: newState,
          },
        };
      })
    );
  };

  const handleResetChart = () => {
    if (!treatPatient) return;
    if (!clinicWritable) {
      flashReadOnly();
      return;
    }
    setPatients((prev) =>
      prev.map((p) => {
        if (p.id !== treatPatient.id) return p;
        return {
          ...p,
          dentalChart: {},
        };
      })
    );
  };

  const handleTreatmentPlanLinesChange = (next: TreatmentPlanLine[]) => {
    if (!clinicWritable) {
      flashReadOnly();
      return;
    }
    setTreatmentPlanLines(next);
    if (!treatPatient) return;
    const patientId = treatPatient.id;
    const own = next.filter((l) => l.patientId === patientId);
    setPatients((prev) =>
      prev.map((p) => (p.id === patientId ? { ...p, treatmentPlanLines: own } : p))
    );
    saveTreatmentPlanLines(planClinicKey, patientId, own);
    if (planPersistTimer.current) window.clearTimeout(planPersistTimer.current);
    planPersistTimer.current = window.setTimeout(() => {
      if (!liveClinicId || !isSupabaseConfigured() || demo) return;
      void updatePatientTreatmentPlanLines(patientId, own, liveClinicId);
    }, 500);
  };

  const handleChartMacroToPlan = (
    macro: {
      id: string;
      label: string;
      typicalFeePaise: number;
      minutes: number;
    },
    toothId: ToothId
  ) => {
    if (!treatPatient || !clinicWritable) return;
    const dup = treatmentPlanLines.some(
      (l) =>
        l.patientId === treatPatient.id &&
        l.toothId === toothId &&
        l.procedureId === macro.id &&
        l.acceptance === 'PROPOSED'
    );
    if (dup) return;
    const line = createPlanLineFromMacro({
      patientId: treatPatient.id,
      toothId,
      macro,
      attendingDoctorName: currentDoctor.doctor.displayName,
    });
    setLastChartedToothId(toothId);
    handleTreatmentPlanLinesChange([...treatmentPlanLines, line]);
    appendTreatmentAction(`Plan line from chart: ${macro.label} #${toothId}`);
  };

  const handleSaveCaseSheet = async (sheet: ClinicalCaseSheet) => {
    if (!clinicWritable) {
      flashReadOnly();
      return;
    }
    const result = await persistCaseSheet(sheet, isLiveClinic ? liveClinicId : null);
    if (!result.ok) {
      throw new Error(result.error);
    }
    appendTreatmentAction(`Saved notes · tooth #${sheet.targetToothId}`);
    setSyncNote(
      result.storage === 'local'
        ? 'Draft saved on this device.'
        : 'Case notes saved securely to the clinic record.'
    );
  };

  const handleEnsurePatient = (draft: {
    idHint: string | null;
    fullName: string;
    age: number;
    gender: 'M' | 'F' | 'OTHER';
    phone: string;
    chiefComplaint: string;
    assignedDoctor: string;
    assignedMemberId?: string | null;
    chairLabel: string;
    confirmReuse?: boolean;
  }): string => {
    if (!clinicWritable) {
      flashReadOnly();
      return draft.idHint ?? '';
    }
    if (draft.idHint) {
      const existing = patients.find((p) => p.id === draft.idHint);
      if (existing) {
        setPatients((prev) =>
          prev.map((p) =>
            p.id === existing.id
              ? {
                  ...p,
                  assignedDoctorName: draft.assignedDoctor,
                  assignedMemberId: draft.assignedMemberId ?? p.assignedMemberId,
                  primaryChair: draft.chairLabel,
                }
              : p
          )
        );
        return existing.id;
      }
    }

    const byPhone = patients.find(
      (p) => p.phoneNumber.replace(/[^0-9]/g, '') === draft.phone.replace(/[^0-9]/g, '')
    );
    if (byPhone && draft.confirmReuse) {
      setPatients((prev) =>
        prev.map((p) =>
          p.id === byPhone.id
            ? {
                ...p,
                assignedDoctorName: draft.assignedDoctor,
                assignedMemberId: draft.assignedMemberId ?? p.assignedMemberId,
                primaryChair: draft.chairLabel,
              }
            : p
        )
      );
      return byPhone.id;
    }

    const generatedMrn = isLiveClinic
      ? nextClinicMrn(currentDoctor.branch.code)
      : `AS-${currentDoctor.branch.code}-WALK-${String(patients.length + 1).padStart(4, '0')}`;
    const byMrn = patients.find(
      (p) => p.mrn === generatedMrn
    );
    if (byMrn) {
      setSyncNote(`Patient with MRN "${generatedMrn}" already exists. Reusing record.`);
      return byMrn.id;
    }

    const newId = isLiveClinic ? newEntityId() : `pat-walkin-${Date.now()}`;
    const newPatient: Patient = {
      id: newId,
      mrn: generatedMrn,
      fullName: draft.fullName,
      age: draft.age,
      gender: draft.gender,
      phoneNumber: draft.phone,
      addressCity: currentDoctor.branch.cityLine,
      bloodGroup: 'Unknown',
      assignedDoctorName: draft.assignedDoctor,
      assignedMemberId: draft.assignedMemberId ?? null,
      primaryChair: draft.chairLabel,
      lastVisitDate: new Date().toISOString().split('T')[0],
      medicalAlerts: [],
      dentalChart: {},
      treatmentPlanLines: [],
    };

    setPatients((prev) => [...prev, newPatient]);
    return newId;
  };

  const handleScheduleFollowUp = (patientId: string, nextDate: string) => {
    if (!clinicWritable) {
      flashReadOnly();
      return;
    }
    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId ? { ...p, nextAppointmentDate: nextDate } : p
      )
    );
    appendTreatmentAction(`Follow-up set · ${nextDate}`);
    setSyncNote(`Follow-up saved for ${nextDate}.`);
    if (liveClinicId && isSupabaseConfigured() && !demo) {
      void updatePatientNextAppointment(patientId, nextDate, liveClinicId);
    }
  };

  const value = useMemo(
    () => ({
      patients,
      setPatients,
      isLoadingPatients,
      currentPatientId,
      setCurrentPatientId,
      visiblePatients,
      treatPatient,
      lastChartedToothId,
      setLastChartedToothId,
      treatmentPlanLines,
      setTreatmentPlanLines,
      syncNote,
      setSyncNote,
      handleUpdateToothState,
      handleResetChart,
      handleTreatmentPlanLinesChange,
      handleChartMacroToPlan,
      handleSaveCaseSheet,
      handleEnsurePatient,
      handleScheduleFollowUp,
    }),
    [
      patients,
      isLoadingPatients,
      currentPatientId,
      visiblePatients,
      treatPatient,
      lastChartedToothId,
      treatmentPlanLines,
      syncNote,
      clinicWritable,
      liveClinicId,
      demo,
      planClinicKey,
      isLiveClinic,
      currentDoctor,
    ]
  );

  return (
    <PatientContext.Provider value={value}>
      {children}
    </PatientContext.Provider>
  );
};
