import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ClinicDoctorOption,
  ClinicSessionSelection,
  DEFAULT_CLINIC_SESSION,
} from '../components/Auth/DoctorAuthModal';
import {
  ClinicStaffOption,
  canUnlockAsStaff,
  getAuthSessionUserId,
  listClinicStaff,
  listDemoStaff,
  listLiveMemberships,
  membershipToSession,
  signOutLive,
  updateClinicSubscription,
} from '../lib/clinicAuth';
import {
  clearClinicSession,
  isDemoMode,
  isStaffLocked,
  loadClinicSession,
  loadStationContext,
  saveClinicSession,
  setDemoMode,
  setStaffLocked,
  buildSessionFromStation,
} from '../lib/clinicSession';
import { isSupabaseConfigured } from '../lib/supabase';
import { ClinicBranding, getClinicBranding } from '../lib/clinicBranding';
import { loadLocalBranding } from '../lib/brandingRepository';
import {
  ClinicEntitlement,
  ClinicPlan,
  OPEN_TRIAL_ENTITLEMENT,
  canWriteClinicData,
  daysLeftInTrial,
} from '../lib/entitlements';
import { trackOnboardingEvent } from '../lib/funnelTracking';
import { clearTreatmentSession } from '../lib/clinicalPersistence';
import { initializePhiSecurity } from '../lib/phiSecurityGuard';

export interface ClinicSessionContextValue {
  currentDoctor: ClinicSessionSelection;
  setCurrentDoctor: React.Dispatch<React.SetStateAction<ClinicSessionSelection>>;
  isLocked: boolean;
  setIsLocked: React.Dispatch<React.SetStateAction<boolean>>;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isSubscriptionModalOpen: boolean;
  setIsSubscriptionModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  bootReady: boolean;
  setBootReady: React.Dispatch<React.SetStateAction<boolean>>;
  clinicNameHint: string | undefined;
  rosterDoctors: ClinicStaffOption[];
  setRosterDoctors: React.Dispatch<React.SetStateAction<ClinicStaffOption[]>>;
  branding: ClinicBranding;
  setBranding: React.Dispatch<React.SetStateAction<ClinicBranding>>;
  unlockHint: string | null;
  setUnlockHint: React.Dispatch<React.SetStateAction<string | null>>;
  liveClinicId: string | null;
  demo: boolean;
  isLiveClinic: boolean;
  planClinicKey: string;
  clinicEntitlement: ClinicEntitlement;
  clinicWritable: boolean;
  trialDaysLeft: number | null;
  showTrialEndingBanner: boolean;
  viewerMemberId: string | null;
  isFrontDesk: boolean;
  isDoctor: boolean;
  isClinicOwner: boolean;
  canAccessClinicOps: boolean;
  clinicBranchLabel: string;
  handlePlanActivated: (newPlan: ClinicPlan, paymentRef: string) => Promise<void>;
  handleUnlockRequest: (doctor: ClinicDoctorOption) => void;
  handleConfirmSession: (selection: ClinicSessionSelection) => void;
  handleOpenSwitcher: () => void;
  handleLock: () => void;
  handleLogout: () => void;
}

const ClinicSessionContext = createContext<ClinicSessionContextValue | null>(null);

export const useClinicSessionContext = (): ClinicSessionContextValue => {
  const ctx = useContext(ClinicSessionContext);
  if (!ctx) {
    throw new Error('useClinicSessionContext must be used within ClinicSessionProvider');
  }
  return ctx;
};

export interface ClinicSessionProviderProps {
  children: React.ReactNode;
  onDemoBootInit?: () => void;
}

