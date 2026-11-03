import React, { useEffect, useState } from 'react';
import { RevenueAnalyticsCard, RevenueAnalyticsProps } from './RevenueAnalyticsCard';
import { KPICardsRow, KPICardsProps } from './KPICardsRow';
import { SmartAlertsPanel, SmartAlertsPanelProps, generateAlertsFromState } from './SmartAlertsPanel';
import { TeamPerformanceCard } from './TeamPerformanceCard';
import { fetchDashboardMetrics, DashboardMetrics } from '../../lib/dashboardAnalytics';
import { Calendar } from 'lucide-react';

export interface DashboardAnalyticsViewProps {
  clinicId: string;
  clinicBranchLabel: string;
  isClinicOwner: boolean;
  className?: string;
}

export const DashboardAnalyticsView: React.FC<DashboardAnalyticsViewProps> = ({
  clinicId,
  clinicBranchLabel,
  isClinicOwner,
  className = '',
}) => {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<'today' | 'month'>('today');

  useEffect(() => {
    if (!clinicId) return;

    setLoading(true);
    setError(null);

    fetchDashboardMetrics(clinicId)
      .then(data => {
        setMetrics(data);
      })
      .catch(err => {
        console.error('[Dashboard] Failed to load metrics:', err);
        setError('Failed to load dashboard metrics');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [clinicId]);

  if (loading) {
    return (
      <div className={`space-y-4 ${className}`}>
        <div className="animate-pulse space-y-4">
          <div className="h-32 bg-slate-200 rounded-lg" />
          <div className="grid grid-cols-4 gap-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-24 bg-slate-200 rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`p-4 bg-red-50 border border-red-200 rounded-lg ${className}`}>
        <p className="text-sm text-red-700">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-2 text-xs text-red-600 underline"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!metrics) {
    return null;
  }

  const revenueProps: RevenueAnalyticsProps = {
    today: metrics.revenue.today,
    thisMonth: metrics.revenue.thisMonth,
    comparison: metrics.revenue.comparison,
  };

  const kpiProps: KPICardsProps = {
    metrics: metrics.kpis,
  };

  const alertsProps: SmartAlertsPanelProps = {
    alerts: generateAlertsFromState({
      lowStockItems: [], // TODO: Wire to actual inventory
      expiringItems: [],
      overdueReceivables: [],
      overdueRecalls: metrics.alerts.overdueRecalls,
      unfilledAppointments: metrics.alerts.unfilledAppointments,
      pendingLabCases: metrics.alerts.pendingLabCases,
    }),
    onDismiss: (alertId) => {
      console.log('[Dashboard] Dismissed alert:', alertId);
      // TODO: Persist dismissed alerts
    },
    onAction: (alertId, actionUrl) => {
      console.log('[Dashboard] Action clicked:', alertId, actionUrl);
      // TODO: Navigate to action URL
    },
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header with Period Selector */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-bold text-slate-900">
            {clinicBranchLabel} Dashboard
          </h2>
          <span className="text-xs text-slate-500">
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </span>
        </div>

        {/* Period Selector */}
        <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5">
          <button
            onClick={() => setSelectedPeriod('today')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              selectedPeriod === 'today'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Today
          </button>
          <button
            onClick={() => setSelectedPeriod('month')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              selectedPeriod === 'month'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            This Month
          </button>
        </div>
      </div>

      {/* Revenue Analytics Card */}
      <RevenueAnalyticsCard {...revenueProps} />

      {/* KPI Cards Row */}
      <KPICardsRow {...kpiProps} />

      {/* Alerts and Team Performance - Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SmartAlertsPanel {...alertsProps} />
        {isClinicOwner && (
          <TeamPerformanceCard
            teamMembers={[]} // TODO: Wire to actual team data
            viewMode={selectedPeriod}
          />
        )}
      </div>

      {/* Future: Charts Section */}
      {/*
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <RevenueChart period={selectedPeriod} />
        <PatientVolumeChart period={selectedPeriod} />
      </div>
      */}
    </div>
  );
};
