import React from 'react';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { followUpWhatsAppMessage, FollowUpStatus, FollowUpRow } from '../../domain/followUp';
import { patientGreetingName } from '../../lib/appointmentReminders';

export interface ChairOccupancySlot {
  chairId: string;
  label: string;
  suiteName: string;
  status: 'BUSY' | 'FREE_SANITIZED';
  occupantName: string | null;
  doctorName: string | null;
}

export interface FloorActivitySidebarProps {
  chairRadar: ChairOccupancySlot[];
  recallList: FollowUpRow[];
  clinicBrandName: string;
  clinicBranchLabel: string;
  isDesk: boolean;
  onCallToChair: (patientId: string) => void;
  followUpStatusClass: (status: FollowUpStatus) => string;
  followUpStatusLabel: (status: FollowUpStatus) => string;
}

function waUrl(phone: string, message: string): string {
  return `https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
}

export const FloorActivitySidebar: React.FC<FloorActivitySidebarProps> = ({
  chairRadar,
  recallList,
  clinicBrandName,
  clinicBranchLabel,
  isDesk,
  onCallToChair,
  followUpStatusClass,
  followUpStatusLabel,
}) => {
  return (
    <aside className="space-y-3 h-fit">
      <div className="bg-white border border-slate-200 rounded-lg p-3.5">
        <h3 className="text-xs font-bold text-slate-800 mb-3">Operatory Floor Activity</h3>
        <div className="space-y-2.5">
          {chairRadar.map((chair) => {
            const busy = chair.status === 'BUSY';
            return (
              <div
                key={chair.chairId}
                className={`rounded-lg border p-3 transition-colors ${
                  busy
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-bold text-slate-900">{chair.label}</span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                      busy
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {busy ? 'Busy' : 'Free / Sanitized'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">{chair.suiteName}</p>
                <p className="text-[11px] font-medium text-slate-700 mt-1 truncate">
                  {busy ? chair.occupantName : 'Ready for next patient'}
                </p>
                {busy && chair.doctorName && (
                  <p className="text-[10px] text-teal-700 mt-0.5 truncate">
                    with {chair.doctorName.replace(/,.*/, '')}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Follow-up / recall queue from patient.nextAppointmentDate */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5">
        <h3 className="text-xs font-bold text-slate-800 mb-1">Follow-ups</h3>
        <p className="text-[10px] text-slate-500 mb-3">
          Overdue first — call or WhatsApp to confirm. Set dates from Treat → Bill.
        </p>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {recallList.length === 0 && (
            <p className="text-[11px] text-slate-400 py-4 text-center">
              No one to call right now
            </p>
          )}
          {recallList.map((row) => {
            const p = row.patient;
            const first = patientGreetingName(p.fullName);
            const nextLabel = row.nextDate || p.nextAppointmentDate || '';
            const msg = followUpWhatsAppMessage({
              patientFirstName: first,
              clinicName: clinicBrandName,
              nextDate: nextLabel,
              doctorName: p.assignedDoctorName,
              branchLabel: clinicBranchLabel,
            });
            return (
              <div
                key={p.id}
                className="rounded-lg border border-slate-200 p-2.5 hover:border-slate-300 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="text-xs font-bold text-slate-900 truncate">
                    {p.fullName}
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${followUpStatusClass(
                      row.status
                    )}`}
                  >
                    {followUpStatusLabel(row.status)}
                  </span>
                </div>
                <div className="text-[10px] font-mono text-teal-700 mt-0.5">
                  {nextLabel}
                  {row.daysUntil != null && row.daysUntil < 0
                    ? ` · ${Math.abs(row.daysUntil)}d late`
                    : row.daysUntil != null && row.daysUntil > 0
                      ? ` · in ${row.daysUntil}d`
                      : ''}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                  {p.assignedDoctorName}
                </div>
                <div className="flex items-center gap-1.5 mt-2">
                  <a
                    href={`tel:${p.phoneNumber}`}
                    className="tactile-btn flex-1 text-center text-[10px] font-semibold py-1.5 rounded border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  >
                    Call
                  </a>
                  <a
                    href={waUrl(p.phoneNumber, msg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tactile-btn flex-1 inline-flex items-center justify-center gap-1 text-center text-[10px] font-semibold py-1.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  >
                    <WhatsAppIcon className="w-3 h-3" />
                    WhatsApp
                  </a>
                  {!isDesk && (
                    <button
                      type="button"
                      onClick={() => onCallToChair(p.id)}
                      className="tactile-btn text-[10px] font-semibold px-2 py-1.5 rounded bg-teal-600 text-white hover:bg-teal-700"
                      title="Open chairside chart"
                    >
                      Treat
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
