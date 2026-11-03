import React from 'react';
import {
  Award,
  Clock,
  Users,
  Activity,
} from 'lucide-react';
import { formatPaiseToInr } from '../../domain/financials';

export interface TeamMemberPerformance {
  id: string;
  name: string;
  role: 'DOCTOR' | 'FRONT_DESK' | 'CONSULTANT';
  today: {
    patientsSeen: number;
    revenue: number; // paise
    avgTimePerPatient: number; // minutes
  };
  thisMonth: {
    patientsSeen: number;
    revenue: number;
    target: number;
    targetProgress: number; // percentage
  };
}

export interface TeamPerformanceCardProps {
  teamMembers: TeamMemberPerformance[];
  viewMode: 'today' | 'month';
}

export const TeamPerformanceCard: React.FC<TeamPerformanceCardProps> = ({
  teamMembers,
  viewMode,
}) => {
  const sortedByRevenue = [...teamMembers].sort((a, b) => {
    const aRevenue = viewMode === 'today' ? a.today.revenue : a.thisMonth.revenue;
    const bRevenue = viewMode === 'today' ? b.today.revenue : b.thisMonth.revenue;
    return bRevenue - aRevenue;
  });

  const maxRevenue = Math.max(
    ...teamMembers.map(m => viewMode === 'today' ? m.today.revenue : m.thisMonth.revenue),
    1 // avoid division by zero
  );

  return (
    <div className="surface-card p-5">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
        <h3 className="text-sm font-bold text-slate-900">Team Performance</h3>
        <div className="flex items-center gap-1 text-xs text-slate-500">
          <Activity className="h-3.5 w-3.5" />
          {viewMode === 'today' ? 'Today' : 'This Month'}
        </div>
      </div>

      <div className="space-y-3">
        {sortedByRevenue.map((member, index) => {
          const revenue = viewMode === 'today' ? member.today.revenue : member.thisMonth.revenue;
          const patients = viewMode === 'today' ? member.today.patientsSeen : member.thisMonth.patientsSeen;
          const barWidth = (revenue / maxRevenue) * 100;
          const isTopPerformer = index === 0 && revenue > 0;

          return (
            <div key={member.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isTopPerformer && (
                    <Award className="h-4 w-4 text-amber-500" />
                  )}
                  <div>
                    <p className="text-sm font-medium text-slate-900">{member.name}</p>
                    <p className="text-[10px] text-slate-500">{member.role.replace('_', ' ')}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900 font-mono">
                    {formatPaiseToInr(revenue, false)}
                  </p>
                  <p className="text-[10px] text-slate-500">{patients} patients</p>
                </div>
              </div>

              {/* Revenue Bar */}
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isTopPerformer ? 'bg-amber-500' : 'bg-blue-500'
                  }`}
                  style={{ width: `${barWidth}%` }}
                />
              </div>

              {/* Additional Metrics */}
              {viewMode === 'today' && member.role === 'DOCTOR' && (
                <div className="flex items-center gap-4 text-[10px] text-slate-600">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>{member.today.avgTimePerPatient} min/patient</span>
                  </div>
                </div>
              )}

              {viewMode === 'month' && (
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-600">
                    Target: {formatPaiseToInr(member.thisMonth.target, false)}
                  </span>
                  <span className={`font-medium ${
                    member.thisMonth.targetProgress >= 100 
                      ? 'text-emerald-700' 
                      : member.thisMonth.targetProgress >= 75 
                      ? 'text-amber-700' 
                      : 'text-slate-600'
                  }`}>
                    {member.thisMonth.targetProgress}% achieved
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {teamMembers.length === 0 && (
        <div className="text-center py-8 text-slate-400">
          <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No team data available</p>
        </div>
      )}
    </div>
  );
};

// Helper to calculate team performance from appointments and receipts
export function calculateTeamPerformance(
  appointments: Array<{
    assignedDoctor: string;
    assignedMemberId: string | null;
    status: string;
    expectedFeePaise: number;
  }>,
  receipts: Array<{
    doctorName: string;
    amountPaise: number;
    patientId: string;
    createdAt: string;
  }>,
  members: Array<{
    id: string;
    displayName: string;
    role: string;
  }>,
): TeamMemberPerformance[] {
  const performanceMap = new Map<string, TeamMemberPerformance>();

  // Initialize all members
  members.forEach(member => {
    performanceMap.set(member.id, {
      id: member.id,
      name: member.displayName,
      role: member.role as 'DOCTOR' | 'FRONT_DESK' | 'CONSULTANT',
      today: { patientsSeen: 0, revenue: 0, avgTimePerPatient: 0 },
      thisMonth: { patientsSeen: 0, revenue: 0, target: 0, targetProgress: 0 },
    });
  });

  // Aggregate from appointments
  appointments.forEach(appt => {
    if (!appt.assignedMemberId) return;
    
    const perf = performanceMap.get(appt.assignedMemberId);
    if (!perf) return;

    if (appt.status === 'COMPLETED') {
      perf.today.patientsSeen += 1;
      perf.thisMonth.patientsSeen += 1;
      perf.today.revenue += appt.expectedFeePaise;
      perf.thisMonth.revenue += appt.expectedFeePaise;
    }
  });

  // Aggregate from receipts (more accurate revenue)
  receipts.forEach(receipt => {
    // Find member by name (simplified - should use ID)
    for (const perf of performanceMap.values()) {
      if (perf.name === receipt.doctorName) {
        perf.today.revenue += receipt.amountPaise;
        perf.thisMonth.revenue += receipt.amountPaise;
        break;
      }
    }
  });

  return Array.from(performanceMap.values());
}
