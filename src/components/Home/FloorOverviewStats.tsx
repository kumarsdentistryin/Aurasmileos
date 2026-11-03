import React from 'react';
import { Clock, IndianRupee, Star, UserCheck, Users } from 'lucide-react';
import { formatPaiseToInr } from '../../domain/financials';
import { HomeQueueAppointment } from './AuraSmileHomeDashboard';

export interface FloorOverviewStatsProps {
  isClinicOwner: boolean;
  googleReviewUrl?: string;
  ownerOutstandingPaise: number;
  scopedQueueLength: number;
  counts: {
    arriving: number;
    waiting: number;
    inChair: number;
    inChairPatient: HomeQueueAppointment | null;
  };
}

export const FloorOverviewStats: React.FC<FloorOverviewStatsProps> = ({
  isClinicOwner: _isClinicOwner,
  googleReviewUrl,
  ownerOutstandingPaise,
  scopedQueueLength,
  counts,
}) => {
  const inChairFirstName = counts.inChairPatient
    ? counts.inChairPatient.patientName.split(/\s+/)[0] || counts.inChairPatient.patientName
    : null;

  return (
    <section aria-labelledby="clinic-pulse-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
        <div className="flex items-center space-x-2.5">
          <h2 id="clinic-pulse-heading" className="text-sm font-bold text-slate-900 tracking-tight">
            Today
          </h2>
          <span className="text-xs text-slate-500">
            {scopedQueueLength} on the book
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          {googleReviewUrl && (
            <a
              href={googleReviewUrl}
              target="_blank"
              rel="noreferrer"
              className="tactile-btn inline-flex items-center gap-1 text-amber-800 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-md border border-amber-200 font-semibold text-xs transition-colors"
            >
              <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
              Reviews
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="surface-card p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Arriving</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-700 border border-sky-200">
              <Users className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tracking-tight">
            {counts.arriving}
          </div>
          <div className="text-[11px] text-sky-800 font-medium">Confirmed, not yet in the lobby</div>
        </div>

        <div className="surface-card p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Waiting</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
              <Clock className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tracking-tight">
            {counts.waiting}
          </div>
          <div className="text-[11px] text-amber-800 font-medium">In the lobby</div>
        </div>

        <div className="surface-card p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">In chair</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-teal-700 border border-teal-200">
              <UserCheck className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight truncate">
            {inChairFirstName ?? '—'}
          </div>
          <div className="text-[11px] text-slate-500 font-medium">
            {inChairFirstName
              ? `${counts.inChair} seated`
              : 'No patient in a chair'}
          </div>
        </div>

        <div className="surface-card p-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Outstanding</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
              <IndianRupee className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tracking-tight">
            {formatPaiseToInr(ownerOutstandingPaise, false)}
          </div>
          <div className="text-[11px] text-amber-800 font-medium">Unpaid on the floor</div>
        </div>
      </div>
    </section>
  );
};
