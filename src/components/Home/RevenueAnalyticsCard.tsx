import React, { useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Calendar,
  Users,
} from 'lucide-react';
import { formatPaiseToInr } from '../../domain/financials';

export interface RevenueAnalyticsProps {
  today: {
    collected: number; // paise
    target: number; // paise
    appointments: number;
    completed: number;
    cancelled: number;
  };
  thisMonth: {
    collected: number;
    target: number;
    newPatients: number;
    recallPatients: number;
  };
  comparison?: {
    todayVsYesterday: number; // percentage change
    thisMonthVsLastMonth: number; // percentage change
  };
}

export const RevenueAnalyticsCard: React.FC<RevenueAnalyticsProps> = ({
  today,
  thisMonth,
  comparison,
}) => {
  const todayProgress = useMemo(() => {
    if (today.target === 0) return 0;
    return Math.min(100, Math.round((today.collected / today.target) * 100));
  }, [today.collected, today.target]);

  const monthProgress = useMemo(() => {
    if (thisMonth.target === 0) return 0;
    return Math.min(100, Math.round((thisMonth.collected / thisMonth.target) * 100));
  }, [thisMonth.collected, thisMonth.target]);

  const todayVsYesterdayColor = comparison && comparison.todayVsYesterday >= 0 
    ? 'text-emerald-700' 
    : 'text-red-700';
  const monthVsLastColor = comparison && comparison.thisMonthVsLastMonth >= 0 
    ? 'text-emerald-700' 
    : 'text-red-700';

  return (
    <div className="surface-card p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <h3 className="text-sm font-bold text-slate-900">Revenue Analytics</h3>
        <span className="text-xs text-slate-500">Today vs Target</span>
      </div>

      {/* Today's Revenue */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Today's Collection</p>
            <p className="text-2xl font-bold text-slate-900 font-mono tracking-tight">
              {formatPaiseToInr(today.collected, false)}
            </p>
          </div>
          {comparison && (
            <div className={`flex items-center gap-1 text-xs font-medium ${todayVsYesterdayColor}`}>
              {comparison.todayVsYesterday >= 0 ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              <span>{Math.abs(comparison.todayVsYesterday)}%</span>
            </div>
          )}
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">{todayProgress}% of target</span>
            <span className="font-mono text-slate-900">{formatPaiseToInr(today.target, false)}</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                todayProgress >= 100 
                  ? 'bg-emerald-500' 
                  : todayProgress >= 75 
                  ? 'bg-amber-500' 
                  : 'bg-blue-500'
              }`}
              style={{ width: `${todayProgress}%` }}
            />
          </div>
        </div>

        {/* Today's Stats */}
        <div className="grid grid-cols-3 gap-2 pt-2">
          <div className="text-center p-2 bg-slate-50 rounded-lg">
            <p className="text-lg font-bold text-slate-900">{today.appointments}</p>
            <p className="text-[10px] text-slate-500">Scheduled</p>
          </div>
          <div className="text-center p-2 bg-emerald-50 rounded-lg">
            <p className="text-lg font-bold text-emerald-700">{today.completed}</p>
            <p className="text-[10px] text-emerald-600">Completed</p>
          </div>
          <div className="text-center p-2 bg-red-50 rounded-lg">
            <p className="text-lg font-bold text-red-700">{today.cancelled}</p>
            <p className="text-[10px] text-red-600">Cancelled</p>
          </div>
        </div>
      </div>

      {/* Monthly Revenue */}
      <div className="pt-3 border-t border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Month to Date</p>
            <p className="text-2xl font-bold text-slate-900 font-mono tracking-tight">
              {formatPaiseToInr(thisMonth.collected, false)}
            </p>
          </div>
          {comparison && (
            <div className={`flex items-center gap-1 text-xs font-medium ${monthVsLastColor}`}>
              {comparison.thisMonthVsLastMonth >= 0 ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              <span>{Math.abs(comparison.thisMonthVsLastMonth)}%</span>
            </div>
          )}
        </div>

        {/* Month Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600">{monthProgress}% of target</span>
            <span className="font-mono text-slate-900">{formatPaiseToInr(thisMonth.target, false)}</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                monthProgress >= 100 
                  ? 'bg-emerald-500' 
                  : monthProgress >= 75 
                  ? 'bg-amber-500' 
                  : 'bg-blue-500'
              }`}
              style={{ width: `${monthProgress}%` }}
            />
          </div>
        </div>

        {/* Patient Mix */}
        <div className="flex items-center justify-between text-xs pt-2">
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-600">New: {thisMonth.newPatients}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-600">Recall: {thisMonth.recallPatients}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
