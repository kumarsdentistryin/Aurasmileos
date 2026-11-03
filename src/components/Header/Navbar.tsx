import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Lock, LogOut, Menu, Search, X } from 'lucide-react';
import { ClinicRole, ClinicSessionSelection } from '../Auth/DoctorAuthModal';
import { ClinicBranding } from '../../lib/clinicBranding';
import { BrandMark } from '../Brand/BrandMark';

export type MainWorkspaceTab = 'home' | 'operatory' | 'crm' | 'operations';

export type OperatorySubTab =
  | 'odontogram'
  | 'plan'
  | 'casesheet'
  | 'imaging'
  | 'history'
  | 'prescriptions'
  | 'consent'
  | 'billing';

export type OpsSubTab =
  | 'labs'
  | 'inventory'
  | 'sterilization'
  | 'consultants'
  | 'schedule'
  | 'branding'
  | 'staff'
  | 'whatsapp'
  | 'dues'
  | 'profit'
  | 'subscription';

interface NavbarProps {
  activeMainTab: MainWorkspaceTab;
  onMainTabChange: (tab: MainWorkspaceTab) => void;
  activeOperatorySubTab: OperatorySubTab;
  onOperatorySubTabChange: (tab: OperatorySubTab) => void;
  activeOpsSubTab: OpsSubTab;
  onOpsSubTabChange: (tab: OpsSubTab) => void;
  session: ClinicSessionSelection;
  branding: ClinicBranding;
  onOpenSwitcher: () => void;
  onLock: () => void;
  onLogout: () => void;
  /** Live clinic: mark mock ops tabs so they are not sold as synced */
  labelMockAsDemo?: boolean;
  /** Demo sandbox — institutional badge in nav (not yellow flashbang strip) */
  isDemo?: boolean;
  /** In-app subscription plan & trial status */
  entitlement?: import('../../lib/entitlements').ClinicEntitlement;
  /** Callback to trigger Razorpay / UPI subscription modal */
  onOpenSubscription?: () => void;
  /** Callback to open clinical command palette (⌘K) */
  onOpenCommandPalette?: () => void;
}

const ALL_PRIMARY_TABS: {
  id: MainWorkspaceTab;
  label: string;
  doctorLabel: string;
  roles: ClinicRole[];
  mock?: boolean;
}[] = [
  { id: 'home', label: 'Today', doctorLabel: 'Today', roles: ['DOCTOR', 'FRONT_DESK'] },
  // Clinical charting is dentist-only (blueprint §21 / §17)
  { id: 'operatory', label: 'Treat', doctorLabel: 'Treat', roles: ['DOCTOR'] },
  // Live: real PatientDirectory; demo: DentalPipelineCRM behind same tab
  // Desk and Owner doctors can view all Patients dossiers
  { id: 'crm', label: 'Patients', doctorLabel: 'Patients', roles: ['FRONT_DESK', 'DOCTOR'] },
  // Clinic ops: desk + OWNER doctors (owner is often the treating dentist)
  { id: 'operations', label: 'Clinic', doctorLabel: 'Clinic', roles: ['FRONT_DESK', 'DOCTOR'] },
];

const OPERATORY_SUB_TABS: { id: OperatorySubTab; label: string }[] = [
  { id: 'casesheet', label: 'Case Sheet' },
  { id: 'odontogram', label: 'Teeth Chart' },
  { id: 'plan', label: 'Plan' },
  { id: 'imaging', label: 'X-Ray' },
  { id: 'prescriptions', label: 'Rx' },
  { id: 'consent', label: 'Consent' },
  { id: 'billing', label: 'Bill' },
  { id: 'history', label: 'History' },
];

const OPERATORY_STEP_NUMBER: Record<OperatorySubTab, number> = {
  casesheet: 1,
  odontogram: 2,
  plan: 3,
  imaging: 4,
  prescriptions: 5,
  consent: 6,
  billing: 7,
  history: 8,
};

const OPS_SUB_TABS: { id: OpsSubTab; label: string; mock?: boolean }[] = [
  { id: 'labs', label: 'Lab Cases', mock: false },
  { id: 'inventory', label: 'Inventory', mock: false },
  { id: 'sterilization', label: 'Sterilization', mock: false },
  { id: 'consultants', label: 'Specialists', mock: false },
  { id: 'schedule', label: 'Schedule', mock: false },
  { id: 'staff', label: 'Staff', mock: false },
  { id: 'dues', label: 'Receivables', mock: false },
  { id: 'profit', label: 'Analytics', mock: false },
  { id: 'branding', label: 'Branding', mock: false },
  { id: 'subscription', label: 'Subscription', mock: false },
];

