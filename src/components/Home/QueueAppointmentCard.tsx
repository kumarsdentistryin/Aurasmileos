import React from 'react';
import {
  CheckCircle2,
  Pill,
  PlayCircle,
  Receipt,
  Star,
  Stethoscope,
} from 'lucide-react';
import { formatPaiseToInr } from '../../domain/financials';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import { buildAppointmentReminderMessage, patientGreetingName } from '../../lib/appointmentReminders';
import { HomeQueueAppointment } from './AuraSmileHomeDashboard';

export interface QueueAppointmentCardProps {
  appt: HomeQueueAppointment;
  statusStyle: { label: string; className: string };
  isDesk: boolean;
  clinicBrandName: string;
  clinicBranchLabel: string;
  googleReviewUrl?: string;
  onPrimaryAction: (appt: HomeQueueAppointment) => void;
  onOpenChart: (appt: HomeQueueAppointment) => void;
  onCheckOut: (appt: HomeQueueAppointment) => void;
  onOpenBillOnly?: (appt: HomeQueueAppointment) => void;
  onOpenRx?: (appt: HomeQueueAppointment) => void;
}

function buildGmbReviewWhatsApp(
  patientName: string,
  doctorName: string,
  clinicBrandName: string,
  googleReviewUrl?: string
): string {
  const first = patientGreetingName(patientName);
  const link = googleReviewUrl || 'https://maps.google.com';
  return `Namaste ${first} ji,\n\nThank you for visiting ${clinicBrandName} today! If Dr. ${doctorName} and our team took gentle care of your smile, could you please take 10 seconds to share your review on Google? It means the world to our doctors:\n\n⭐ ${link}\n\n— Care Team, ${clinicBrandName}`;
}

function buildStatusWhatsApp(
  appt: HomeQueueAppointment,
  clinicBrandName: string,
  clinicBranchLabel: string
): string {
  const first = patientGreetingName(appt.patientName);
  if (appt.status === 'WAITING_IN_LOBBY') {
    return `Namaste ${first} ji,\n\nYou are checked in at ${clinicBrandName}. We will attend to you shortly.\n\n— Front Desk`;
  }
  if (appt.status === 'IN_CHAIR') {
    return `Namaste ${first} ji,\n\nYou are currently with ${appt.assignedDoctor} at ${clinicBrandName}. Please let our team know if you need anything.\n\n— Care Team`;
  }
  if (appt.status === 'COMPLETED') {
    return `Namaste ${first} ji,\n\nThank you for visiting ${clinicBrandName} today (${appt.chiefComplaint}). Post-care instructions and digital receipts are on WhatsApp — reply if you need anything.\n\n— Care Team`;
  }
  return buildAppointmentReminderMessage({
    patientFirstName: first,
    clinicName: clinicBrandName,
    branchLabel: clinicBranchLabel,
    scheduledTime: appt.scheduledTime,
    chiefComplaint: appt.chiefComplaint,
    doctorName: appt.assignedDoctor,
  });
}

function waUrl(phone: string, message: string): string {
  return `https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
}

export const QueueAppointmentCard: React.FC<QueueAppointmentCardProps> = ({
  appt,
  statusStyle,
  isDesk,
  clinicBrandName,
  clinicBranchLabel,
  googleReviewUrl,
  onPrimaryAction,
  onOpenChart,
  onCheckOut,
  onOpenBillOnly,
  onOpenRx,
}) => {
  const genderLabel = appt.gender === 'M' ? 'M' : appt.gender === 'F' ? 'F' : 'O';

  return (
    <article className="bg-white border border-[var(--color-border)] rounded-lg p-4 hover:border-slate-300 transition-colors">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs font-mono font-semibold text-slate-500">
              {appt.scheduledTime}
            </span>
            <h3 className="text-sm font-bold text-slate-900">
              {appt.patientName}{' '}
              <span className="font-medium text-slate-500">
                ({appt.age}y/{genderLabel})
              </span>
            </h3>
            <span
              className={`text-[10px] font-semibold border px-1.5 py-0.5 rounded ${statusStyle.className}`}
            >
              {statusStyle.label}
            </span>
          </div>
          <p className="text-xs text-slate-700 mb-1.5">{appt.chiefComplaint}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
              <Stethoscope className="w-3 h-3 text-teal-600" />
              {appt.assignedDoctor}
            </span>
            <span className="font-mono text-emerald-700 font-semibold">
              Est. {formatPaiseToInr(appt.expectedFeePaise, false)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {(appt.status === 'WAITING_IN_LOBBY' || appt.status === 'CONFIRMED') && (
            <button
              type="button"
              onClick={() => onPrimaryAction(appt)}
              className="tactile-btn inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2.5 rounded-lg bg-[var(--color-brand)] text-white hover:bg-[var(--color-brand-hover)] transition-all shadow-xs"
            >
              <PlayCircle className="w-4 h-4" />
              {isDesk ? 'Seat Patient' : 'Start Treatment'}
            </button>
          )}

          {appt.status === 'IN_CHAIR' && (
            <div className="flex items-center gap-1.5">
              {!isDesk && (
              <button
                type="button"
                onClick={() => onOpenChart(appt)}
                className="tactile-btn inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 hover:bg-teal-100 transition-colors"
                title="Open dental odontogram chart"
              >
                <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                Teeth Chart
              </button>
              )}
              <button
                type="button"
                onClick={() => onCheckOut(appt)}
                className="tactile-btn inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-xs"
                title="Complete treatment and issue bill"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Check Out & Bill
              </button>
              {onOpenRx && !isDesk && (
                <button
                  type="button"
                  onClick={() => onOpenRx(appt)}
                  className="tactile-btn inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-md border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100"
                  title="Write prescription (Rx)"
                >
                  <Pill className="w-3.5 h-3.5 text-teal-600" />
                  Rx
                </button>
              )}
            </div>
          )}

          {appt.status === 'COMPLETED' && (
            <div className="flex items-center gap-1.5">
              {onOpenBillOnly && (
                <button
                  type="button"
                  onClick={() => onOpenBillOnly(appt)}
                  className="tactile-btn inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  title="View receipt"
                >
                  <Receipt className="w-3.5 h-3.5 text-slate-500" />
                  Receipt
                </button>
              )}
              {onOpenRx && !isDesk && (
                <button
                  type="button"
                  onClick={() => onOpenRx(appt)}
                  className="tactile-btn inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-md border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100"
                  title="View prescription (Rx)"
                >
                  <Pill className="w-3.5 h-3.5 text-teal-600" />
                  Rx
                </button>
              )}
              <a
                href={waUrl(
                  appt.phone,
                  buildGmbReviewWhatsApp(
                    appt.patientName,
                    appt.assignedDoctor,
                    clinicBrandName,
                    googleReviewUrl
                  )
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="tactile-btn inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-md border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 transition-colors"
                title="Send 5-Star Google Review request on WhatsApp"
              >
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                Review
              </a>
            </div>
          )}

          <a
            href={waUrl(
              appt.phone,
              buildStatusWhatsApp(appt, clinicBrandName, clinicBranchLabel)
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="tactile-btn inline-flex items-center justify-center w-8 h-8 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
            title="Send WhatsApp update"
          >
            <WhatsAppIcon className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </article>
  );
};
