import React, { useEffect, useState } from 'react';
import { Stethoscope } from 'lucide-react';
import {
  MainWorkspaceTab,
  Navbar,
  OperatorySubTab,
  OpsSubTab,
} from '../Header/Navbar';
import { PatientBanner } from '../Patient/PatientBanner';
import { PatientHistoryTimeline } from '../Patient/PatientHistoryTimeline';
import { Odontogram } from '../Odontogram/Odontogram';
import { CaseSheet } from '../CaseSheet/CaseSheet';
import { LabManager } from '../Lab/LabManager';
import { ConsultantLedger } from '../Consultants/ConsultantLedger';
import { ConsultantSchedulePanel } from '../Consultants/ConsultantSchedulePanel';
import { DuesTracker } from '../Billing/DuesTracker';
import { InventoryManager } from '../Inventory/InventoryManager';
import { ImagingStudio } from '../Imaging/ImagingStudio';
import { PrescriptionPad } from '../Prescription/PrescriptionPad';
import { ConsentPad } from '../Consent/ConsentPad';
import { ClinicalErrorBoundary } from '../ui/ClinicalErrorBoundary';
import { BrandMark } from '../Brand/BrandMark';
import { ClinicOperationsDashboard } from '../Operations/ClinicOperationsDashboard';
import { PatientDirectory } from '../CRM/PatientDirectory';
import { DoctorAuthModal } from '../Auth/DoctorAuthModal';
import { StaffLockScreen } from '../Auth/StaffLockScreen';
import { settings } from '../../lib/settings';
import {
  appendTreatmentAction,
  latestCaseSheetForPatient,
  loadTreatmentSession,
  saveTreatmentSession,
} from '../../lib/clinicalPersistence';
import { inferToothFromComplaint } from '../../domain/complaintTooth';
import { AuraSmileHomeDashboard } from '../Home/AuraSmileHomeDashboard';
import { TreatmentPlanPad } from '../TreatmentPlan/TreatmentPlanPad';
import { ClinicBrandingSettings } from '../Settings/ClinicBrandingSettings';
import { StaffAdminPanel } from '../Settings/StaffAdminPanel';
import { VisitHandoffPad } from '../Billing/VisitHandoffPad';
import { WhatsAppDispatcher } from '../WhatsApp/WhatsAppDispatcher';
import { ProfitabilityCalculator } from '../Financials/ProfitabilityCalculator';
import { TrialBanner } from '../TrialBanner';
import { ClinicSubscriptionModal } from '../Billing/ClinicSubscriptionModal';
import { ClinicalToast, SaveSyncStatus } from '../ui/ClinicalPrimitives';
import { ClinicalCommandPalette } from './ClinicalCommandPalette';

import { useClinicSessionContext } from '../../context/ClinicSessionContext';
import { usePatientContext } from '../../context/PatientContext';
import { useAppointmentContext } from '../../context/AppointmentContext';

