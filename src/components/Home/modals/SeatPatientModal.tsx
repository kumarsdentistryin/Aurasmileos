import React from 'react';
import { X } from 'lucide-react';
import { ClinicDoctorOption } from '../../Auth/DoctorAuthModal';
import { ClinicStaffOption } from '../../../lib/clinicAuth';
import { HomeQueueAppointment } from '../AuraSmileHomeDashboard';

export interface SeatPatientDraft {
  doctorName: string;
  memberId: string | null;
  chairLabel: string;
}

export interface SeatPatientModalProps {
  seatAppt: HomeQueueAppointment | null;
  seatDraft: SeatPatientDraft;
  setSeatDraft: React.Dispatch<React.SetStateAction<SeatPatientDraft>>;
  treatingDoctors: Array<ClinicStaffOption | ClinicDoctorOption>;
  branchChairs: Array<{ id: string; label: string; suiteName: string }>;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const SeatPatientModal: React.FC<SeatPatientModalProps> = ({
  seatAppt,
  seatDraft,
  setSeatDraft,
  treatingDoctors,
  branchChairs,
  onClose,
  onSubmit,
}) => {
  if (!seatAppt) return null;

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/40"
        aria-label="Close seat modal"
        onClick={onClose}
      />
      <form
        onSubmit={onSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="seat-title"
        className="relative w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 id="seat-title" className="text-sm font-bold text-slate-900">
            Seat patient
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[11px] text-slate-500">
          {seatAppt.patientName} · reception seats them; the treating doctor opens Treat on their own login.
          One chair can serve many doctors across the day.
        </p>
        <select
          aria-label="Treating doctor"
          value={seatDraft.doctorName}
          onChange={(e) => {
            const doc = treatingDoctors.find((d) => d.displayName === e.target.value);
            setSeatDraft({
              ...seatDraft,
              doctorName: e.target.value,
              memberId: doc?.memberId ?? null,
            });
          }}
          className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
        >
          {treatingDoctors.map((d) => (
            <option key={d.id} value={d.displayName}>
              {d.displayName} · {d.specialty}
            </option>
          ))}
        </select>
        <select
          aria-label="Chair"
          value={seatDraft.chairLabel}
          onChange={(e) => setSeatDraft({ ...seatDraft, chairLabel: e.target.value })}
          className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
        >
          {branchChairs.map((c) => (
            <option key={c.id} value={c.label}>
              {c.label} · {c.suiteName}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="tactile-btn w-full text-xs font-semibold py-2.5 rounded-md bg-teal-600 text-white hover:bg-teal-700"
        >
          Confirm seat (no charting)
        </button>
      </form>
    </div>
  );
};
