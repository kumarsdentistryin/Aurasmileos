import React from 'react';
import { Toaster } from 'sonner';
import { ClinicSessionProvider } from './context/ClinicSessionContext';
import { PatientProvider } from './context/PatientContext';
import { AppointmentProvider } from './context/AppointmentContext';
import { WorkstationLayout } from './components/Workstation/WorkstationLayout';

/**
 * Clinical workstation application shell.
 * Modularized with Context Providers:
 * - ClinicSessionContext: session, auth, doctor scope, lock screen, branding, entitlement
 * - PatientContext: active patient, dental chart, clinical case notes, treatment plans
 * - AppointmentContext: today's queue, reminders, batch debounced synchronization
 */
export const WorkstationApp: React.FC = () => {
  return (
    <ClinicSessionProvider>
      <PatientProvider>
        <AppointmentProvider>
          <WorkstationLayout />
          <Toaster
            position="bottom-right"
            theme="light"
            toastOptions={{
              classNames: {
                toast: 'z-30 bg-white text-slate-900 border border-slate-200 rounded-lg shadow-lg',
                success: 'bg-green-50 border-green-200 text-green-900',
                error: 'bg-red-50 border-red-200 text-red-900',
                info: 'bg-blue-50 border-blue-200 text-blue-900',
                warning: 'bg-amber-50 border-amber-200 text-amber-900',
              },
            }}
          />
        </AppointmentProvider>
      </PatientProvider>
    </ClinicSessionProvider>
  );
};
