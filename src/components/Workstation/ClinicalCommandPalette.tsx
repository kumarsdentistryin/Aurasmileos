import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  User,
  Activity,
  Calendar,
  FileText,
  Sparkles,
  Layers,
  FlaskConical,
  CreditCard,
  Package,
  Users,
  ShieldCheck,
  Stethoscope,
  CornerDownLeft,
  MessageCircle,
} from 'lucide-react';
import { Patient } from '../../domain/types';
import { MainWorkspaceTab, OperatorySubTab, OpsSubTab } from '../Header/Navbar';

export interface ClinicalCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  patients: Patient[];
  onSelectPatient: (patientId: string) => void;
  onNavigateTab: (mainTab: MainWorkspaceTab, subTab?: OperatorySubTab | OpsSubTab) => void;
  onOpenDoctorSwitch: () => void;
  currentDoctorName?: string;
}

interface CommandItem {
  id: string;
  category: 'PATIENTS' | 'WORKFLOW' | 'CLINICAL' | 'OPERATIONS' | 'DOCTOR';
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ReactNode;
  action: () => void;
}

export const ClinicalCommandPalette: React.FC<ClinicalCommandPaletteProps> = ({
  isOpen,
  onClose,
  patients,
  onSelectPatient,
  onNavigateTab,
  onOpenDoctorSwitch,
  currentDoctorName = 'Doctor',
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const result: CommandItem[] = [];

    // 1. Patient search
    patients.forEach((p) => {
      const match =
        !q ||
        p.fullName.toLowerCase().includes(q) ||
        (p.mrn && p.mrn.toLowerCase().includes(q)) ||
        (p.phoneNumber && p.phoneNumber.includes(q));

      if (match) {
        result.push({
          id: `patient-${p.id}`,
          category: 'PATIENTS',
          title: p.fullName,
          subtitle: `MRN: ${p.mrn || p.id} · ${p.phoneNumber || 'No phone'} · Chair: ${p.primaryChair || 'Main'}`,
          badge: 'Patient Dossier',
          icon: <User className="w-4 h-4 text-teal-600" />,
          action: () => {
            onSelectPatient(p.id);
            onNavigateTab('operatory', 'casesheet');
            onClose();
          },
        });
      }
    });

    // 2. Clinical Operatory navigation
    const operatoryActions: {
      subTab: OperatorySubTab;
      title: string;
      subtitle: string;
      icon: React.ReactNode;
    }[] = [
      {
        subTab: 'casesheet',
        title: 'Case Sheet & Chief Complaint',
        subtitle: 'Medical history alerts, systemic tags, clinical examination SOAP notes',
        icon: <FileText className="w-4 h-4 text-cyan-600" />,
      },
      {
        subTab: 'odontogram',
        title: 'Teeth Chart (FDI Odontogram)',
        subtitle: 'Adult (11-48) & Pediatric (51-85) charts, surface charting, condition chips',
        icon: <Activity className="w-4 h-4 text-indigo-600" />,
      },
      {
        subTab: 'plan',
        title: 'Treatment Plan & 3-Tier Case Presenter',
        subtitle: 'Phased sequences, fee estimates, CareStack™ visual patient presentation',
        icon: <Sparkles className="w-4 h-4 text-amber-600" />,
      },
      {
        subTab: 'imaging',
        title: 'X-Ray & Radiology Studio (RVG / IOPA)',
        subtitle: 'Canal working length caliper, contrast/brightness filters, split comparison',
        icon: <Layers className="w-4 h-4 text-blue-600" />,
      },
      {
        subTab: 'prescriptions',
        title: 'Rx Prescription Pad & VoiceRx',
        subtitle: '1-tap Indian dental drug packs, penicillin allergy guard, print PDF',
        icon: <Stethoscope className="w-4 h-4 text-emerald-600" />,
      },
      {
        subTab: 'consent',
        title: 'Bilingual Clinical Consent Pad',
        subtitle: 'RCT, extraction, surgical and implant legal templates with digital stylus sign',
        icon: <ShieldCheck className="w-4 h-4 text-purple-600" />,
      },
      {
        subTab: 'billing',
        title: 'Billing, Receipts & UPI QR',
        subtitle: 'Instant Dynamic UPI QR, token advance, visit split receipts, GST B2C/B2B',
        icon: <CreditCard className="w-4 h-4 text-teal-700" />,
      },
    ];

    operatoryActions.forEach((op) => {
      if (!q || op.title.toLowerCase().includes(q) || op.subtitle.toLowerCase().includes(q)) {
        result.push({
          id: `operatory-${op.subTab}`,
          category: 'CLINICAL',
          title: op.title,
          subtitle: op.subtitle,
          badge: 'Treat Tab',
          icon: op.icon,
          action: () => {
            onNavigateTab('operatory', op.subTab);
            onClose();
          },
        });
      }
    });

    // 3. Operations & Clinic Navigation
    const opsActions: {
      tab: MainWorkspaceTab;
      subTab?: OpsSubTab;
      title: string;
      subtitle: string;
      icon: React.ReactNode;
    }[] = [
      {
        tab: 'home',
        title: 'Today · Floor Activity & Chairs',
        subtitle: 'Day-chair calendar, live patient queue, seated chair timers, collection stats',
        icon: <Calendar className="w-4 h-4 text-slate-700" />,
      },
      {
        tab: 'crm',
        title: 'Patients · Master Clinic Directory',
        subtitle: 'Search all active and archived patient records, follow-ups, pending dues',
        icon: <Users className="w-4 h-4 text-blue-700" />,
      },
      {
        tab: 'operations',
        subTab: 'labs',
        title: 'Dental Lab Order Hub',
        subtitle: 'Crown & bridge tracking, VITA shade guide, DentCare / Illusion delivery dates',
        icon: <FlaskConical className="w-4 h-4 text-amber-700" />,
      },
      {
        tab: 'operations',
        subTab: 'consultants',
        title: 'Visiting Specialist Ledger',
        subtitle: 'Automated doctor commission split engine, 10% TDS, monthly payout statement',
        icon: <Users className="w-4 h-4 text-indigo-700" />,
      },
      {
        tab: 'operations',
        subTab: 'inventory',
        title: 'Clinic Consumables & Stock',
        subtitle: 'Rotary files, composite kits, impression materials, low-stock threshold alert',
        icon: <Package className="w-4 h-4 text-emerald-700" />,
      },
      {
        tab: 'operations',
        subTab: 'whatsapp',
        title: 'WhatsApp Concierge & Recall',
        subtitle: '1-tap post-op extraction/RCT instructions, 6-month cleaning recall',
        icon: <MessageCircle className="w-4 h-4 text-teal-600" />,
      },
    ];

    opsActions.forEach((op) => {
      if (!q || op.title.toLowerCase().includes(q) || op.subtitle.toLowerCase().includes(q)) {
        result.push({
          id: `nav-${op.tab}-${op.subTab || 'main'}`,
          category: 'OPERATIONS',
          title: op.title,
          subtitle: op.subtitle,
          badge: 'Operations',
          icon: op.icon,
          action: () => {
            onNavigateTab(op.tab, op.subTab);
            onClose();
          },
        });
      }
    });

    // 4. Doctor switch
    if (!q || 'doctor switch auth lock prem ananya'.includes(q)) {
      result.push({
        id: 'switch-doctor',
        category: 'DOCTOR',
        title: `Switch Attending Doctor / Staff PIN (Active: ${currentDoctorName})`,
        subtitle: 'Quick unlock between Dr. Prem Kumar, Dr. Ananya Sharma, or Front Desk',
        badge: 'Staff Auth',
        icon: <User className="w-4 h-4 text-teal-600" />,
        action: () => {
          onOpenDoctorSwitch();
          onClose();
        },
      });
    }

    return result;
  }, [query, patients, onSelectPatient, onNavigateTab, onOpenDoctorSwitch, currentDoctorName, onClose]);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < items.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : items.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = items[selectedIndex];
      if (selected) {
        selected.action();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-950/65 backdrop-blur-sm p-4 animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[75vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="relative flex items-center border-b border-slate-200 px-4 py-3.5 bg-white">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a patient name, procedure, tooth #, or tab (e.g. Rahul, RCT, Lab, Dr Prem)..."
            className="w-full pl-3 pr-8 text-sm text-slate-900 placeholder-slate-400 focus:outline-none bg-transparent"
          />
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-100 border border-slate-200 rounded">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div ref={listRef} className="overflow-y-auto p-2 space-y-1 flex-1">
          {items.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No results found for &ldquo;{query}&rdquo;. Try typing a patient name, procedure, or tab.
            </div>
          ) : (
            items.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between p-2.5 rounded-xl text-xs cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-teal-50 border border-teal-200 text-teal-950 shadow-2xs'
                      : 'hover:bg-slate-50 border border-transparent text-slate-700'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-teal-100 text-teal-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold truncate text-slate-900">{item.title}</span>
                        {item.badge && (
                          <span
                            className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                              isSelected
                                ? 'bg-teal-200 text-teal-900'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                      {item.subtitle && (
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">{item.subtitle}</p>
                      )}
                    </div>
                  </div>

                  {isSelected && (
                    <CornerDownLeft className="w-3.5 h-3.5 text-teal-600 shrink-0 ml-2" />
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Shortcut Guide */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center space-x-3">
            <span><kbd className="px-1 py-0.5 font-mono bg-white border border-slate-200 rounded text-[10px]">↑</kbd> <kbd className="px-1 py-0.5 font-mono bg-white border border-slate-200 rounded text-[10px]">↓</kbd> to navigate</span>
            <span><kbd className="px-1.5 py-0.5 font-mono bg-white border border-slate-200 rounded text-[10px]">↵</kbd> to select</span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">Dentally™ Ergonomics · AuraSmile OS</span>
        </div>
      </div>
    </div>
  );
};
