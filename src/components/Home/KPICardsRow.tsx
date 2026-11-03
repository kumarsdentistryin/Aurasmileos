import React from 'react';
import {
  UserPlus,
  Calendar,
  Clock,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Activity,
} from 'lucide-react';

export interface KPICardsProps {
  metrics: {
    newPatientsToday: number;
    newPatientsThisMonth: number;
    recallRate: number; // percentage
    caseAcceptanceRate: number; // percentage
    averageWaitTime: number; // minutes
    chairUtilization: number; // percentage
    pendingFollowUps: number;
    overdueRecalls: number;
  };
}

export const KPICardsRow: React.FC<KPICardsProps> = ({ metrics }) => {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {/* New Patients Today */}
      <div className="surface-card p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-500">New Patients</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <UserPlus className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-slate-900">{metrics.newPatientsToday}</span>
          <span className="text-xs text-slate-500">today</span>
        </div>
        <div className="mt-1.5 text-xs text-slate-600">
          {metrics.newPatientsThisMonth} this month
        </div>
      </div>

      {/* Recall Rate */}
      <div className="surface-card p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-500">Recall Rate</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Calendar className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-slate-900">{metrics.recallRate}%</span>
        </div>
        <div className="mt-1.5 text-xs text-slate-600">
          {metrics.recallRate >= 70 ? '✓ Healthy' : '⚠️ Below target'}
        </div>
      </div>

      {/* Case Acceptance */}
      <div className="surface-card p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-500">Case Acceptance</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-purple-50 text-purple-600">
            <TrendingUp className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-slate-900">{metrics.caseAcceptanceRate}%</span>
        </div>
        <div className="mt-1.5 text-xs text-slate-600">
          {metrics.caseAcceptanceRate >= 50 ? '✓ Good' : '⚠️ Review proposed treatments'}
        </div>
      </div>

      {/* Chair Utilization */}
      <div className="surface-card p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-500">Chair Utilization</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <Activity className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-slate-900">{metrics.chairUtilization}%</span>
        </div>
        <div className="mt-1.5 text-xs text-slate-600">
          Avg wait: {metrics.averageWaitTime} min
        </div>
      </div>

      {/* Pending Follow-ups */}
      <div className="surface-card p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-500">Pending Follow-ups</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
            <Clock className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-slate-900">{metrics.pendingFollowUps}</span>
        </div>
        <div className="mt-1.5 text-xs text-slate-600">
          Need scheduling
        </div>
      </div>

      {/* Overdue Recalls */}
      <div className="surface-card p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-500">Overdue Recalls</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-red-50 text-red-600">
            <AlertTriangle className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-red-700">{metrics.overdueRecalls}</span>
        </div>
        <div className="mt-1.5 text-xs text-red-600 font-medium">
          {metrics.overdueRecalls > 10 ? 'Action needed' : 'Review list'}
        </div>
      </div>

      {/* Quick Actions Card */}
      <div className="col-span-2 surface-card p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-medium text-slate-500">Quick Actions</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors">
            <UserPlus className="h-3.5 w-3.5" />
            New Patient
          </button>
          <button className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors">
            <Calendar className="h-3.5 w-3.5" />
            Book Appointment
          </button>
          <button className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 transition-colors">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Run Recall Campaign
          </button>
          <button className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 transition-colors">
            <Clock className="h-3.5 w-3.5" />
            Send Reminders
          </button>
        </div>
      </div>
    </div>
  );
};
