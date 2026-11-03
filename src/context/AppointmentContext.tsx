import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { HomeQueueAppointment } from '../components/Home/AuraSmileHomeDashboard';
import { upsertAppointmentsBatch, listAppointmentsForVisibleBook } from '../lib/appointmentRepository';
import { useClinicSessionContext } from './ClinicSessionContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { buildDemoDayRoster } from '../lib/demoDayRoster';
import { toUserFacingError } from '../lib/userFacingErrors';

export interface AppointmentContextValue {
  appointments: HomeQueueAppointment[] | null;
  appointmentSyncError: string | null;
  setAppointments: React.Dispatch<React.SetStateAction<HomeQueueAppointment[] | null>>;
  handleAppointmentsChange: (next: HomeQueueAppointment[]) => void;
}

const AppointmentContext = createContext<AppointmentContextValue | null>(null);

export const useAppointmentContext = (): AppointmentContextValue => {
  const ctx = useContext(AppointmentContext);
  if (!ctx) {
    throw new Error('useAppointmentContext must be used within AppointmentProvider');
  }
  return ctx;
};

export const AppointmentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { liveClinicId, demo } = useClinicSessionContext();
  const [appointments, setAppointments] = useState<HomeQueueAppointment[] | null>(() =>
    demo ? buildDemoDayRoster() : null
  );
  const [appointmentSyncError, setAppointmentSyncError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const debounceTimer = useRef<number | null>(null);

  // Load appointments from the database when live clinic ID changes
  useEffect(() => {
    let cancelled = false;
    const loadAppointments = async () => {
      if (demo) {
        setAppointments((current) => current ?? buildDemoDayRoster());
        setLoadError(null);
        return;
      }

      if (!liveClinicId || !isSupabaseConfigured()) {
        if (!cancelled) setAppointments(null);
        setLoadError(null);
        return;
      }

      try {
        const result = await listAppointmentsForVisibleBook(liveClinicId);
        if (!cancelled) {
          setAppointments(result);
          setLoadError(null);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn('[AuraSmile] Cloud appointment sync unavailable, using local roster:', message);
        if (!cancelled) {
          setAppointments(null);
          setLoadError(null);
        }
      }
    };

    void loadAppointments();
    return () => {
      cancelled = true;
    };
  }, [liveClinicId, demo]);

  useEffect(() => {
    return () => {
      if (debounceTimer.current) {
        window.clearTimeout(debounceTimer.current);
      }
    };
  }, []);

  const handleAppointmentsChange = useCallback((next: HomeQueueAppointment[]) => {
    setAppointments(next);
    if (!liveClinicId || !isSupabaseConfigured() || demo) return;

    if (debounceTimer.current) {
      window.clearTimeout(debounceTimer.current);
    }

    setAppointmentSyncError(null);
    debounceTimer.current = window.setTimeout(() => {
      void upsertAppointmentsBatch(liveClinicId, next).then((result) => {
        if (!result.ok) {
          setAppointmentSyncError(
            toUserFacingError(result.error, 'Appointments could not be saved with the clinic record. Please retry.')
          );
        }
      });
    }, 450);
  }, [demo, liveClinicId]);

  const value = useMemo(
    () => ({
      appointments,
      appointmentSyncError: appointmentSyncError || loadError,
      setAppointments,
      handleAppointmentsChange,
    }),
    [appointments, appointmentSyncError, loadError, handleAppointmentsChange]
  );

  return (
    <AppointmentContext.Provider value={value}>
      {children}
    </AppointmentContext.Provider>
  );
};
