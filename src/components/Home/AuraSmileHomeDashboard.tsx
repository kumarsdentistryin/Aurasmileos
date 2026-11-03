import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  Plus,
} from 'lucide-react';
import { WhatsAppIcon } from '../icons/WhatsAppIcon';
import {
  ClinicDoctorOption,
  ClinicRole,
  OPERATORY_CHAIRS,
} from '../Auth/DoctorAuthModal';
import { buildAppointmentReminderMessage, patientGreetingName } from '../../lib/appointmentReminders';
import { filterPatientsForViewer, filterQueueForViewer } from '../../lib/doctorScope';
import { emitAppointmentReminder } from '../../lib/integrations/emit';
import { DayChairCalendar } from '../Schedule/DayChairCalendar';
import { MonthBook } from '../Schedule/MonthBook';
import { ClinicStaffOption, listDemoStaff, treatingStaff } from '../../lib/clinicAuth';
import {
  buildFollowUpQueue,
  followUpWhatsAppMessage,
  omitPatientsOnBook,
  nextVisitLabel,
  toDateOnly,
  type FollowUpStatus,
} from '../../domain/followUp';
import { visitDate } from '../../domain/monthBook';
import {
  loadConsultantSchedule,
} from '../../lib/consultantSchedule';
import { sumOpenDuesPaise } from '../../lib/duesRepository';

import { WalkInModal, type WalkInPatientDraft } from './modals/WalkInModal';
import { BookAppointmentModal, type BookAppointmentDraft } from './modals/BookAppointmentModal';
import { SeatPatientModal, type SeatPatientDraft } from './modals/SeatPatientModal';
import { PhoneReuseModal, type PhoneReusePromptData } from './modals/PhoneReuseModal';
import { FloorActivitySidebar, type ChairOccupancySlot } from './FloorActivitySidebar';
import { FloorOverviewStats } from './FloorOverviewStats';
import { OperatoryChairsGrid } from './OperatoryChairsGrid';
import { PatientTrackerBoard } from './PatientTrackerBoard';

import { Patient } from '../../domain/types';

export type { WalkInPatientDraft, ChairOccupancySlot };

type HomeViewMode = 'QUEUE' | 'CALENDAR';

export type QueueAppointmentStatus =
  | 'IN_CHAIR'
  | 'WAITING_IN_LOBBY'
  | 'CONFIRMED'
  | 'COMPLETED';

export type QueueFilterTab =
  | 'NOW'
  | 'ALL'
  | 'CONFIRMED'
  | 'WAITING_IN_LOBBY'
  | 'IN_CHAIR'
  | 'COMPLETED';

export interface HomeQueueAppointment {
  id: string;
  /** Links to `Patient.id` when known; null for walk-ins until created */
  patientId: string | null;
  patientName: string;
  age: number;
  gender: 'M' | 'F' | 'OTHER';
  phone: string;
  scheduledTime: string;
  /** YYYY-MM-DD. Missing means today, so the existing day book stays on the floor. */
  scheduledDate?: string;
  chiefComplaint: string;
  status: QueueAppointmentStatus;
  assignedDoctor: string;
  assignedMemberId?: string | null;
  chairLabel: string;
  expectedFeePaise: number;
}

const STATUS_STYLES: Record<
  QueueAppointmentStatus,
  { label: string; className: string }
