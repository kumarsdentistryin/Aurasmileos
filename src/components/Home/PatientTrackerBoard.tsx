import React from 'react';
import { QueueAppointmentCard } from './QueueAppointmentCard';
import type {
  HomeQueueAppointment,
  QueueAppointmentStatus,
} from './AuraSmileHomeDashboard';

const LANES: { status: QueueAppointmentStatus; title: string; hint: string }[] = [
  { status: 'CONFIRMED', title: 'Arriving', hint: 'Expected today' },
  { status: 'WAITING_IN_LOBBY', title: 'Waiting', hint: 'In the lobby' },
  { status: 'IN_CHAIR', title: 'In chair', hint: 'With the doctor' },
  { status: 'COMPLETED', title: 'Checkout', hint: 'Finished today' },
];

export interface PatientTrackerBoardProps {
  appointments: HomeQueueAppointment[];
  statusStyles: Record<QueueAppointmentStatus, { label: string; className: string }>;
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

export const PatientTrackerBoard: React.FC<PatientTrackerBoardProps> = ({
  appointments,
  statusStyles,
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
  return (
    <section aria-labelledby="patient-tracker-heading" className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="patient-tracker-heading" className="text-sm font-bold text-slate-900">
          Patient tracker
        </h2>
        <p className="text-[11px] text-slate-500">Today’s visits, grouped by where they are</p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {LANES.map((lane) => {
          const rows = appointments.filter((appointment) => appointment.status === lane.status);
          return (
            <div
              key={lane.status}
              className="flex min-h-40 flex-col rounded-lg border border-slate-200 bg-slate-50/70"
            >
              <header className="flex items-center justify-between gap-2 rounded-t-lg border-b border-slate-200 bg-white px-3 py-2">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900">{lane.title}</h3>
                  <p className="text-[10px] text-slate-500">{lane.hint}</p>
                </div>
                <span className="text-sm font-bold tabular-nums text-slate-900">{rows.length}</span>
              </header>
              <div className="flex flex-1 flex-col gap-2 p-2">
                {rows.length === 0 ? (
                  <p className="px-1 py-6 text-center text-[11px] text-slate-400">No one here</p>
                ) : (
                  rows.map((appt) => (
                    <QueueAppointmentCard
                      key={appt.id}
                      appt={appt}
                      statusStyle={statusStyles[appt.status]}
                      isDesk={isDesk}
                      clinicBrandName={clinicBrandName}
                      clinicBranchLabel={clinicBranchLabel}
                      googleReviewUrl={googleReviewUrl}
                      onPrimaryAction={onPrimaryAction}
                      onOpenChart={onOpenChart}
                      onCheckOut={onCheckOut}
                      onOpenBillOnly={onOpenBillOnly}
                      onOpenRx={onOpenRx}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
