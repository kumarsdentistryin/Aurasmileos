import React from 'react';
import { X } from 'lucide-react';
import { ClinicDoctorOption } from '../../Auth/DoctorAuthModal';
import { ClinicStaffOption } from '../../../lib/clinicAuth';
import { nextAvailableDayLabel, type ConsultantScheduleMap } from '../../../lib/consultantSchedule';
import { toDateOnly } from '../../../domain/followUp';

export interface BookAppointmentDraft {
  fullName: string;
  phone: string;
  age: number;
  gender: '' | 'M' | 'F' | 'OTHER';
  scheduledTime: string;
  scheduledDate: string;
  chiefComplaint: string;
  assignedDoctor: string;
  assignedMemberId: string | null;
  chairLabel: string;
}

export interface BookAppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookDraft: BookAppointmentDraft;
  setBookDraft: React.Dispatch<React.SetStateAction<BookAppointmentDraft>>;
  isDesk: boolean;
  treatingDoctors: Array<ClinicStaffOption | ClinicDoctorOption>;
  scheduleMap: ConsultantScheduleMap;
  branchChairs: Array<{ id: string; label: string; suiteName: string }>;
  onSubmit: (e: React.FormEvent) => void;
}

export const BookAppointmentModal: React.FC<BookAppointmentModalProps> = ({
  isOpen,
  onClose,
  bookDraft,
  setBookDraft,
  isDesk,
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
        aria-label="Close book modal"
        onClick={onClose}
      />
      <form
        onSubmit={onSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-title"
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl p-5 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h3 id="book-title" className="text-sm font-bold text-slate-900">
            Book appointment
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <input
          required
          value={bookDraft.fullName}
          onChange={(e) => setBookDraft({ ...bookDraft, fullName: e.target.value })}
          placeholder="Patient name"
          className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
        <input
          required
          value={bookDraft.phone}
          onChange={(e) => setBookDraft({ ...bookDraft, phone: e.target.value })}
          placeholder="Mobile"
          className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            required
            type="number"
            min={1}
            max={120}
            aria-label="Age"
            value={bookDraft.age || ''}
            onChange={(e) => setBookDraft({ ...bookDraft, age: Number(e.target.value) || 0 })}
            placeholder="Age"
            className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
          <select
            required
            aria-label="Sex"
            value={bookDraft.gender}
            onChange={(e) =>
              setBookDraft({
                ...bookDraft,
                gender: e.target.value as BookAppointmentDraft['gender'],
              })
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
        <div className="grid grid-cols-2 gap-2">
          <input
            required
            type="date"
            aria-label="Date"
            min={toDateOnly()}
            value={bookDraft.scheduledDate}
            onChange={(e) => setBookDraft({ ...bookDraft, scheduledDate: e.target.value })}
            className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
          <input
            aria-label="Time"
            value={bookDraft.scheduledTime}
            onChange={(e) => setBookDraft({ ...bookDraft, scheduledTime: e.target.value })}
            placeholder="Time e.g. 04:00 PM"
            className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>
        <input
          value={bookDraft.chiefComplaint}
          onChange={(e) => setBookDraft({ ...bookDraft, chiefComplaint: e.target.value })}
          placeholder="Reason / procedure"
          className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
        {isDesk && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              aria-label="Book with doctor"
              value={bookDraft.assignedDoctor}
              onChange={(e) => {
                const doc = treatingDoctors.find((d) => d.displayName === e.target.value);
                setBookDraft({
                  ...bookDraft,
                  assignedDoctor: e.target.value,
                  assignedMemberId: doc?.memberId ?? null,
                });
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
              value={bookDraft.chairLabel}
              onChange={(e) => setBookDraft({ ...bookDraft, chairLabel: e.target.value })}
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
            >
              <option value="TBD">Chair TBD</option>
              {branchChairs.map((c) => (
                <option key={c.id} value={c.label}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        )}
        <button
          type="submit"
          disabled={!bookDraft.gender || bookDraft.age < 1 || !bookDraft.scheduledDate}
          className="tactile-btn w-full text-xs font-semibold py-2.5 rounded-md bg-[var(--color-brand)] text-white hover:bg-[var(--color-brand-hover)] disabled:opacity-40"
        >
          Confirm Booking
        </button>
      </form>
    </div>
  );
};