> = {
  IN_CHAIR: {
    label: 'In Treatment',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  WAITING_IN_LOBBY: {
    label: 'Waiting in Lobby',
    className: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  CONFIRMED: {
    label: 'Scheduled',
    className: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  COMPLETED: {
    label: 'Completed & Billed',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

interface AuraSmileHomeDashboardProps {
  clinicBranchLabel: string;
  clinicBrandName?: string;
  /** Live clinic id for integration emits (optional) */
  clinicDbId?: string | null;
  activeDoctorName: string;
  activeMemberId?: string | null;
  viewerRole: ClinicRole;
  /** Owner treating clinicians — show floor overview (revenue / dues / consultants) */
  isClinicOwner?: boolean;
  /** Live or demo treating doctors for assign dropdowns */
  rosterDoctors?: ClinicStaffOption[] | ClinicDoctorOption[];
  /** Branch chair ids — one chair can host many doctors across the day */
  availableChairs?: string[];
  /** Patient records with nextAppointmentDate — for call-list / follow-ups */
  upcomingPatients?: Array<{
    id: string;
    fullName: string;
    phoneNumber: string;
    nextAppointmentDate?: string;
    assignedDoctorName: string;
    assignedMemberId?: string | null;
    age: number;
    gender: 'M' | 'F' | 'OTHER';
  }>;
  /** Full patient domain records for AI intelligence & clinical risk safeguards */
  allPatients?: Patient[];
  /** When provided, Home uses this queue instead of demo seed */
  appointments?: HomeQueueAppointment[];
  onAppointmentsChange?: (next: HomeQueueAppointment[]) => void;
  /** Saves the booked day onto the chart so Patients shows that date, not a placeholder. */
  onScheduleFollowUp?: (patientId: string, nextDate: string) => void;
  onEnsurePatient: (draft: {
    idHint: string | null;
    fullName: string;
    age: number;
    gender: 'M' | 'F' | 'OTHER';
    phone: string;
    chiefComplaint: string;
    assignedDoctor: string;
    assignedMemberId?: string | null;
    chairLabel: string;
    confirmReuse?: boolean;
  }) => string;
  /** Dentist-only: opens clinical Treat workspace */
  onCallToChair: (patientId: string) => void;
  /** Sovereign navigation to billing with patient pre-selected */
  onOpenBilling?: (patientId: string) => void;
  /** Sovereign navigation to prescriptions */
  onOpenPrescription?: (patientId: string) => void;
  /** Soft-lock — hide/disable walk-in create when pilot expired */
  walkInDisabled?: boolean;
  /** Google My Business review URL for 1-tap review requests */
  googleReviewUrl?: string;
}

function recordedSex(value: string | undefined): value is 'M' | 'F' | 'OTHER' {
  return value === 'M' || value === 'F' || value === 'OTHER';
}

function waUrl(phone: string, message: string): string {
  return `https://wa.me/${phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
}

function digitsOnly(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

export const AuraSmileHomeDashboard: React.FC<AuraSmileHomeDashboardProps> = ({
  clinicBranchLabel,
  clinicBrandName = 'Clinic',
  clinicDbId = null,
  activeDoctorName,
  activeMemberId = null,
  viewerRole,
  isClinicOwner = false,
  rosterDoctors,
  availableChairs,
  upcomingPatients = [],
  appointments,
  onAppointmentsChange,
  onScheduleFollowUp,
  onEnsurePatient,
  onCallToChair,
  onOpenBilling,
  onOpenPrescription,
  walkInDisabled = false,
  googleReviewUrl,
}) => {
  const [localQueue, setLocalQueue] = useState<HomeQueueAppointment[]>([]);
  const queue: HomeQueueAppointment[] = appointments ?? localQueue;
  const setQueue = (
    updater: HomeQueueAppointment[] | ((prev: HomeQueueAppointment[]) => HomeQueueAppointment[])
  ) => {
    const next = typeof updater === 'function' ? updater(queue) : updater;
    if (onAppointmentsChange) {
      onAppointmentsChange(next);
    } else {
      setLocalQueue(next);
    }
  };
  const [homeView, setHomeView] = useState<HomeViewMode>('QUEUE');
  const [monthOpen, setMonthOpen] = useState(false);
  const monthWrapRef = useRef<HTMLDivElement>(null);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [seatApptId, setSeatApptId] = useState<string | null>(null);
  const [dispatchFlash, setDispatchFlash] = useState<string | null>(null);
  const [remindedArrivalIds, setRemindedArrivalIds] = useState<string[]>([]);
  const [phoneReusePrompt, setPhoneReusePrompt] = useState<PhoneReusePromptData | null>(null);

  useEffect(() => {
    if (!monthOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMonthOpen(false);
    };
    const onPointer = (event: MouseEvent) => {
      if (monthWrapRef.current?.contains(event.target as Node)) return;
      setMonthOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [monthOpen]);

  const treatingDoctors = useMemo(() => {
    const source = rosterDoctors?.length
      ? rosterDoctors
      : treatingStaff(listDemoStaff());
    return source.filter((d) => d.role === 'DOCTOR');
  }, [rosterDoctors]);

  const isDesk = viewerRole === 'FRONT_DESK';
  const defaultDoctor = treatingDoctors[0];
  const defaultDoctorName = isDesk
    ? defaultDoctor?.displayName ?? activeDoctorName
    : activeDoctorName;
  const defaultMemberId = isDesk
    ? defaultDoctor?.memberId ?? null
    : activeMemberId;

  const branchChairs = useMemo(() => {
    const ids = availableChairs?.length
      ? availableChairs
      : OPERATORY_CHAIRS.map((c) => c.id);
    return OPERATORY_CHAIRS.filter((c) => ids.includes(c.id));
  }, [availableChairs]);

  const todayIso = toDateOnly();
  const scopedBook = useMemo(
    () =>
      filterQueueForViewer(
        queue,
        activeDoctorName,
        viewerRole,
        activeMemberId,
        isClinicOwner ? 'OWNER' : undefined
      ),
    [queue, activeDoctorName, viewerRole, activeMemberId, isClinicOwner]
  );
  const scopedQueue = useMemo(
    () => scopedBook.filter((appointment) => visitDate(appointment.scheduledDate, todayIso) === todayIso),
    [scopedBook, todayIso]
  );

  const [walkIn, setWalkIn] = useState<WalkInPatientDraft>({
    fullName: '',
    phone: '',
    age: 30,
    gender: '',
    chiefComplaint: '',
  });
  const [walkInDoctor, setWalkInDoctor] = useState(defaultDoctorName);
  const [walkInMemberId, setWalkInMemberId] = useState<string | null>(defaultMemberId);
  const [walkInChair, setWalkInChair] = useState(
    () => OPERATORY_CHAIRS[2]?.label ?? 'Chair 3'
  );

  const [bookDraft, setBookDraft] = useState<BookAppointmentDraft>({
    fullName: '',
    phone: '',
    age: 0,
    gender: '',
    scheduledDate: toDateOnly(),
    scheduledTime: '04:00 PM',
    chiefComplaint: '',
    assignedDoctor: defaultDoctorName,
    assignedMemberId: defaultMemberId,
    chairLabel: 'TBD',
  });

  const [seatDraft, setSeatDraft] = useState<SeatPatientDraft>({
    doctorName: defaultDoctorName,
    memberId: defaultMemberId,
    chairLabel: branchChairs[0]?.label ?? 'Chair 1',
  });

  const seatAppt = seatApptId
    ? scopedQueue.find((q) => q.id === seatApptId) ?? null
    : null;
  const counts = useMemo(() => {
    const arriving = scopedQueue.filter((q) => q.status === 'CONFIRMED').length;
    const waiting = scopedQueue.filter((q) => q.status === 'WAITING_IN_LOBBY').length;
    const inChair = scopedQueue.filter((q) => q.status === 'IN_CHAIR').length;
    const completed = scopedQueue.filter((q) => q.status === 'COMPLETED').length;
    const collectionsPaise = scopedQueue
      .filter((q) => q.status !== 'COMPLETED')
      .reduce((sum, q) => sum + q.expectedFeePaise, 0);
    return {
      scheduled: scopedQueue.length,
      arriving,
      waiting,
      inChair,
      completed,
      collectionsPaise,
      inChairPatient: scopedQueue.find((q) => q.status === 'IN_CHAIR') ?? null,
    };
  }, [scopedQueue]);

  const chairRadar: ChairOccupancySlot[] = useMemo(() => {
    const inChairRows = scopedQueue.filter((q) => q.status === 'IN_CHAIR');
    return branchChairs.map((chair) => {
      const occupant = inChairRows.find((q) => q.chairLabel === chair.label);
      return {
        chairId: chair.id,
        label: chair.label,
        suiteName: chair.suiteName,
        status: occupant ? 'BUSY' : 'FREE_SANITIZED',
        occupantName: occupant?.patientName ?? null,
        doctorName: occupant?.assignedDoctor ?? null,
      };
    });
  }, [scopedQueue, branchChairs]);

  const firstFreeChairLabel = useMemo(() => {
    const busy = new Set(
      scopedQueue.filter((q) => q.status === 'IN_CHAIR').map((q) => q.chairLabel)
    );
    return (
      branchChairs.find((c) => !busy.has(c.label))?.label ??
      branchChairs[0]?.label ??
      'Chair 1'
    );
  }, [scopedQueue, branchChairs]);

  const handleDayStartReminders = () => {
    const arriving = scopedQueue.filter((q) => q.status === 'CONFIRMED');
    const pending = arriving.filter((q) => !remindedArrivalIds.includes(q.id));
    const next = pending[0];
    if (!next) {
      setDispatchFlash(
        arriving.length === 0
          ? 'No one left to remind — they are already here or finished'
          : 'WhatsApp already opened for everyone still due to arrive'
      );
      window.setTimeout(() => setDispatchFlash(null), 3200);
      return;
    }

    const firstName = patientGreetingName(next.patientName);
    const msg = buildAppointmentReminderMessage({
      patientFirstName: firstName,
      clinicName: clinicBrandName,
      branchLabel: clinicBranchLabel,
      scheduledTime: next.scheduledTime,
      chiefComplaint: next.chiefComplaint,
      doctorName: next.assignedDoctor,
    });
    window.open(waUrl(next.phone, msg), '_blank', 'noopener,noreferrer');
    setRemindedArrivalIds((ids) => (ids.includes(next.id) ? ids : [...ids, next.id]));

    const left = pending.length - 1;
    setDispatchFlash(
      left === 0
        ? `WhatsApp opened for ${firstName}. That was the last arrival reminder.`
        : `WhatsApp opened for ${firstName}. ${left} still to remind — tap again.`
    );

    void emitAppointmentReminder(clinicDbId || 'local', {
      count: 1,
      appointment_ids: [next.id],
      opened_appointment_id: next.id,
      branch_label: clinicBranchLabel,
      channel: 'whatsapp',
    });

    window.setTimeout(() => setDispatchFlash(null), 4000);
  };

  const applySeatToQueue = (
    appt: HomeQueueAppointment,
    doctorName: string,
    chairLabel: string,
    memberId?: string | null
  ) => {
    setQueue((prev) =>
      prev.map((q) => {
        if (q.id === appt.id) {
          return {
            ...q,
            status: 'IN_CHAIR',
            assignedDoctor: doctorName,
            assignedMemberId: memberId ?? q.assignedMemberId ?? null,
            chairLabel,
          };
        }
        // One patient per chair — free previous occupant of this chair
        if (q.status === 'IN_CHAIR' && q.chairLabel === chairLabel && q.id !== appt.id) {
          return { ...q, status: 'WAITING_IN_LOBBY' };
        }
        return q;
      })
    );

    return onEnsurePatient({
      idHint: appt.patientId,
      fullName: appt.patientName,
      age: appt.age,
      gender: appt.gender,
      phone: appt.phone,
      chiefComplaint: appt.chiefComplaint,
      assignedDoctor: doctorName,
      assignedMemberId: memberId ?? null,
      chairLabel,
    });
  };

  /** Dentist: seat + open Treat. Desk: open seat picker (no clinical chart). */
  const handlePrimaryQueueAction = (appt: HomeQueueAppointment) => {
    if (isDesk) {
      setSeatDraft({
        doctorName: appt.assignedDoctor || defaultDoctorName,
        memberId: appt.assignedMemberId || defaultMemberId,
        chairLabel: firstFreeChairLabel,
      });
      setSeatApptId(appt.id);
      return;
    }

    const chairLabel = firstFreeChairLabel;
    const patientId = applySeatToQueue(
      appt,
      activeDoctorName,
      chairLabel,
      activeMemberId
    );
    onCallToChair(patientId);
  };

  const handleOpenChart = (appt: HomeQueueAppointment) => {
    const chairLabel = appt.chairLabel || firstFreeChairLabel;
    const patientId = applySeatToQueue(
      appt,
      activeDoctorName,
      chairLabel,
      activeMemberId
    );
    onCallToChair(patientId);
  };

  const handleSeatNextWaitingToChair = (chairLabel: string) => {
    const nextWaiting = queue.find((q) => q.status === 'WAITING_IN_LOBBY');
    if (!nextWaiting) return;
    if (isDesk) {
      setSeatDraft({
        doctorName: nextWaiting.assignedDoctor || defaultDoctorName,
        memberId: nextWaiting.assignedMemberId || defaultMemberId,
        chairLabel,
      });
      setSeatApptId(nextWaiting.id);
      return;
    }
    const pid = applySeatToQueue(nextWaiting, activeDoctorName, chairLabel, activeMemberId);
    onCallToChair(pid);
  };

  const handleCheckOutPatient = (appt: HomeQueueAppointment) => {
    const nextQueue = queue.map((q) =>
      q.id === appt.id ? { ...q, status: 'COMPLETED' as QueueAppointmentStatus } : q
    );
    setQueue(nextQueue);
    const pid = appt.patientId || onEnsurePatient({
      idHint: appt.patientId,
      fullName: appt.patientName,
      age: appt.age,
      gender: appt.gender,
      phone: appt.phone,
      chiefComplaint: appt.chiefComplaint,
      assignedDoctor: appt.assignedDoctor,
      assignedMemberId: appt.assignedMemberId,
      chairLabel: appt.chairLabel || firstFreeChairLabel,
    });
    setDispatchFlash(`Checked out ${appt.patientName.split(' ')[0]} · Opening billing`);
    if (onOpenBilling) {
      onOpenBilling(pid);
    }
  };

  const handleOpenBillOnly = (appt: HomeQueueAppointment) => {
    if (!onOpenBilling) return;
    const pid = appt.patientId || onEnsurePatient({
      idHint: appt.patientId,
      fullName: appt.patientName,
      age: appt.age,
      gender: appt.gender,
      phone: appt.phone,
      chiefComplaint: appt.chiefComplaint,
      assignedDoctor: appt.assignedDoctor,
      assignedMemberId: appt.assignedMemberId,
      chairLabel: appt.chairLabel || firstFreeChairLabel,
    });
    onOpenBilling(pid);
  };

  const handleOpenRx = (appt: HomeQueueAppointment) => {
    if (!onOpenPrescription) return;
    const pid = appt.patientId || onEnsurePatient({
      idHint: appt.patientId,
      fullName: appt.patientName,
      age: appt.age,
      gender: appt.gender,
      phone: appt.phone,
      chiefComplaint: appt.chiefComplaint,
      assignedDoctor: appt.assignedDoctor,
      assignedMemberId: appt.assignedMemberId,
      chairLabel: appt.chairLabel || firstFreeChairLabel,
    });
    onOpenPrescription(pid);
  };

  const confirmDeskSeat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!seatAppt) return;
    applySeatToQueue(
      seatAppt,
      seatDraft.doctorName,
      seatDraft.chairLabel,
      seatDraft.memberId
    );
    setSeatApptId(null);
    setDispatchFlash(
      `Seated ${seatAppt.patientName.split(' ')[0]} in ${seatDraft.chairLabel} for ${seatDraft.doctorName.replace(/,.*/, '')} — doctor opens Treat on their screen`
    );
    window.setTimeout(() => setDispatchFlash(null), 4000);
  };

  const findPatientByPhone = (phone: string) => {
    const digits = digitsOnly(phone);
    if (!digits) return null;
    return (
      upcomingPatients.find((p) => digitsOnly(p.phoneNumber) === digits) ?? null
    );
  };

  const commitWalkIn = (opts: { idHint: string | null; confirmReuse?: boolean }) => {
    const known = opts.idHint
      ? upcomingPatients.find((patient) => patient.id === opts.idHint)
      : undefined;
    const gender = recordedSex(walkIn.gender) ? walkIn.gender : known?.gender;
    if (!recordedSex(gender)) return;
    const doctorName = isDesk ? walkInDoctor : activeDoctorName;
    const memberId = isDesk ? walkInMemberId : activeMemberId;
    const chairLabel = isDesk ? walkInChair : firstFreeChairLabel;

    const patientId = onEnsurePatient({
      idHint: opts.idHint,
      fullName: walkIn.fullName.trim(),
      age: walkIn.age,
      gender,
      phone: walkIn.phone.trim(),
      chiefComplaint: walkIn.chiefComplaint.trim() || 'Walk-in consultation',
      assignedDoctor: doctorName,
      assignedMemberId: memberId,
      chairLabel,
      confirmReuse: opts.confirmReuse,
    });
    if (!patientId) {
      setDispatchFlash('Walk-in was not registered. Check the note above and try again.');
      window.setTimeout(() => setDispatchFlash(null), 4000);
      return;
    }

    const newAppt: HomeQueueAppointment = {
      id: onAppointmentsChange ? crypto.randomUUID() : `appt-walkin-${Date.now()}`,
      patientId,
      patientName: walkIn.fullName.trim(),
      age: walkIn.age,
      gender,
      phone: walkIn.phone.trim(),
      scheduledTime: 'Now',
      chiefComplaint: walkIn.chiefComplaint.trim() || 'Walk-in consultation',
      status: 'WAITING_IN_LOBBY',
      assignedDoctor: doctorName,
      assignedMemberId: memberId,
      chairLabel,
      expectedFeePaise: 50000,
    };

    setQueue((prev) => [newAppt, ...prev]);
    setPhoneReusePrompt(null);
    setWalkInOpen(false);
    setWalkIn({ fullName: '', phone: '', age: 30, gender: '', chiefComplaint: '' });
  };

  const commitBook = (opts: { idHint: string | null; confirmReuse?: boolean }) => {
    const known = opts.idHint
      ? upcomingPatients.find((patient) => patient.id === opts.idHint)
      : undefined;
    const gender = recordedSex(bookDraft.gender) ? bookDraft.gender : known?.gender;
    const age = bookDraft.age >= 1 && bookDraft.age <= 120 ? bookDraft.age : known?.age ?? 0;
    if (!recordedSex(gender) || age < 1) return;
    const doctorName = isDesk ? bookDraft.assignedDoctor : activeDoctorName;
    const memberId = isDesk ? bookDraft.assignedMemberId : activeMemberId;

    const patientId = onEnsurePatient({
      idHint: opts.idHint,
      fullName: bookDraft.fullName.trim(),
      age,
      gender,
      phone: bookDraft.phone.trim(),
      chiefComplaint: bookDraft.chiefComplaint.trim() || 'Scheduled consultation',
      assignedDoctor: doctorName,
      assignedMemberId: memberId,
      chairLabel: bookDraft.chairLabel || 'TBD',
      confirmReuse: opts.confirmReuse,
    });
    if (!patientId) {
      setDispatchFlash('Booking was not registered. Check the note above and try again.');
      window.setTimeout(() => setDispatchFlash(null), 4000);
      return;
    }

    const newAppt: HomeQueueAppointment = {
      id: onAppointmentsChange ? crypto.randomUUID() : `appt-book-${Date.now()}`,
      patientId,
      patientName: bookDraft.fullName.trim(),
      age,
      gender,
      phone: bookDraft.phone.trim(),
      scheduledDate: bookDraft.scheduledDate,
      scheduledTime: bookDraft.scheduledTime,
      chiefComplaint: bookDraft.chiefComplaint.trim() || 'Scheduled consultation',
      status: 'CONFIRMED',
      assignedDoctor: doctorName,
      assignedMemberId: memberId,
      chairLabel: bookDraft.chairLabel || 'TBD',
      expectedFeePaise: 100000,
    };

    setQueue((prev) => [...prev, newAppt]);
    onScheduleFollowUp?.(patientId, bookDraft.scheduledDate);
    setPhoneReusePrompt(null);
    setBookOpen(false);
    setBookDraft({
      fullName: '',
      phone: '',
      age: 0,
      gender: '',
      scheduledDate: toDateOnly(),
      scheduledTime: '04:00 PM',
      chiefComplaint: '',
      assignedDoctor: defaultDoctorName,
      assignedMemberId: defaultMemberId,
      chairLabel: 'TBD',
    });
  };

  const submitWalkIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkIn.fullName.trim() || !walkIn.phone.trim()) return;

    const match = findPatientByPhone(walkIn.phone);
    if (match) {
      setPhoneReusePrompt({
        source: 'walkin',
        match: { id: match.id, fullName: match.fullName, phoneNumber: match.phoneNumber },
      });
      return;
    }
    if (!recordedSex(walkIn.gender)) return;

    commitWalkIn({ idHint: null });
  };

  const submitBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookDraft.fullName.trim() || !bookDraft.phone.trim()) return;

    const match = findPatientByPhone(bookDraft.phone);
    if (match) {
      setPhoneReusePrompt({
        source: 'book',
        match: { id: match.id, fullName: match.fullName, phoneNumber: match.phoneNumber },
      });
      return;
    }
    if (!recordedSex(bookDraft.gender) || bookDraft.age < 1 || bookDraft.age > 120 || !bookDraft.scheduledDate) return;

    commitBook({ idHint: null });
  };

  const confirmPhoneReuse = () => {
    if (!phoneReusePrompt) return;
    const opts = { idHint: phoneReusePrompt.match.id, confirmReuse: true as const };
    if (phoneReusePrompt.source === 'walkin') commitWalkIn(opts);
    else commitBook(opts);
  };

  const createDespitePhoneMatch = () => {
    if (!phoneReusePrompt) return;
    const opts = { idHint: null as string | null, confirmReuse: false as const };
    if (phoneReusePrompt.source === 'walkin') commitWalkIn(opts);
    else commitBook(opts);
  };

  const recallList = useMemo(() => {
    const scoped = filterPatientsForViewer(
      upcomingPatients,
      activeDoctorName,
      viewerRole,
      activeMemberId
    );
    return buildFollowUpQueue(scoped);
  }, [upcomingPatients, activeDoctorName, viewerRole, activeMemberId]);

  const followUpStatusLabel = (status: FollowUpStatus): string => {
    if (status === 'OVERDUE') return 'Overdue';
    if (status === 'DUE_TODAY') return 'Due today';
    return 'Upcoming';
  };

  const followUpStatusClass = (status: FollowUpStatus): string => {
    if (status === 'OVERDUE') return 'border-rose-200 bg-rose-50 text-rose-800';
    if (status === 'DUE_TODAY') return 'border-amber-200 bg-amber-50 text-amber-900';
    return 'border-teal-200 bg-teal-50 text-teal-800';
  };

  const recallsStillToCall = useMemo(
    () =>
      omitPatientsOnBook(
        recallList,
        scopedQueue.flatMap((visit) => (visit.patientId ? [visit.patientId] : []))
      ),
    [recallList, scopedQueue]
  );
  const overdueFollowUps = recallsStillToCall.filter((item) => item.status === 'OVERDUE');
  const urgentQueueRows = scopedQueue.filter(
    (appointment) =>
      appointment.status === 'WAITING_IN_LOBBY' || appointment.status === 'CONFIRMED'
  );
  const needsActionCount = urgentQueueRows.length + overdueFollowUps.length;
  const ownerOutstandingPaise = useMemo(() => {
    const fromDues = sumOpenDuesPaise(clinicDbId);
    if (fromDues > 0) return fromDues;
    return scopedQueue
      .filter(
        (a) =>
          a.status === 'WAITING_IN_LOBBY' ||
          a.status === 'CONFIRMED' ||
          a.status === 'IN_CHAIR'
      )
      .reduce((s, a) => s + a.expectedFeePaise, 0);
  }, [scopedQueue, clinicDbId]);

  const scheduleMap = useMemo(
    () => loadConsultantSchedule(clinicDbId),
    [clinicDbId]
  );

  return (
    <div className="space-y-4">
      <FloorOverviewStats
        isClinicOwner={isClinicOwner}
        googleReviewUrl={googleReviewUrl}
        ownerOutstandingPaise={ownerOutstandingPaise}
        scopedQueueLength={scopedQueue.length}
        counts={counts}
      />

      {upcomingPatients.length > 0 && (
        <section aria-label="Patients on file" className="rounded-lg border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">On file</h2>
              <p className="text-[11px] text-slate-500">
                {upcomingPatients.length} chart{upcomingPatients.length === 1 ? '' : 's'}. A name joins the book only when a visit is booked for that day.
              </p>
            </div>
          </div>
          <ul className="divide-y divide-slate-100">
            {upcomingPatients.map((patient) => {
              const nextVisit = nextVisitLabel(patient.nextAppointmentDate, todayIso);
              return (
                <li key={patient.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {patient.fullName}
                      <span className="ml-2 font-medium text-slate-500">
                        {patient.gender}, {patient.age} yrs
                      </span>
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {patient.phoneNumber}
                      {' · '}
                      {nextVisit ? `Next visit ${nextVisit}` : 'No recall set'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => (isDesk && onOpenBilling ? onOpenBilling(patient.id) : onCallToChair(patient.id))}
                    className="tactile-btn rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                  >
                    {isDesk ? 'Bill' : 'Open chart'}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {(urgentQueueRows.length > 0 || overdueFollowUps.length > 0) && (
        <section
          aria-labelledby="today-needs-action"
          className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="today-needs-action" className="text-sm font-bold text-amber-950">
                Needs action now
              </h2>
              <p className="mt-0.5 text-xs text-amber-900/75">
                {needsActionCount} item{needsActionCount === 1 ? '' : 's'} before the next routine task.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-amber-800">Oldest first</span>
          </div>
          <div className="mt-3 divide-y divide-amber-200/80 rounded-md border border-amber-200 bg-white">
            {urgentQueueRows.slice(0, 3).map((appt) => (
              <div
                key={`action-${appt.id}`}
                className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">
                    {appt.patientName}
                    <span className="ml-2 font-mono font-medium text-slate-500">
                      {appt.scheduledTime}
                    </span>
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {appt.status === 'CONFIRMED' ? 'Expected arrival' : 'Waiting in lobby'} · {appt.chiefComplaint}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handlePrimaryQueueAction(appt)}
                  className="tactile-btn min-h-9 rounded-md bg-[var(--color-brand)] px-3 py-2 text-[11px] font-bold text-white hover:bg-[var(--color-brand-hover)]"
                >
                  {appt.status === 'CONFIRMED'
                    ? isDesk
                      ? 'Check in'
                      : 'Start treatment'
                    : isDesk
                      ? 'Seat patient'
                      : 'Start treatment'}
                </button>
              </div>
            ))}
            {overdueFollowUps.slice(0, Math.max(0, 3 - urgentQueueRows.length)).map((row) => (
              <div
                key={`overdue-${row.patient.id}`}
                className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">{row.patient.fullName}</p>
                  <p className="truncate text-[11px] text-rose-700">
                    Follow-up overdue · {row.nextDate}
                  </p>
                </div>
                <a
                  href={waUrl(
                    row.patient.phoneNumber,
                    followUpWhatsAppMessage({
                      patientFirstName: patientGreetingName(row.patient.fullName),
                      clinicName: clinicBrandName,
                      nextDate: row.nextDate ?? '',
                      doctorName: row.patient.assignedDoctorName,
                      branchLabel: clinicBranchLabel,
                    })
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tactile-btn inline-flex min-h-9 items-center rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  Message patient
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Actions */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={walkInDisabled}
          onClick={() => setWalkInOpen(true)}
          title={walkInDisabled ? 'Pilot ended — read-only' : undefined}
          className="tactile-btn inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2.5 rounded-md bg-[var(--color-brand)] text-white hover:bg-[var(--color-brand-hover)] motion-colors disabled:opacity-40 disabled:pointer-events-none"
        >
          <Plus className="w-4 h-4" />
          New walk-in
        </button>
        <button
          type="button"
          onClick={handleDayStartReminders}
          className="tactile-btn inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2.5 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors"
        >
          <WhatsAppIcon className="w-4 h-4" />
          Remind arrivals
        </button>
        <button
          type="button"
          onClick={() => setBookOpen(true)}
          className="tactile-btn inline-flex items-center gap-1.5 text-sm font-semibold px-3.5 py-2.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <CalendarPlus className="w-4 h-4" />
          Book slot
        </button>
        <div className="ml-auto flex items-center gap-2">
          <div className="relative z-20" ref={monthWrapRef}>
            <button
              type="button"
              aria-expanded={monthOpen}
              aria-haspopup="dialog"
              onClick={() => setMonthOpen((open) => !open)}
              className={`tactile-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                monthOpen
                  ? 'border-[var(--color-brand)] bg-teal-50 text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Month
            </button>
            {monthOpen && (
              <div
                role="dialog"
                aria-label="Month book"
                className="month-pop absolute right-0 top-full z-30 mt-1.5 shadow-lg shadow-slate-900/10"
              >
                <MonthBook
                  appointments={scopedBook}
                  todayIso={todayIso}
                  onPickDate={(iso) => {
                    setBookDraft((current) => ({ ...current, scheduledDate: iso }));
                    setMonthOpen(false);
                    setBookOpen(true);
                  }}
                />
              </div>
            )}
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50/80 p-0.5 overflow-hidden">
            <button
              type="button"
              onClick={() => setHomeView('QUEUE')}
              className={`tactile-btn text-xs font-semibold px-3 py-1.5 rounded-md transition-all ${
                homeView === 'QUEUE'
                  ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/80 font-bold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Queue ({counts.scheduled})
            </button>
            <button
              type="button"
              onClick={() => setHomeView('CALENDAR')}
              className={`tactile-btn text-xs font-semibold px-3 py-1.5 rounded-md transition-all ${
                homeView === 'CALENDAR'
                  ? 'bg-white text-slate-900 shadow-2xs border border-slate-200/80 font-bold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Chair calendar
            </button>
          </div>
        </div>
        {dispatchFlash && (
          <span
            role="status"
            className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded"
          >
            {dispatchFlash}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_240px] gap-4">
          {/* Queue Board or Chair Calendar */}
          <div className="space-y-3">
            {homeView === 'CALENDAR' ? (
              <DayChairCalendar
                appointments={scopedQueue}
                chairLabels={branchChairs.map((c) => c.label)}
                filterDoctorName={isDesk || isClinicOwner ? null : activeDoctorName}
                title={isDesk || isClinicOwner ? 'All doctors · shared chairs today' : 'Your chair schedule today'}
              />
            ) : (
              <>
                <PatientTrackerBoard
                  appointments={scopedQueue}
                  statusStyles={STATUS_STYLES}
                  isDesk={isDesk}
                  clinicBrandName={clinicBrandName}
                  clinicBranchLabel={clinicBranchLabel}
                  googleReviewUrl={googleReviewUrl}
                  onPrimaryAction={handlePrimaryQueueAction}
                  onOpenChart={handleOpenChart}
                  onCheckOut={handleCheckOutPatient}
                  onOpenBillOnly={handleOpenBillOnly}
                  onOpenRx={handleOpenRx}
                />

                <OperatoryChairsGrid
                  chairs={branchChairs}
                  appointments={scopedQueue}
                  onOpenChart={handleOpenChart}
                  onSeatNextWaiting={handleSeatNextWaitingToChair}
                  onCheckOut={handleCheckOutPatient}
                  isDesk={isDesk}
                />
              </>
            )}
          </div>

          {/* Operatory Floor Activity & Follow-ups */}
          <FloorActivitySidebar
            chairRadar={chairRadar}
            recallList={recallsStillToCall}
            clinicBrandName={clinicBrandName}
            clinicBranchLabel={clinicBranchLabel}
            isDesk={isDesk}
            onCallToChair={onCallToChair}
            followUpStatusClass={followUpStatusClass}
            followUpStatusLabel={followUpStatusLabel}
          />
        </div>

      {/* Modals */}
      <WalkInModal
        isOpen={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        walkIn={walkIn}
        setWalkIn={setWalkIn}
        isDesk={isDesk}
        walkInDoctor={walkInDoctor}
        setWalkInDoctor={setWalkInDoctor}
        setWalkInMemberId={setWalkInMemberId}
        walkInChair={walkInChair}
        setWalkInChair={setWalkInChair}
        treatingDoctors={treatingDoctors}
        scheduleMap={scheduleMap}
        branchChairs={branchChairs}
        onSubmit={submitWalkIn}
      />

      <BookAppointmentModal
        isOpen={bookOpen}
        onClose={() => setBookOpen(false)}
        bookDraft={bookDraft}
        setBookDraft={setBookDraft}
        isDesk={isDesk}
        treatingDoctors={treatingDoctors}
        scheduleMap={scheduleMap}
        branchChairs={branchChairs}
        onSubmit={submitBook}
      />

      <SeatPatientModal
        seatAppt={seatAppt}
        seatDraft={seatDraft}
        setSeatDraft={setSeatDraft}
        treatingDoctors={treatingDoctors}
        branchChairs={branchChairs}
        onClose={() => setSeatApptId(null)}
        onSubmit={confirmDeskSeat}
      />

      <PhoneReuseModal
        prompt={phoneReusePrompt}
        onClose={() => setPhoneReusePrompt(null)}
        onReuseExisting={confirmPhoneReuse}
        onCreateNew={createDespitePhoneMatch}
      />
    </div>
  );
};

export const PractoHomeDashboard = AuraSmileHomeDashboard;
export type PractoHomeDashboardProps = AuraSmileHomeDashboardProps;
