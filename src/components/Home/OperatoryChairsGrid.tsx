import React from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { formatPaiseToInr } from '../../domain/financials';
import { HomeQueueAppointment } from './AuraSmileHomeDashboard';

export interface OperatoryChairBay {
  id: string;
  label: string;
  roomName?: string;
}

export interface OperatoryChairsGridProps {
  chairs: OperatoryChairBay[];
  appointments: HomeQueueAppointment[];
  onOpenChart: (appt: HomeQueueAppointment) => void;
  onSeatNextWaiting: (chairLabel: string) => void;
  onCheckOut: (appt: HomeQueueAppointment) => void;
  isDesk: boolean;
}

export const OperatoryChairsGrid: React.FC<OperatoryChairsGridProps> = ({
  chairs,
  appointments,
  onOpenChart,
  onSeatNextWaiting,
  onCheckOut,
  isDesk,
}) => {
  // Map appointments currently in chair by chairLabel
  const inChairMap = new Map<string, HomeQueueAppointment>();
  appointments
    .filter((a) => a.status === 'IN_CHAIR')
    .forEach((a) => {
      if (a.chairLabel) inChairMap.set(a.chairLabel, a);
    });

  const waitingAppointments = appointments.filter((a) => a.status === 'WAITING_IN_LOBBY');
  const occupiedCount = inChairMap.size;
  const totalChairs = chairs.length || 1;
  const occupancyPercent = Math.round((occupiedCount / totalChairs) * 100);

  return (
    <section aria-labelledby="operatory-floor-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
        <div className="flex items-center space-x-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 border border-teal-200/80 text-teal-700">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <h2 id="operatory-floor-heading" className="text-sm font-bold text-slate-900 tracking-tight">
              Chairs
            </h2>
            <p className="text-[11px] text-slate-500">
              Who is seated, and what is still booked on each chair
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-semibold text-slate-700">
              {occupiedCount} of {totalChairs} Chairs Active
            </span>
            <span className="font-mono text-[11px] text-teal-700 font-bold bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200">
              {occupancyPercent}% Occupancy
            </span>
          </div>
        </div>
      </div>

      {/* Chair Bays Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {chairs.map((chair) => {
          const activeAppt = inChairMap.get(chair.label);
          const isOccupied = Boolean(activeAppt);
          const bookedPaise = appointments
            .filter(
              (appointment) =>
                appointment.chairLabel === chair.label && appointment.status !== 'COMPLETED'
            )
            .reduce((sum, appointment) => sum + appointment.expectedFeePaise, 0);

          return (
            <div
              key={chair.id}
              className={`rounded-xl border transition-all duration-200 p-4 flex flex-col justify-between ${
                isOccupied
                  ? 'bg-gradient-to-b from-white to-teal-50/20 border-teal-200/90 shadow-xs'
                  : 'bg-white border-slate-200/80 hover:border-slate-300'
              }`}
            >
              {/* Card Header: Chair Label & Status Tag */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <span className="min-w-0">
                    <span className="block font-bold text-xs text-slate-900 tracking-tight">
                      {chair.label}
                    </span>
                    <span className="block text-[10px] font-medium text-slate-500">
                      Booked {formatPaiseToInr(bookedPaise, false)}
                    </span>
                  </span>
                  {chair.roomName && (
                    <span className="text-[10px] text-slate-400 font-medium">
                      ({chair.roomName})
                    </span>
                  )}
                </div>

                {isOccupied ? (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    In Treatment
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                    <CheckCircle2 className="h-3 w-3 text-slate-400" />
                    Vacant & Sanitized
                  </span>
                )}
              </div>

              {/* Card Body */}
              <div className="py-3.5 space-y-2">
                {isOccupied && activeAppt ? (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 tracking-tight">
                          {activeAppt.patientName}
                        </h4>
                        <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                          {activeAppt.age > 0 ? `${activeAppt.age}y / ` : ''}
                          {activeAppt.gender} · {activeAppt.phone}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {activeAppt.scheduledTime}
                      </span>
                    </div>

                    <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2 text-xs space-y-1">
                      <div className="flex items-center gap-1 text-[11px] text-slate-500">
                        <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
                        <span>Doctor: </span>
                        <strong className="text-slate-800 font-semibold truncate">
                          {activeAppt.assignedDoctor || 'Assigned Clinician'}
                        </strong>
                      </div>
                      <p className="text-[11px] text-slate-700 font-medium truncate">
                        Complaint: {activeAppt.chiefComplaint || 'Clinical Examination'}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="py-4 text-center space-y-1">
                    <p className="text-xs font-semibold text-slate-600">Chair is ready for seating</p>
                    <p className="text-[11px] text-slate-400">
                      {waitingAppointments.length > 0
                        ? `${waitingAppointments.length} patient${
                            waitingAppointments.length === 1 ? '' : 's'
                          } waiting in lobby`
                        : 'No patients currently waiting in lobby'}
                    </p>
                  </div>
                )}
              </div>

              {/* Card Footer: Action Button */}
              <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                {isOccupied && activeAppt ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenChart(activeAppt)}
                      className="tactile-btn flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-brand)] px-3 py-2 text-xs font-bold text-white hover:bg-[var(--color-brand-hover)] shadow-2xs"
                    >
                      {isDesk ? 'Open Details' : 'Treat Patient'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onCheckOut(activeAppt)}
                      title="Checkout & Settle Billing"
                      className="tactile-btn inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Checkout
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={waitingAppointments.length === 0}
                    onClick={() => onSeatNextWaiting(chair.label)}
                    className="tactile-btn w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Seat Next Waiting Patient
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
