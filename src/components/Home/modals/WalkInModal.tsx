import React from 'react';
import { X } from 'lucide-react';
import { ClinicDoctorOption } from '../../Auth/DoctorAuthModal';
import { ClinicStaffOption } from '../../../lib/clinicAuth';
import { nextAvailableDayLabel, type ConsultantScheduleMap } from '../../../lib/consultantSchedule';

export interface WalkInPatientDraft {
  fullName: string;
  phone: string;
  age: number;
  gender: '' | 'M' | 'F' | 'OTHER';
  chiefComplaint: string;
}

export interface WalkInModalProps {
  isOpen: boolean;
  onClose: () => void;
  walkIn: WalkInPatientDraft;
  setWalkIn: React.Dispatch<React.SetStateAction<WalkInPatientDraft>>;
  isDesk: boolean;
  walkInDoctor: string;
  setWalkInDoctor: (docName: string) => void;
  setWalkInMemberId: (memberId: string | null) => void;
  walkInChair: string;
  setWalkInChair: (chair: string) => void;
  treatingDoctors: Array<ClinicStaffOption | ClinicDoctorOption>;
  scheduleMap: ConsultantScheduleMap;
  branchChairs: Array<{ id: string; label: string; suiteName: string }>;
  onSubmit: (e: React.FormEvent) => void;
}

export const WalkInModal: React.FC<WalkInModalProps> = ({
  isOpen,
  onClose,
  walkIn,
  setWalkIn,
  isDesk,
  walkInDoctor,
  setWalkInDoctor,
  setWalkInMemberId,
  walkInChair,
  setWalkInChair,
  treatingDoctors,
  scheduleMap,
  branchChairs,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/40"
        aria-label="Close walk-in modal"
        onClick={onClose}
      />
      <form
        onSubmit={onSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="walkin-title"
        className="relative w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 id="walkin-title" className="text-sm font-bold text-slate-900">
            New walk-in patient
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
          15-second intake — Name, Mobile, Age/Gender, Chief Complaint
        </p>
        <input
          required
          value={walkIn.fullName}
          onChange={(e) => setWalkIn({ ...walkIn, fullName: e.target.value })}
          placeholder="Full name"
          className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
        <input
          required
          value={walkIn.phone}
          onChange={(e) => setWalkIn({ ...walkIn, phone: e.target.value })}
          placeholder="Mobile (+91…)"
          className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={1}
            max={120}
            value={walkIn.age}
            onChange={(e) => setWalkIn({ ...walkIn, age: Number(e.target.value) || 0 })}
            placeholder="Age"
            className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
          <select
            required
            aria-label="Sex"
            value={walkIn.gender}
            onChange={(e) =>
              setWalkIn({ ...walkIn, gender: e.target.value as WalkInPatientDraft['gender'] })
            }
            className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            <option value="" disabled>
              Sex
            </option>
            <option value="M">Male</option>
            <option value="F">Female</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
        <input
          value={walkIn.chiefComplaint}
          onChange={(e) => setWalkIn({ ...walkIn, chiefComplaint: e.target.value })}
          placeholder="Chief complaint"
          className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
        {isDesk && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              aria-label="Assign treating doctor"
              value={walkInDoctor}
              onChange={(e) => {
                const doc = treatingDoctors.find((d) => d.displayName === e.target.value);
                setWalkInDoctor(e.target.value);
                setWalkInMemberId(doc?.memberId ?? null);
              }}
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
            >
              {treatingDoctors.map((d) => {
                const key = d.memberId || d.displayName;
                const avail = nextAvailableDayLabel(scheduleMap[key]);
                return (
                  <option key={d.id} value={d.displayName}>
                    {d.displayName.replace(/,.*/, '')} · {d.specialty} ({avail})
                  </option>
                );
              })}
            </select>
            <select
              aria-label="Preferred chair"
              value={walkInChair}
              onChange={(e) => setWalkInChair(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
            >
              {branchChairs.map((c) => (
                <option key={c.id} value={c.label}>
                  {c.label} · {c.suiteName}
                </option>
              ))}
            </select>
          </div>
        )}
        <button
          type="submit"
          disabled={!walkIn.gender}
          className="tactile-btn w-full text-xs font-semibold py-2.5 rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40"
        >
          Add to Lobby Queue
        </button>
      </form>
    </div>
  );
};
