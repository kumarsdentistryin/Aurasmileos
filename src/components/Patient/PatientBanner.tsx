import React, { useEffect, useMemo, useRef, useState } from 'react';
import { nextVisitLabel } from '../../domain/followUp';
import { Patient } from '../../domain/types';
import { AlertTriangle, Calendar, Phone, Armchair, Search, ShieldAlert } from 'lucide-react';

interface PatientBannerProps {
  currentPatient: Patient;
  allPatients: Patient[];
  onSelectPatient: (patient: Patient) => void;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const PatientBanner: React.FC<PatientBannerProps> = ({
  currentPatient,
  allPatients,
  onSelectPatient,
}) => {
  const [patientQuery, setPatientQuery] = useState('');
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);
  const sortedAlerts = [...currentPatient.medicalAlerts].sort((a, b) => {
    if (a.severity === b.severity) return 0;
    return a.severity === 'CRITICAL' ? -1 : 1;
  });

  const quickPatients = useMemo(
    () =>
      [...allPatients]
        .filter((p) => p.id !== currentPatient.id)
        .slice(0, 3),
    [allPatients, currentPatient.id]
  );

  const switcherMatches = useMemo(() => {
    const query = patientQuery.trim().toLocaleLowerCase();
    const list = [...allPatients].sort((a, b) => a.fullName.localeCompare(b.fullName));
    if (!query) return list;
    return list.filter((patient) =>
      `${patient.fullName} ${patient.mrn}`.toLocaleLowerCase().includes(query)
    );
  }, [allPatients, patientQuery]);

  useEffect(() => {
    if (!switcherOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (switcherRef.current?.contains(event.target as Node)) return;
      setSwitcherOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSwitcherOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [switcherOpen]);

  const choosePatient = (patient: Patient) => {
    setPatientQuery('');
    setSwitcherOpen(false);
    onSelectPatient(patient);
  };

  const nextLabel = nextVisitLabel(currentPatient.nextAppointmentDate);

  return (
    <div className="border-b border-slate-200/90 bg-white shadow-3xs sticky top-[52px] z-20">
      <div className="mx-auto max-w-7xl px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Patient Avatar & Demographic Details */}
          <div className="flex items-center space-x-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 text-white font-bold text-sm tracking-wider shadow-xs">
              {initials(currentPatient.fullName)}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold tracking-tight text-slate-950">
                  {currentPatient.fullName}
                </h3>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  {currentPatient.gender}, {currentPatient.age}y
                </span>
                <span className="text-[11px] font-mono text-slate-500 font-medium">
                  MRN: <strong className="text-slate-800">{currentPatient.mrn}</strong>
                </span>
                {currentPatient.bloodGroup && (
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200 font-bold">
                    {currentPatient.bloodGroup}
                  </span>
                )}
              </div>

              {/* Sub-row: Chair, Phone, Next Appointment */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 mt-0.5 font-medium">
                {currentPatient.phoneNumber && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3 text-slate-400" />
                    {currentPatient.phoneNumber}
                  </span>
                )}
                {currentPatient.primaryChair && (
                  <span className="inline-flex items-center gap-1 text-teal-700">
                    <Armchair className="w-3 h-3 text-teal-600" />
                    {currentPatient.primaryChair}
                  </span>
                )}
                {nextLabel && (
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    Next: {nextLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Quick Patient Search & Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative" ref={switcherRef}>
              <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-xs text-slate-500 focus-within:border-[var(--color-brand)] focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-500/15 transition-all">
                <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <input
                  value={patientQuery}
                  onChange={(e) => {
                    setPatientQuery(e.target.value);
                    setSwitcherOpen(true);
                  }}
                  onFocus={() => setSwitcherOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && switcherMatches[0]) choosePatient(switcherMatches[0]);
                  }}
                  aria-expanded={switcherOpen}
                  aria-controls="patient-switcher-list"
                  placeholder="Switch patient (name or MRN)…"
                  className="w-48 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
                />
              </label>
              {switcherOpen && (
                <ul
                  id="patient-switcher-list"
                  role="listbox"
                  aria-label="Clinic patients"
                  className="absolute right-0 top-full z-30 mt-1 max-h-64 w-72 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg shadow-slate-900/10"
                >
                  {switcherMatches.length === 0 ? (
                    <li className="px-3 py-2 text-[11px] text-slate-400">No matching chart.</li>
                  ) : (
                    switcherMatches.map((patient) => (
                      <li key={patient.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={patient.id === currentPatient.id}
                          onClick={() => choosePatient(patient)}
                          className="flex w-full flex-col items-start px-3 py-1.5 text-left hover:bg-teal-50"
                        >
                          <span className="text-xs font-semibold text-slate-900">{patient.fullName}</span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {patient.mrn} · {patient.gender}, {patient.age}y
                          </span>
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>

            {quickPatients.length > 0 && (
              <div className="hidden lg:flex items-center gap-1">
                {quickPatients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPatient(p)}
                    className="tactile-btn text-[11px] font-semibold px-2 py-1 rounded-md border border-slate-200 bg-white hover:border-teal-500 hover:text-teal-800 text-slate-600 transition-colors"
                  >
                    {p.fullName.split(' ')[0]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Medical Alerts Bar: Compact & Non-Intrusive */}
        {sortedAlerts.length > 0 && (
          <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
              <ShieldAlert className="w-3 h-3 text-rose-600" />
              Medical Alerts ({sortedAlerts.length})
            </span>
            {sortedAlerts.map((alert) => {
              const isCritical = alert.severity === 'CRITICAL';
              return (
                <div
                  key={alert.id}
                  title={alert.clinicalImplication || alert.label}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border transition-colors cursor-help ${
                    isCritical
                      ? 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100'
                      : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <AlertTriangle className={`w-3 h-3 ${isCritical ? 'text-rose-600' : 'text-amber-600'}`} />
                  <span>{alert.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
