import React from 'react';
import {
  Sparkles,
  AlertTriangle,
  Clock,
  IndianRupee,
  FlaskConical,
  ArrowRight,
  ShieldAlert,
  Activity,
} from 'lucide-react';
import { HomeQueueAppointment } from './AuraSmileHomeDashboard';
import { Patient } from '../../domain/types';
import { formatPaiseToInr } from '../../domain/financials';

export interface SmartMorningHuddleViewProps {
  appointments: HomeQueueAppointment[];
  patients?: Patient[];
  isClinicOwner: boolean;
  openLabSlips: number;
  ownerTodayRevenuePaise: number;
  ownerOutstandingPaise: number;
  activeDoctorName: string;
  clinicBrandName?: string;
  onOpenChart: (patientId: string) => void;
}

export const SmartMorningHuddleView: React.FC<SmartMorningHuddleViewProps> = ({
  appointments,
  patients = [],
  isClinicOwner,
  openLabSlips,
  ownerTodayRevenuePaise,
  ownerOutstandingPaise,
  activeDoctorName,
  clinicBrandName = 'AuraSmile Dental Care',
  onOpenChart,
}) => {
  // 1. Identify patients with medical alerts today
  const patientsTodayWithAlerts = appointments
    .map((appt) => {
      const patient = patients.find((p) => p.id === appt.patientId || p.fullName === appt.patientName);
      if (!patient || patient.medicalAlerts.length === 0) return null;
      return {
        appt,
        patient,
        alerts: patient.medicalAlerts,
      };
    })
    .filter(Boolean) as {
    appt: HomeQueueAppointment;
    patient: Patient;
    alerts: Patient['medicalAlerts'];
  }[];

  // 2. Identify in-treatment or waiting patients
  const inChairCount = appointments.filter((a) => a.status === 'IN_CHAIR').length;
  const waitingCount = appointments.filter((a) => a.status === 'WAITING_IN_LOBBY').length;
  const completedCount = appointments.filter((a) => a.status === 'COMPLETED').length;

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Morning Huddle Header */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white p-5 shadow-lg border border-teal-800/40 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-300 shrink-0">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold tracking-tight">Clinical Morning Huddle & Intelligence</h2>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-teal-500/20 border border-teal-400/30 text-teal-300">
                {isClinicOwner ? 'Principal Huddle' : 'Associate Huddle'}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Practice overview for <strong className="text-white">{activeDoctorName}</strong> · {clinicBrandName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/10 text-center">
            <div className="text-[10px] text-slate-300">Chair Status</div>
            <div className="font-bold text-emerald-400 font-mono">
              {inChairCount} Active · {waitingCount} In Lobby
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/10 text-center">
            <div className="text-[10px] text-slate-300">Expected Patients</div>
            <div className="font-bold text-teal-300 font-mono">{appointments.length} Total</div>
          </div>
        </div>
      </div>

      {/* 4-Grid Intelligence Pulse */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Medical Risk & Infection Safeguards */}
        <div className="surface-card p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <div className="flex items-center space-x-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Medical Alerts Safeguard Today
              </h3>
            </div>
            <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200">
              {patientsTodayWithAlerts.length} Flagged
            </span>
          </div>

          {patientsTodayWithAlerts.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">
              ✓ No high-risk medical alerts among scheduled patients today.
            </div>
          ) : (
            <div className="space-y-2.5">
              {patientsTodayWithAlerts.map(({ appt, patient, alerts }) => (
                <div
                  key={appt.id}
                  className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <strong className="text-slate-900">{patient.fullName}</strong>
                      <span className="text-slate-500 font-mono ml-2">
                        {appt.scheduledTime} · Chair: {appt.chairLabel}
                      </span>
                    </div>
                    {appt.patientId && (
                      <button
                        type="button"
                        onClick={() => onOpenChart(appt.patientId!)}
                        className="text-[11px] font-bold text-teal-700 hover:text-teal-900 underline inline-flex items-center gap-0.5"
                      >
                        Open chart <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {alerts.map((alert) => (
                      <span
                        key={alert.id}
                        className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-rose-300 text-rose-900 shadow-3xs"
                      >
                        <AlertTriangle className="w-3 h-3 text-rose-600" />
                        {alert.label}
                      </span>
                    ))}
                  </div>

                  <p className="text-[11px] text-slate-600 italic">
                    Protocol: Verify blood sugar / vitals and antibiotic premedication before invasive surgical or endodontic procedures.
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Card 2: Dental Lab & Prosthetics Deliveries */}
        <div className="surface-card p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <div className="flex items-center space-x-2">
              <FlaskConical className="w-4 h-4 text-amber-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Prosthetics & Lab Readiness
              </h3>
            </div>
            <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
              {openLabSlips} Active Orders
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-200 flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900">DentCare & Local Lab Deliveries:</strong>
                <p className="text-slate-600 text-[11px] mt-0.5">
                  Verify crowns and aligners before patients arrive for crown cementation or trial sittings.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-800">VITA Shade Matching:</span>
                <p className="text-[11px] text-slate-500">A2 / A3 are most common shades used this month</p>
              </div>
              <span className="text-xs font-mono font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                Lab Hub Synced
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Financial Pulse & Receivables */}
        <div className="surface-card p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <div className="flex items-center space-x-2">
              <IndianRupee className="w-4 h-4 text-emerald-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Revenue & Receivables Pulse
              </h3>
            </div>
            <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
              Real-Time
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200">
              <span className="text-slate-500 block text-[10px] font-medium">Collections Settled Today</span>
              <span className="text-lg font-bold font-mono text-emerald-800 mt-1 block">
                {formatPaiseToInr(ownerTodayRevenuePaise, false)}
              </span>
              <span className="text-[10px] text-emerald-700 font-medium">Direct UPI + Cash</span>
            </div>

            <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-200">
              <span className="text-slate-500 block text-[10px] font-medium">Pending Dues Pipeline</span>
              <span className="text-lg font-bold font-mono text-amber-800 mt-1 block">
                {formatPaiseToInr(ownerOutstandingPaise, false)}
              </span>
              <span className="text-[10px] text-amber-700 font-medium">To be collected at desk</span>
            </div>
          </div>
        </div>

        {/* Card 4: Chairside Turnaround & Frictionless Flow */}
        <div className="surface-card p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <div className="flex items-center space-x-2">
              <Activity className="w-4 h-4 text-indigo-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Chairside Operatory Efficiency
              </h3>
            </div>
            <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
              Speed Standard
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-lg bg-indigo-50/50 border border-indigo-200 flex items-center justify-between">
              <div>
                <strong className="text-slate-900 block">60-Second Charting Benchmark</strong>
                <span className="text-slate-500 text-[11px]">
                  Tapping condition chips + VoiceRx eliminates 8 minutes of typing per patient.
                </span>
              </div>
              <span className="text-xs font-mono font-bold text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200 shrink-0 ml-2">
                Active
              </span>
            </div>

            <div className="p-3 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
              <div>
                <strong className="text-slate-900 block">Completed Treatments Today:</strong>
                <span className="text-slate-500 text-[11px]">{completedCount} patients treated & billed</span>
              </div>
              <span className="text-xs font-mono font-bold text-slate-700">
                {completedCount} / {appointments.length}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