export function getVisiblePrimaryTabs(
  role: ClinicRole,
  memberRole: 'DOCTOR' | 'FRONT_DESK' | 'OWNER' | undefined,
  isDemo: boolean
) {
  const isOwnerDoctor = role === 'DOCTOR' && memberRole === 'OWNER';
  return ALL_PRIMARY_TABS.filter((tab) => {
    if (!tab.roles.includes(role)) return false;
    if (tab.id === 'operations' && role === 'DOCTOR' && !isOwnerDoctor && !isDemo) return false;
    return isDemo || !tab.mock;
  });
}

/**
 * Light clinical top bar — teal accents, day-long readable.
 */
export const Navbar: React.FC<NavbarProps> = ({
  activeMainTab,
  onMainTabChange,
  activeOperatorySubTab,
  onOperatorySubTabChange,
  activeOpsSubTab,
  onOpsSubTabChange,
  session,
  branding,
  onOpenSwitcher,
  onLock,
  onLogout,
  labelMockAsDemo = false,
  isDemo = false,
  entitlement,
  onOpenSubscription,
  onOpenCommandPalette,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const subNavRef = useRef<HTMLDivElement>(null);
  const role = session.doctor.role;
  const primaryTabs = getVisiblePrimaryTabs(role, session.doctor.memberRole, isDemo);
  const opsSubTabs = isDemo ? OPS_SUB_TABS : OPS_SUB_TABS.filter((tab) => tab.id !== 'profit');
  const showOperatorySubNav = activeMainTab === 'operatory';
  const showOpsSubNav = activeMainTab === 'operations';
  const branchShort = session.branch.name.split(' ')[0] ?? session.branch.code;
  const clinicShort =
    branding.legalName.replace(/\s+(Pvt\.?\s*Ltd\.?|Private Limited|Clinic|Dental Care).*$/i, '').trim() ||
    branding.legalName;
  const doctorShort = session.doctor.displayName.replace(/,.*$/, '').trim();
  const isDesk = role === 'FRONT_DESK';

  const isTrial = entitlement?.subscriptionStatus === 'trialing';
  const isFounderLifetime =
    entitlement?.plan === 'pro' &&
    entitlement?.subscriptionStatus === 'active' &&
    entitlement?.trialEndsAt === null;

  const planLabel = isFounderLifetime
    ? 'Lifetime'
    : entitlement?.plan === 'ai_voice'
      ? 'AI Voice'
      : entitlement?.plan === 'growth'
        ? 'Growth'
        : entitlement?.plan === 'starter' || (entitlement?.plan as string) === 'core'
          ? 'Core'
          : 'Active';

  return (
    <header data-testid="workspace-shell" className="sticky top-0 z-50 bg-[var(--color-surface)] border-b border-[var(--color-border)] text-slate-900 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 h-[52px] flex items-center gap-3 flex-nowrap">
        <button
          type="button"
          onClick={() => onMainTabChange('home')}
          className="tactile-btn shrink-0 text-left leading-tight flex items-center gap-2 max-w-[220px]"
          aria-label={`${clinicShort} — Today`}
        >
          <BrandMark size="w-8 h-8" />
          <span className="min-w-0">
            <span className="block text-sm font-bold tracking-tight text-slate-900 truncate">
              {clinicShort}
            </span>
            <span className="block text-[11px] text-slate-500 font-medium truncate">
              {branchShort}
            </span>
          </span>
        </button>

        <nav className="hidden items-center gap-1 min-w-0 flex-1 overflow-x-auto sm:flex" aria-label="Main navigation">
          {primaryTabs.map((tab) => {
            const isActive = activeMainTab === tab.id;
            const base = role === 'DOCTOR' ? tab.doctorLabel : tab.label;
            const label = labelMockAsDemo && tab.mock ? `${base} · Demo` : base;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onMainTabChange(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`tactile-btn relative h-10 min-h-[44px] lg:min-h-0 px-3 text-sm font-semibold whitespace-nowrap motion-colors ${
                  isActive
                    ? 'text-[var(--color-brand)] after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-[var(--color-brand)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((open) => !open)}
            className="tactile-btn inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--color-border)] text-slate-600 hover:bg-slate-100 sm:hidden"
            aria-expanded={mobileNavOpen}
            aria-controls="workspace-mobile-navigation"
            aria-label={mobileNavOpen ? 'Close workspace navigation' : 'Open workspace navigation'}
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          {isDemo && (
            <div data-testid="demo-environment-badge" className="hidden sm:flex items-center gap-2 h-9 pl-2.5 pr-2.5 rounded-lg bg-slate-900 text-slate-200 text-xs font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-brand)]" />
              Demo
              <Link to="/" className="text-slate-400 hover:text-white">
                Home
              </Link>
              <span className="text-slate-600">·</span>
              <Link to="/signup" className="text-slate-400 hover:text-white">
                Sign up
              </Link>
            </div>
          )}

          {onOpenSubscription && (
            <button
              type="button"
              onClick={onOpenSubscription}
              className={`tactile-btn hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border motion-colors ${
                isTrial
                  ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  : 'bg-[var(--color-brand-subtle)] text-[var(--color-brand)] border-teal-200 hover:bg-teal-100'
              }`}
              title="Manage subscription"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isTrial ? 'bg-amber-500' : 'bg-[var(--color-brand)]'}`} />
              {isTrial ? 'Free trial' : planLabel}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSwitcher}
            className="tactile-btn inline-flex items-center gap-2 h-10 pl-3 pr-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-slate-100 motion-colors"
            title="Switch profile"
            aria-label="Switch doctor or profile"
          >
            <span className="hidden sm:flex flex-col items-start leading-tight min-w-0">
              <span className="text-xs font-semibold text-slate-800 truncate max-w-[130px]">
                {isDesk ? 'Front desk' : doctorShort}
              </span>
              <span className="text-[11px] text-[var(--color-brand)] font-medium truncate max-w-[130px]">
                {isDesk ? 'Reception' : session.doctor.memberRole === 'OWNER' ? 'Owner' : (session.doctor.specialty || 'Dentist')}
              </span>
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>
          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="tactile-btn h-10 px-2.5 inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] text-slate-600 hover:bg-slate-50 text-xs font-medium"
              title="Command Palette & Quick Search (Ctrl+K)"
              aria-label="Clinical command palette"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <kbd className="hidden md:inline-block px-1 py-0.5 text-[9px] font-mono text-slate-500 bg-slate-100 border border-slate-200 rounded">
                ⌘K
              </kbd>
            </button>
          )}
          <button
            type="button"
            onClick={onLock}
            className="tactile-btn h-10 px-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] text-slate-500 hover:bg-slate-50 text-xs font-medium"
            title="Lock screen"
            aria-label="Lock screen"
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Lock</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="tactile-btn h-10 px-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] text-slate-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-xs font-medium"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>

      {mobileNavOpen && (
        <nav
          id="workspace-mobile-navigation"
          aria-label="Workspace navigation"
          className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 sm:hidden"
        >
          <div className="grid grid-cols-2 gap-2">
            {primaryTabs.map((tab) => {
              const isActive = activeMainTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    onMainTabChange(tab.id);
                    setMobileNavOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`tactile-btn min-h-11 rounded-lg px-3 text-left text-sm font-semibold ${
                    isActive
                      ? 'bg-[var(--color-brand)] text-white'
                      : 'border border-[var(--color-border)] bg-white text-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {(showOperatorySubNav || showOpsSubNav) && (
        <div className="border-t border-slate-200/70 bg-white/95 backdrop-blur-md">
          <div
            ref={subNavRef}
            className="no-scrollbar mx-auto flex min-h-11 max-w-7xl items-center overflow-x-auto px-4 py-1.5"
          >
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100/80 rounded-xl border border-slate-200/70">
              {showOperatorySubNav &&
                OPERATORY_SUB_TABS.map((item) => {
                  const isActive = activeOperatorySubTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOperatorySubTabChange(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={`Treat step ${OPERATORY_STEP_NUMBER[item.id]}: ${item.label}`}
                      className={`tactile-btn inline-flex items-center h-8 whitespace-nowrap rounded-lg px-3 text-xs transition-all ${
                        isActive
                          ? 'bg-white text-slate-900 font-bold shadow-2xs border border-slate-200/80'
                          : 'text-slate-600 hover:text-slate-900 font-medium hover:bg-white/60'
                      }`}
                    >
                      <span
                        className={`mr-1.5 text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
                          isActive
                            ? 'bg-teal-50 text-teal-700 border border-teal-200/60'
                            : 'bg-slate-200/60 text-slate-500'
                        }`}
                      >
                        {OPERATORY_STEP_NUMBER[item.id]}
                      </span>
                      {item.label}
                    </button>
                  );
                })}

              {showOpsSubNav && (
                <>
                  {opsSubTabs.map((item) => {
                    const isActive = activeOpsSubTab === item.id;
                    const label = labelMockAsDemo && item.mock ? `${item.label} · Demo` : item.label;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onOpsSubTabChange(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`tactile-btn inline-flex items-center h-8 whitespace-nowrap rounded-lg px-3 text-xs transition-all ${
                          isActive
                            ? 'bg-white text-slate-900 font-bold shadow-2xs border border-slate-200/80'
                            : 'text-slate-600 hover:text-slate-900 font-medium hover:bg-white/60'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