export const ClinicSessionProvider: React.FC<ClinicSessionProviderProps> = ({
  children,
  onDemoBootInit,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [currentDoctor, setCurrentDoctor] = useState<ClinicSessionSelection>(
    () => loadClinicSession() ?? DEFAULT_CLINIC_SESSION
  );
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(() => isStaffLocked());
  const [bootReady, setBootReady] = useState<boolean>(() => {
    return Boolean(
      loadClinicSession() ||
      isDemoMode() ||
      (typeof window !== 'undefined' && window.location.search.includes('demo=1'))
    );
  });
  const [clinicNameHint, setClinicNameHint] = useState<string | undefined>();
  const [unlockHint, setUnlockHint] = useState<string | null>(null);

  const [branding, setBranding] = useState<ClinicBranding>(() =>
    loadLocalBranding(DEFAULT_CLINIC_SESSION.branch.id) ??
    getClinicBranding(DEFAULT_CLINIC_SESSION.branch.id)
  );

  const [rosterDoctors, setRosterDoctors] = useState<ClinicStaffOption[]>(() =>
    listDemoStaff()
  );

  const liveClinicId = currentDoctor.clinicDbId ?? loadStationContext()?.clinicDbId ?? null;
  const demo = isDemoMode();
  const isLiveClinic = Boolean(liveClinicId && isSupabaseConfigured() && !demo);
  const planClinicKey = liveClinicId ?? (demo ? 'demo' : `branch:${currentDoctor.branch.id}`);

  const clinicEntitlement = currentDoctor.entitlement ?? OPEN_TRIAL_ENTITLEMENT;
  const clinicWritable = !isLiveClinic || canWriteClinicData(clinicEntitlement);
  const trialDaysLeft = daysLeftInTrial(clinicEntitlement.trialEndsAt);
  const showTrialEndingBanner =
    isLiveClinic &&
    clinicWritable &&
    clinicEntitlement.subscriptionStatus === 'trialing' &&
    trialDaysLeft !== null &&
    trialDaysLeft <= 7;

  const viewerMemberId = currentDoctor.doctor.memberId ?? null;
  const isFrontDesk = currentDoctor.doctor.role === 'FRONT_DESK';
  const isDoctor = currentDoctor.doctor.role === 'DOCTOR';
  const isClinicOwner = currentDoctor.doctor.memberRole === 'OWNER';
  const canAccessClinicOps = demo || isFrontDesk || isClinicOwner || isDoctor;
  const clinicBranchLabel = `${currentDoctor.branch.name} (${currentDoctor.branch.code})`;

  const handlePlanActivated = async (newPlan: ClinicPlan, _paymentRef: string) => {
    setCurrentDoctor((prev) => ({
      ...prev,
      entitlement: {
        ...clinicEntitlement,
        plan: newPlan,
        subscriptionStatus: 'active',
      },
    }));

    if (isLiveClinic && liveClinicId) {
      try {
        await updateClinicSubscription(liveClinicId, {
          plan: newPlan,
          subscription_status: 'active',
        });
      } catch (e) {
        console.warn('[AuraSmile] could not persist subscription update to Supabase:', e);
      }
    }
  };

  useEffect(() => {
    if (liveClinicId && !demo) return;
    const local =
      loadLocalBranding(currentDoctor.branch.id) ??
      getClinicBranding(currentDoctor.branch.id);
    setBranding(local);
  }, [currentDoctor.branch.id, liveClinicId, demo]);

  // Boot: demo CTA, live membership, or redirect home
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const wantsDemo = searchParams.get('demo') === '1';
      if (!wantsDemo && isSupabaseConfigured()) {
        const signedInUserId = await getAuthSessionUserId();
        if (signedInUserId) setDemoMode(false);
      }
      if (wantsDemo) {
        setDemoMode(true);
        setStaffLocked(false);
        saveClinicSession(DEFAULT_CLINIC_SESSION);
        setCurrentDoctor(DEFAULT_CLINIC_SESSION);
        setRosterDoctors(listDemoStaff());
        setIsLocked(false);
        if (onDemoBootInit) onDemoBootInit();
        void trackOnboardingEvent({ step: 'demo_opened' });
        if (!cancelled) setBootReady(true);
        navigate('/app', { replace: true });
        return;
      }

      const locked = isStaffLocked();
      setIsLocked(locked);

      let clinic = loadClinicSession();
      const station = loadStationContext();

      if (isSupabaseConfigured() && !isDemoMode()) {
        try {
          const authUserId = await getAuthSessionUserId();
          if (!authUserId) {
            // Stale live session without active auth — send to login, not demo chart
            if (clinic?.clinicDbId || station?.clinicDbId) {
              if (!cancelled) {
                setStaffLocked(true);
                navigate('/login');
                return;
              }
            } else if (!cancelled) {
              navigate('/');
              return;
            }
            return;
          }

          const memberships = await listLiveMemberships();
          if (!cancelled && memberships.length > 0 && memberships[0]) {
            const restored = membershipToSession(
              memberships[0],
              clinic?.chair.id,
              clinic?.clinicScale ?? 'SINGLE'
            );
            const keepMemberId = clinic?.doctor?.memberId;
            if (
              clinic &&
              keepMemberId &&
              clinic.clinicDbId === restored.clinicDbId &&
              memberships.some((m) => m.member.id === keepMemberId)
            ) {
              setCurrentDoctor({
                ...clinic,
                entitlement: restored.entitlement,
              });
            } else {
              clinic = restored;
              setCurrentDoctor(restored);
              if (!locked) saveClinicSession(restored);
            }
            setClinicNameHint(memberships[0].clinic.name);
            if (!memberships[0].clinic.onboarding_completed_at) {
              navigate('/onboarding');
              return;
            }
            const staff = await listClinicStaff(memberships[0].clinic.id);
            if (!cancelled && staff.length > 0) setRosterDoctors(staff);
            
            // Initialize PHI security for live clinic
            await initializePhiSecurity(memberships[0].clinic.id, false);
          } else if (clinic) {
            if (!cancelled) {
              setCurrentDoctor(clinic);
              if (clinic.clinicDbId) {
                const staff = await listClinicStaff(clinic.clinicDbId);
                if (!cancelled && staff.length > 0) setRosterDoctors(staff);
                // Initialize PHI security for restored live clinic
                await initializePhiSecurity(clinic.clinicDbId, false);
              }
            }
          } else if (!cancelled) {
            navigate('/onboarding');
            return;
          }
        } catch (err) {
          console.warn('[AuraSmile] clinic session boot error:', err);
          if (clinic && !cancelled) setCurrentDoctor(clinic);
        }
      } else if (isDemoMode()) {
        setRosterDoctors(listDemoStaff());
        if (clinic) setCurrentDoctor(clinic);
        // Initialize PHI security in demo mode
        await initializePhiSecurity(null, true);
      } else if (clinic) {
        setCurrentDoctor(clinic);
      } else {
        navigate('/');
        return;
      }

      if (!cancelled) setBootReady(true);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConfirmSession = (selection: ClinicSessionSelection) => {
    setUnlockHint(null);
    setCurrentDoctor(selection);
    saveClinicSession(selection);
    setIsLocked(false);
    setStaffLocked(false);
    setIsAuthModalOpen(false);
    if (selection.clinicDbId) setDemoMode(false);
  };

  const handleOpenSwitcher = () => {
    clearTreatmentSession();
    setStaffLocked(true);
    setIsLocked(true);
    setIsAuthModalOpen(false);
  };

  const handleLock = () => {
    setStaffLocked(true);
    setIsLocked(true);
    setIsAuthModalOpen(false);
  };

  const handleLogout = () => {
    clearTreatmentSession();
    clearClinicSession();
    void signOutLive();
    setDemoMode(false);
    setUnlockHint(null);
    setCurrentDoctor(DEFAULT_CLINIC_SESSION);
    setStaffLocked(true);
    setIsLocked(true);
    setIsAuthModalOpen(false);
    navigate('/');
  };

  const handleUnlockRequest = (doctor: ClinicDoctorOption) => {
    void (async () => {
      const clinicId = liveClinicId;
      if (clinicId && !demo) {
        const staff = doctor as ClinicStaffOption;
        const [authUserId, memberships] = await Promise.all([
          getAuthSessionUserId(),
          listLiveMemberships(),
        ]);
        const verdict = canUnlockAsStaff(staff, authUserId, memberships, clinicId);

        if (verdict === 'ok') {
          const match = memberships.find((m) => m.member.id === staff.memberId);
          if (
            !match ||
            !authUserId ||
            (match.member.user_id && match.member.user_id !== authUserId)
          ) {
            setUnlockHint(
              'You can only unlock as your own roster membership. Use Staff Admin (owner) to manage other seats.'
            );
            setIsAuthModalOpen(true);
            return;
          }
          setCurrentDoctor(membershipToSession(match, currentDoctor.chair.id));
          setUnlockHint('Enter your password to unlock this station.');
          setIsAuthModalOpen(true);
          return;
        }

        if (verdict === 'claim_invite') {
          setUnlockHint(
            'This roster seat is unclaimed. Sign up or sign in with the invite email to claim it — you cannot unlock as someone else.'
          );
          setIsAuthModalOpen(true);
          return;
        }

        if (verdict === 'auth_required') {
          setUnlockHint('Sign in with your clinic account to unlock this station.');
          setIsAuthModalOpen(true);
          return;
        }

        setUnlockHint(
          'You can only unlock as your own roster membership. Use Staff Admin (owner) to manage other seats.'
        );
        setIsAuthModalOpen(true);
        return;
      }

      setUnlockHint(null);
      const next = buildSessionFromStation(doctor);
      setCurrentDoctor(next);
      setIsAuthModalOpen(true);
    })();
  };

  const value = useMemo<ClinicSessionContextValue>(
    () => ({
      currentDoctor,
      setCurrentDoctor,
      isLocked,
      setIsLocked,
      isAuthModalOpen,
      setIsAuthModalOpen,
      isSubscriptionModalOpen,
      setIsSubscriptionModalOpen,
      bootReady,
      setBootReady,
      clinicNameHint,
      rosterDoctors,
      setRosterDoctors,
      branding,
      setBranding,
      unlockHint,
      setUnlockHint,
      liveClinicId,
      demo,
      isLiveClinic,
      planClinicKey,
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
    }),
    [
      currentDoctor,
      isLocked,
      isAuthModalOpen,
      isSubscriptionModalOpen,
      bootReady,
      clinicNameHint,
      rosterDoctors,
      branding,
      unlockHint,
      liveClinicId,
      demo,
      isLiveClinic,
      planClinicKey,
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
    ]
  );

  return (
    <ClinicSessionContext.Provider value={value}>
      {children}
    </ClinicSessionContext.Provider>
  );
};