export const WorkstationLayout: React.FC = () => {
  const {
    currentDoctor,
    isLocked,
    isAuthModalOpen,
    setIsAuthModalOpen,
    isSubscriptionModalOpen,
    setIsSubscriptionModalOpen,
    bootReady,
    clinicNameHint,
    rosterDoctors,
    branding,
    setBranding,
    unlockHint,
    liveClinicId,
    demo,
    isLiveClinic,
    clinicEntitlement,
    clinicWritable,
    trialDaysLeft,
    showTrialEndingBanner,
    viewerMemberId,
    isFrontDesk,
    isDoctor,
    isClinicOwner,
    canAccessClinicOps,
    clinicBranchLabel,
    handlePlanActivated,
    handleUnlockRequest,
    handleConfirmSession,
    handleOpenSwitcher,
    handleLock,
    handleLogout,
  } = useClinicSessionContext();

  const {
    patients,
    isLoadingPatients,
    currentPatientId,
    setCurrentPatientId,
    visiblePatients,
    treatPatient,
    lastChartedToothId,
    setLastChartedToothId,
    treatmentPlanLines,
    syncNote,
    handleUpdateToothState,
    handleResetChart,
    handleTreatmentPlanLinesChange,
    handleChartMacroToPlan,
    handleSaveCaseSheet,
    handleEnsurePatient,
    handleScheduleFollowUp,
  } = usePatientContext();

  const { appointments, appointmentSyncError, handleAppointmentsChange } = useAppointmentContext();
  const openVisitComplaint =
    (appointments ?? []).find(
      (visit) => visit.patientId === treatPatient?.id && visit.status !== 'COMPLETED'
    )?.chiefComplaint ?? null;

  const [activeMainTab, setActiveMainTab] = useState<MainWorkspaceTab>('home');
  const [activeOperatorySubTab, setActiveOperatorySubTab] =
    useState<OperatorySubTab>('casesheet');
  const [activeOpsSubTab, setActiveOpsSubTab] = useState<OpsSubTab>('labs');
  const [accessNotice, setAccessNotice] = useState<string | null>(null);
  const [deskCollectPatientId, setDeskCollectPatientId] = useState<string | null>(null);
  const [seatToast, setSeatToast] = useState<string | null>(null);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [treatQuery, setTreatQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const deskCollectPatient = deskCollectPatientId
    ? patients.find((p) => p.id === deskCollectPatientId) ?? null
    : null;

  const handleCallToChair = (patientId: string) => {
    if (currentDoctor.doctor.role !== 'DOCTOR') return;
    setCurrentPatientId(patientId);
    setActiveMainTab('operatory');
    setActiveOperatorySubTab('casesheet');
    const seatedPatient = patients.find((p) => p.id === patientId);
    setSeatToast(
      `Seated ${seatedPatient?.fullName ?? 'patient'} · Case Sheet open`
    );
    window.setTimeout(() => setSeatToast(null), 3000);
    const now = new Date().toISOString();
    saveTreatmentSession({
      patientId,
      doctorId: currentDoctor.doctor.id,
      branchId: currentDoctor.branch.id,
      chairId: currentDoctor.chair.id,
      operatorySubTab: 'casesheet',
      startedAtIso: now,
      lastActionAtIso: now,
      lastActionLabel: 'Started clinical intake & case sheet',
      actions: [{ at: now, label: 'Started clinical intake & case sheet' }],
    });
  };

  const handleOpenBilling = (patientId: string) => {
    setCurrentPatientId(patientId);
    setActiveMainTab('operatory');
    setActiveOperatorySubTab('billing');
  };

  const handleOpenPrescription = (patientId: string) => {
    setCurrentPatientId(patientId);
    setActiveMainTab('operatory');
    setActiveOperatorySubTab('prescriptions');
  };

  const handleOperatorySubTabChange = (tab: OperatorySubTab) => {
    setActiveOperatorySubTab(tab);
    appendTreatmentAction(`Opened ${tab}`);
    const session = loadTreatmentSession();
    if (session && session.patientId === currentPatientId) {
      saveTreatmentSession({
        ...session,
        operatorySubTab: tab,
        lastActionAtIso: new Date().toISOString(),
        lastActionLabel: `Opened ${tab}`,
      });
    }
  };

  const handleMainTabChange = (tab: MainWorkspaceTab) => {
    if (isFrontDesk && tab === 'operatory' && !demo) {
      setAccessNotice(
        'Treat (chart, Rx, consent) is dentist-only in live clinics. Seat the patient to a doctor — they open Treat on their tablet.'
      );
      setActiveMainTab('home');
      return;
    }
    setAccessNotice(null);
    if (tab === 'operatory') {
      setActiveOperatorySubTab('casesheet');
    }
    setActiveMainTab(tab);
  };

  if (!bootReady) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)] flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200/90 bg-white/95 p-8 shadow-xl backdrop-blur-md space-y-6">
          <div className="flex justify-center">
            <div className="relative">
              <BrandMark size="w-14 h-14" showWordmark={false} />
              <div className="absolute -inset-1 rounded-2xl bg-teal-500/20 blur-sm -z-10 animate-pulse" />
            </div>
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900 tracking-tight">
              AuraSmile <span className="text-[var(--color-brand)]">OS</span>
            </h1>
            <p className="mt-1 text-xs text-slate-500 font-medium">
              Initializing Clinical Workstation
            </p>
          </div>
          <div className="space-y-2.5">
            <div className="h-1.5 w-full clinical-skeleton rounded-full overflow-hidden" />
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>Securing PHI environment</span>
              <span className="text-teal-600 font-semibold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-ping inline-block" />
                Active
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isLocked) {
    return (
      <>
        <StaffLockScreen
          onUnlockRequest={handleUnlockRequest}
          clinicDbId={liveClinicId}
          clinicNameHint={clinicNameHint}
          unlockHint={unlockHint}
        />
        <DoctorAuthModal
          open={isAuthModalOpen}
          initialSelection={currentDoctor}
          onClose={() => setIsAuthModalOpen(false)}
          onConfirm={handleConfirmSession}
          requirePasswordReentry={!demo}
          availableDoctors={rosterDoctors}
        />
      </>
    );
  }

  const emptyTreat =
    isDoctor && activeMainTab === 'operatory' && !treatPatient;

  const todayVisits = (appointments ?? [])
    .filter((a) => {
      if (!a.patientId) return false;
      if (a.status === 'COMPLETED') return false;
      if (isClinicOwner) return true;
      return (
        (viewerMemberId && a.assignedMemberId === viewerMemberId) ||
        a.assignedDoctor === currentDoctor.doctor.displayName
      );
    })
    .sort((a, b) => {
      const rank = (status: string) =>
        status === 'IN_CHAIR' ? 0 : status === 'WAITING_IN_LOBBY' ? 1 : 2;
      return rank(a.status) - rank(b.status);
    });

  const treatQueryNorm = treatQuery.trim().toLowerCase();
  const treatMatches = treatQueryNorm
    ? visiblePatients
        .filter(
          (p) =>
            p.fullName.toLowerCase().includes(treatQueryNorm) ||
            p.phoneNumber.includes(treatQuery.trim())
        )
        .slice(0, 8)
    : [];

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] flex flex-col font-sans text-slate-900">
      <Navbar
        activeMainTab={activeMainTab}
        onMainTabChange={handleMainTabChange}
        activeOperatorySubTab={activeOperatorySubTab}
        onOperatorySubTabChange={handleOperatorySubTabChange}
        activeOpsSubTab={activeOpsSubTab}
        onOpsSubTabChange={(sub) => {
          if (sub === 'subscription') {
            setIsSubscriptionModalOpen(true);
          } else {
            setActiveOpsSubTab(sub);
          }
        }}
        session={currentDoctor}
        branding={branding}
        onOpenSwitcher={handleOpenSwitcher}
        onLock={handleLock}
        onLogout={handleLogout}
        labelMockAsDemo={demo}
        isDemo={demo}
        entitlement={clinicEntitlement}
        onOpenSubscription={isClinicOwner ? () => setIsSubscriptionModalOpen(true) : undefined}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
      />

      {seatToast && (
        <div className="pointer-events-none sticky top-[52px] z-[var(--z-toast)] mx-auto flex w-full max-w-7xl justify-end px-4 pt-2">
          <div className="pointer-events-auto w-full max-w-sm saved-pop">
            <ClinicalToast
              message={seatToast}
              tone="success"
              onDismiss={() => setSeatToast(null)}
            />
          </div>
        </div>
      )}

      {isLiveClinic && !clinicWritable && (
        <TrialBanner
          mode="expired"
          onUpgrade={isClinicOwner ? () => setIsSubscriptionModalOpen(true) : undefined}
        />
      )}
      {showTrialEndingBanner && (
        <TrialBanner
          mode="ending"
          daysLeft={trialDaysLeft}
          onUpgrade={isClinicOwner ? () => setIsSubscriptionModalOpen(true) : undefined}
        />
      )}

      {activeMainTab === 'operatory' && treatPatient && (
        <PatientBanner
          currentPatient={treatPatient}
          allPatients={visiblePatients}
          onSelectPatient={(p) => setCurrentPatientId(p.id)}
        />
      )}

      <main
        className={`mx-auto w-full max-w-7xl flex-1 px-4 ${
          activeMainTab === 'operatory' ? 'py-3' : 'py-5'
        }`}
      >
        <div
          key={`${activeMainTab}-${activeOperatorySubTab}-${activeOpsSubTab}-${currentPatientId ?? 'none'}`}
          className="workspace-panel"
        >
          {(appointmentSyncError || (syncNote && /failed|error|offline/i.test(syncNote))) && (
            <SaveSyncStatus
              message={appointmentSyncError ?? syncNote}
              className="mb-3"
            />
          )}
          {activeMainTab === 'home' && (
            <>
              {accessNotice && (
                <div
                  role="status"
                  className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-950"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <strong className="font-bold">Access restricted</strong>
                      <p className="mt-1 leading-relaxed">{accessNotice}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAccessNotice(null)}
                      className="tactile-btn shrink-0 rounded-md border border-amber-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
              <AuraSmileHomeDashboard
                clinicBranchLabel={clinicBranchLabel}
                clinicBrandName={branding.legalName}
                clinicDbId={liveClinicId}
                activeDoctorName={currentDoctor.doctor.displayName}
                activeMemberId={viewerMemberId}
                viewerRole={currentDoctor.doctor.role}
                isClinicOwner={isClinicOwner}
                rosterDoctors={rosterDoctors}
                availableChairs={currentDoctor.branch.chairIds}
                upcomingPatients={visiblePatients}
                allPatients={visiblePatients}
                appointments={appointments ?? undefined}
                onAppointmentsChange={appointments !== null ? handleAppointmentsChange : undefined}
                onScheduleFollowUp={handleScheduleFollowUp}
                onEnsurePatient={handleEnsurePatient}
                onCallToChair={handleCallToChair}
                onOpenBilling={handleOpenBilling}
                onOpenPrescription={handleOpenPrescription}
                walkInDisabled={!clinicWritable}
                googleReviewUrl={branding.googleReviewUrl}
              />
            </>
          )}

          {activeMainTab === 'crm' && isFrontDesk && deskCollectPatient && (
            <VisitHandoffPad
              patient={deskCollectPatient}
              doctorName={deskCollectPatient.assignedDoctorName || 'Doctor'}
              doctorRegistration=""
              branding={branding}
              branchId={currentDoctor.branch.id}
              clinicDbId={isLiveClinic ? liveClinicId : null}
              readOnly={!clinicWritable}
              deskMode
              doctorMemberId={deskCollectPatient.assignedMemberId ?? null}
              doctorMemberRole={
                rosterDoctors.find(
                  (d) =>
                    d.memberId === deskCollectPatient.assignedMemberId ||
                    d.displayName === deskCollectPatient.assignedDoctorName
                )?.memberRole ?? null
              }
              onClose={() => setDeskCollectPatientId(null)}
              onScheduleFollowUp={(nextDate) =>
                handleScheduleFollowUp(deskCollectPatient.id, nextDate)
              }
              acceptedPlanLines={treatmentPlanLines.filter(
                (l) => l.patientId === deskCollectPatient.id
              )}
              suggestedProcedure={
                Object.values(deskCollectPatient.dentalChart)
                  .map((t) => t.treatmentPlanned?.trim())
                  .find((t) => Boolean(t)) || undefined
              }
            />
          )}

          {activeMainTab === 'crm' && (isFrontDesk || isDoctor || isClinicOwner) && !deskCollectPatient && (
            <PatientDirectory
              patients={visiblePatients}
              onSelectPatient={(p) => {
                setCurrentPatientId(p.id);
                if (isDoctor) {
                  setActiveMainTab('operatory');
                  setActiveOperatorySubTab('casesheet');
                } else {
                  setActiveMainTab('home');
                }
              }}
              onCollectPatient={(p) => {
                setDeskCollectPatientId(p.id);
                setCurrentPatientId(p.id);
              }}
              onAddPatient={() => setActiveMainTab('home')}
            />
          )}

          {isDoctor && activeMainTab === 'operatory' && isLoadingPatients && !treatPatient && (
            <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-lg mx-auto text-center space-y-4">
              <div className="w-12 h-12 clinical-skeleton rounded-full mx-auto" />
              <div className="h-4 clinical-skeleton rounded w-48 mx-auto" />
              <div className="h-3 clinical-skeleton rounded w-64 mx-auto" />
              <div className="pt-4 flex justify-center gap-2">
                <div className="h-8 clinical-skeleton rounded w-24" />
                <div className="h-8 clinical-skeleton rounded w-24" />
              </div>
              <p className="text-xs text-slate-400 font-mono">Synchronizing clinical charts & roster…</p>
            </div>
          )}

          {emptyTreat && !isLoadingPatients && (
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 max-w-lg mx-auto shadow-md space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 tracking-tight">Who are you treating?</h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Pick today’s visit. The case sheet opens first. Teeth chart, plan, Rx, consent, and bill stay on the step row. Nothing is written until you choose a person.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {todayVisits.length === 0 && (
                  <p className="text-xs text-slate-500">No one is waiting or in a chair. Start from Today with a walk-in, or search a record below.</p>
                )}
                {todayVisits.map((visit) => (
                  <button
                    key={visit.id}
                    type="button"
                    onClick={() => {
                      if (!visit.patientId) return;
                      setCurrentPatientId(visit.patientId);
                      setActiveOperatorySubTab('casesheet');
                    }}
                    className="tactile-btn w-full p-3 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900 truncate">{visit.patientName}</span>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-teal-800">
                        {visit.status === 'IN_CHAIR'
                          ? 'In chair'
                          : visit.status === 'WAITING_IN_LOBBY'
                            ? 'Waiting'
                            : 'Arriving'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {visit.scheduledTime} · {visit.chiefComplaint || 'Visit'} · {visit.chairLabel}
                    </div>
                  </button>
                ))}
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600">Find a patient</span>
                <input
                  value={treatQuery}
                  onChange={(e) => setTreatQuery(e.target.value)}
                  placeholder="Name or mobile"
                  className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                />
              </label>
              {treatMatches.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setCurrentPatientId(p.id);
                    setActiveOperatorySubTab('casesheet');
                    setTreatQuery('');
                  }}
                  className="tactile-btn w-full p-3 rounded-xl border border-slate-200 hover:border-teal-500 text-left"
                >
                  <div className="font-bold text-sm text-slate-900 truncate">{p.fullName}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{p.age}y · {p.phoneNumber}</div>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveMainTab('home')}
                className="tactile-btn text-xs font-semibold px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Back to Today
              </button>
            </div>
          )}

          {isDoctor && activeMainTab === 'operatory' && activeOperatorySubTab === 'odontogram' && treatPatient && (
            <ClinicalErrorBoundary moduleName="Odontogram (Dental Chart)">
              <Odontogram
                key={currentDoctor.doctor.id}
                dentalChart={treatPatient.dentalChart}
                onUpdateToothState={handleUpdateToothState}
                onResetChart={handleResetChart}
                onSelectTooth={(toothId) => setLastChartedToothId(toothId)}
                onApplyMacro={handleChartMacroToPlan}
                persistenceStatus={syncNote}
                onOpenCaseNote={() => setActiveOperatorySubTab('casesheet')}
                onOpenTreatmentPlan={() => setActiveOperatorySubTab('plan')}
                readOnly={!clinicWritable}
                defaultDentition={
                  currentDoctor.doctor.specialtyCode === 'PEDIATRIC' ||
                  /pedo|paed|pediatric/i.test(currentDoctor.doctor.specialty)
                    ? 'deciduous'
                    : 'adult'
                }
              />
            </ClinicalErrorBoundary>
          )}

          {isDoctor && activeMainTab === 'operatory' && activeOperatorySubTab === 'plan' && treatPatient && (
            <ClinicalErrorBoundary moduleName="Treatment Plan Pad">
              <TreatmentPlanPad
                patient={treatPatient}
                doctorName={currentDoctor.doctor.displayName}
                doctorSpecialty={currentDoctor.doctor.specialty}
                lines={treatmentPlanLines}
                onChangeLines={handleTreatmentPlanLinesChange}
                readOnly={!clinicWritable}
                persistenceStatus={syncNote}
              />
            </ClinicalErrorBoundary>
          )}

          {isDoctor && activeMainTab === 'operatory' && activeOperatorySubTab === 'casesheet' && treatPatient && (
            <ClinicalErrorBoundary moduleName="Clinical Case Sheet">
              <CaseSheet
                key={treatPatient.id}
                patient={treatPatient}
                doctorSpecialty={currentDoctor.doctor.specialty}
                doctorName={currentDoctor.doctor.displayName}
                doctorRegistration={currentDoctor.doctor.registrationLabel.replace(/^Reg:\s*/i, '')}
                onSaveCaseSheet={handleSaveCaseSheet}
                onNavigateToSection={(section) => {
                  setActiveOperatorySubTab(section);
                  appendTreatmentAction(`Opened ${section}`);
                }}
                persistenceStatus={syncNote}
                initialSheet={latestCaseSheetForPatient(
                  treatPatient.id,
                  isLiveClinic ? liveClinicId : null
                )}
                initialToothId={
                  inferToothFromComplaint(openVisitComplaint) ?? lastChartedToothId
                }
                initialComplaint={openVisitComplaint}
                readOnly={!clinicWritable}
                clinicDbId={isLiveClinic ? liveClinicId : null}
              />
            </ClinicalErrorBoundary>
          )}

          {isDoctor && activeMainTab === 'operatory' && activeOperatorySubTab === 'imaging' && treatPatient && (
            <ClinicalErrorBoundary moduleName="Imaging Studio">
              <ImagingStudio
                key={treatPatient.id}
                isDemo={demo}
                patientId={treatPatient.id}
                patientName={treatPatient.fullName}
                clinicDbId={isLiveClinic ? liveClinicId : null}
              />
            </ClinicalErrorBoundary>
          )}

          {isDoctor && activeMainTab === 'operatory' && activeOperatorySubTab === 'history' && treatPatient && (
            <ClinicalErrorBoundary moduleName="Patient History Timeline">
              <PatientHistoryTimeline
                key={treatPatient.id}
                patient={treatPatient}
                clinicDbId={isLiveClinic ? liveClinicId : null}
              />
            </ClinicalErrorBoundary>
          )}

          {isDoctor && activeMainTab === 'operatory' && activeOperatorySubTab === 'prescriptions' && treatPatient && (
            <ClinicalErrorBoundary moduleName="Prescription Pad (Rx)">
              <PrescriptionPad
                key={`rx-${treatPatient.id}`}
                patient={treatPatient}
                doctorName={currentDoctor.doctor.displayName}
                doctorRegistration={currentDoctor.doctor.registrationLabel.replace(/^Reg:\s*/i, '')}
                clinicName={branding.legalName}
                branding={branding}
                clinicDbId={isLiveClinic ? liveClinicId : null}
              />
            </ClinicalErrorBoundary>
          )}

          {isDoctor && activeMainTab === 'operatory' && activeOperatorySubTab === 'consent' && treatPatient && (
            <ClinicalErrorBoundary moduleName="Consent Pad">
              <ConsentPad
                key={`consent-${treatPatient.id}`}
                patient={treatPatient}
                doctorName={currentDoctor.doctor.displayName}
                doctorRegistration={currentDoctor.doctor.registrationLabel.replace(/^Reg:\s*/i, '')}
                clinicName={branding.legalName}
                branding={branding}
                branchId={currentDoctor.branch.id}
                clinicDbId={isLiveClinic ? liveClinicId : null}
                pendingConsentLabels={treatmentPlanLines
                  .filter(
                    (l) =>
                      l.patientId === treatPatient.id &&
                      l.acceptance === 'ACCEPTED' &&
                      l.needsConsent
                  )
                  .map((l) => `${l.procedureLabel}${l.toothId ? ` #${l.toothId}` : ''}`)}
              />
            </ClinicalErrorBoundary>
          )}

          {isDoctor && activeMainTab === 'operatory' && activeOperatorySubTab === 'billing' && treatPatient && (
            <ClinicalErrorBoundary moduleName="Visit Handoff & Billing">
              <VisitHandoffPad
                patient={treatPatient}
                doctorName={currentDoctor.doctor.displayName}
                doctorRegistration={currentDoctor.doctor.registrationLabel.replace(/^Reg:\s*/i, '')}
                branding={branding}
                branchId={currentDoctor.branch.id}
                clinicDbId={isLiveClinic ? liveClinicId : null}
                readOnly={!clinicWritable}
                doctorMemberId={currentDoctor.doctor.memberId ?? null}
                doctorMemberRole={currentDoctor.doctor.memberRole ?? null}
                onScheduleFollowUp={(nextDate) =>
                  handleScheduleFollowUp(treatPatient.id, nextDate)
                }
                acceptedPlanLines={treatmentPlanLines.filter((l) => l.patientId === treatPatient.id)}
                suggestedProcedure={
                  Object.values(treatPatient.dentalChart)
                    .map((t) => t.treatmentPlanned?.trim())
                    .find((t) => Boolean(t)) || undefined
                }
              />
            </ClinicalErrorBoundary>
          )}



          {activeMainTab === 'operations' && !canAccessClinicOps && (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center max-w-md mx-auto mt-8">
              <h2 className="text-sm font-bold text-slate-900">Operations — Owner Access Required</h2>
              <p className="text-[13px] text-slate-500 mt-2 leading-relaxed">
                Stock, labs, consultant payouts, and clinic settings are visible to the clinic owner
                and front desk staff. Contact <strong>{branding.legalName}</strong> admin to change
                your access level.
              </p>
              <button
                type="button"
                onClick={() => setActiveMainTab('home')}
                className="tactile-btn mt-5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back to Today
              </button>
            </div>
          )}

          {canAccessClinicOps && activeMainTab === 'operations' && activeOpsSubTab === 'labs' && (
            <LabManager
              patient={
                visiblePatients.find((p) => p.id === currentPatientId) ||
                patients[0] ||
                null
              }
              doctorName={currentDoctor.doctor.displayName}
              planLines={treatmentPlanLines}
              clinicDbId={isLiveClinic ? liveClinicId : null}
            />
          )}

          {canAccessClinicOps && activeMainTab === 'operations' && activeOpsSubTab === 'inventory' && (
            <InventoryManager clinicDbId={isLiveClinic ? liveClinicId : null} />
          )}

          {canAccessClinicOps && activeMainTab === 'operations' && activeOpsSubTab === 'sterilization' && (
            <ClinicOperationsDashboard
              clinicDbId={isLiveClinic ? liveClinicId : null}
              rosterDoctors={rosterDoctors}
              defaultOperatorName={currentDoctor.doctor.displayName}
            />
          )}

          {canAccessClinicOps && activeMainTab === 'operations' && activeOpsSubTab === 'consultants' && (
            <ConsultantLedger
              clinicDbId={isLiveClinic ? liveClinicId : null}
              rosterDoctors={rosterDoctors}
            />
          )}

          {canAccessClinicOps && activeMainTab === 'operations' && activeOpsSubTab === 'schedule' && (
            <ConsultantSchedulePanel
              rosterDoctors={rosterDoctors}
              clinicDbId={isLiveClinic ? liveClinicId : null}
              isOwner={isClinicOwner}
            />
          )}

          {canAccessClinicOps && activeMainTab === 'operations' && activeOpsSubTab === 'dues' && (
            <DuesTracker
              clinicDbId={isLiveClinic ? liveClinicId : null}
              clinicName={branding.legalName}
            />
          )}

          {canAccessClinicOps && activeMainTab === 'operations' && activeOpsSubTab === 'branding' && (
            <ClinicBrandingSettings
              branding={branding}
              clinicDbId={isLiveClinic ? liveClinicId : null}
              onSaved={setBranding}
            />
          )}

          {canAccessClinicOps && activeMainTab === 'operations' && activeOpsSubTab === 'staff' && (
            isLiveClinic && liveClinicId ? (
              <StaffAdminPanel clinicDbId={liveClinicId} />
            ) : (
              <p className="text-sm text-slate-500">
                Staff admin is available on live clinics after signup. Demo uses the sandbox roster.
              </p>
            )
          )}

          {canAccessClinicOps && activeMainTab === 'operations' && activeOpsSubTab === 'whatsapp' && (
            patients[0] ? (
              <WhatsAppDispatcher
                patient={
                  visiblePatients.find((p) => p.id === currentPatientId) ||
                  patients[0]
                }
                clinicName={branding.legalName}
                defaultDoctorName={currentDoctor.doctor.displayName}
                clinicPhoneDisplay={branding.phone}
                clinicMapsQuery={`${branding.legalName}, ${branding.addressLine}, ${branding.cityLine}`}
              />
            ) : (
              <p className="text-sm text-slate-500">Add a patient first to dispatch WhatsApp messages.</p>
            )
          )}

          {canAccessClinicOps && activeMainTab === 'operations' && activeOpsSubTab === 'profit' && (
            <ProfitabilityCalculator />
          )}
        </div>
      </main>

      <footer className="bg-white text-slate-500 text-xs border-t border-slate-200 py-4 mt-8">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <span className="font-bold text-slate-800">{branding.legalName}</span>
            <span>·</span>
            <span>Workstation</span>
          </div>
          <div className="text-[11px] text-slate-400 text-right">
            {isLiveClinic
              ? syncNote || 'Clinic record connected · changes are saved with the clinic'
              : demo || settings.mode === 'demo'
                ? 'Interactive sandbox · sample records only'
                : 'Sign in to connect this workstation to a clinic record'}
          </div>
        </div>
      </footer>

      <DoctorAuthModal
        open={isAuthModalOpen}
        initialSelection={currentDoctor}
        onClose={() => setIsAuthModalOpen(false)}
        onConfirm={handleConfirmSession}
        availableDoctors={rosterDoctors}
      />

      <ClinicalCommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        patients={patients}
        onSelectPatient={(patientId) => {
          setCurrentPatientId(patientId);
          setActiveMainTab('operatory');
        }}
        onNavigateTab={(mainTab, subTab) => {
          setActiveMainTab(mainTab);
          if (mainTab === 'operatory' && subTab) {
            setActiveOperatorySubTab(subTab as OperatorySubTab);
          } else if (mainTab === 'operations' && subTab) {
            setActiveOpsSubTab(subTab as OpsSubTab);
          }
        }}
        onOpenDoctorSwitch={handleOpenSwitcher}
        currentDoctorName={currentDoctor.doctor.displayName}
      />

      <ClinicSubscriptionModal
        isOpen={isSubscriptionModalOpen}
        onClose={() => setIsSubscriptionModalOpen(false)}
        clinicDbId={liveClinicId}
        clinicName={branding.legalName}
        doctorName={currentDoctor.doctor.displayName}
        clinicEmail="doctor@aurasmile.clinic"
        clinicPhone={branding.phone}
        entitlement={clinicEntitlement}
        onPlanActivated={handlePlanActivated}
      />
    </div>
  );
};
