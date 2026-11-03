import React from 'react';
import {
  AlertTriangle,
  Clock,
  Package,
  IndianRupee,
  Users,
  XCircle,
  AlertCircle,
} from 'lucide-react';

export interface AlertItem {
  id: string;
  type: 'critical' | 'warning' | 'info';
  category: 'inventory' | 'billing' | 'recall' | 'scheduling' | 'compliance';
  title: string;
  description: string;
  actionLabel?: string;
  actionUrl?: string;
  timestamp: string;
}

export interface SmartAlertsPanelProps {
  alerts: AlertItem[];
  onDismiss?: (alertId: string) => void;
  onAction?: (alertId: string, actionUrl: string) => void;
}

const ALERT_STYLES = {
  critical: {
    bg: 'bg-red-50',
    border: 'border-red-200',
    icon: 'text-red-600',
    title: 'text-red-900',
    description: 'text-red-700',
  },
  warning: {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    icon: 'text-amber-600',
    title: 'text-amber-900',
    description: 'text-amber-700',
  },
  info: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    icon: 'text-blue-600',
    title: 'text-blue-900',
    description: 'text-blue-700',
  },
};

const CATEGORY_ICONS = {
  inventory: Package,
  billing: IndianRupee,
  recall: Users,
  scheduling: Clock,
  compliance: AlertCircle,
};

export const SmartAlertsPanel: React.FC<SmartAlertsPanelProps> = ({
  alerts,
  onDismiss,
  onAction,
}) => {
  const criticalCount = alerts.filter(a => a.type === 'critical').length;
  const warningCount = alerts.filter(a => a.type === 'warning').length;

  return (
    <div className="surface-card p-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-slate-900">Smart Alerts</h3>
          {criticalCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
              <AlertTriangle className="h-3 w-3" />
              {criticalCount} critical
            </span>
          )}
          {warningCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
              {warningCount} warnings
            </span>
          )}
        </div>
        {alerts.length === 0 && (
          <span className="text-xs text-slate-500">All clear ✓</span>
        )}
      </div>

      {alerts.length === 0 ? (
        <div className="text-center py-8 text-slate-400">
          <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No alerts at this time</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {alerts.map((alert) => {
            const styles = ALERT_STYLES[alert.type];
            const Icon = CATEGORY_ICONS[alert.category];

            return (
              <div
                key={alert.id}
                className={`relative rounded-lg border p-3 ${styles.bg} ${styles.border}`}
              >
                <div className="flex items-start gap-3">
                  <div className={`flex-shrink-0 mt-0.5 ${styles.icon}`}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className={`text-sm font-medium ${styles.title}`}>
                          {alert.title}
                        </p>
                        <p className={`text-xs mt-0.5 ${styles.description}`}>
                          {alert.description}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {alert.timestamp}
                        </p>
                      </div>
                      {onDismiss && (
                        <button
                          onClick={() => onDismiss(alert.id)}
                          className="flex-shrink-0 text-slate-400 hover:text-slate-600"
                          aria-label="Dismiss alert"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    {alert.actionLabel && alert.actionUrl && onAction && (
                      <button
                        onClick={() => onAction(alert.id, alert.actionUrl!)}
                        className={`mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${styles.bg} border ${styles.border} hover:bg-white transition-colors ${styles.title}`}
                      >
                        {alert.actionLabel}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// Helper function to generate alerts from system state
export function generateAlertsFromState(state: {
  lowStockItems: Array<{ name: string; currentStock: number; threshold: number }>;
  expiringItems: Array<{ name: string; expiryDate: string; daysUntilExpiry: number }>;
  overdueReceivables: Array<{ patientName: string; amount: number; daysOverdue: number }>;
  overdueRecalls: number;
  unfilledAppointments: number;
  pendingLabCases: number;
}): AlertItem[] {
  const alerts: AlertItem[] = [];

  // Low stock alerts
  state.lowStockItems.slice(0, 3).forEach((item, idx) => {
    alerts.push({
      id: `low-stock-${idx}`,
      type: 'warning',
      category: 'inventory',
      title: `Low Stock: ${item.name}`,
      description: `Only ${item.currentStock} units remaining (threshold: ${item.threshold})`,
      actionLabel: 'Reorder',
      actionUrl: '/inventory',
      timestamp: 'Just now',
    });
  });

  // Expiring items
  state.expiringItems.slice(0, 3).forEach((item, idx) => {
    alerts.push({
      id: `expiring-${idx}`,
      type: item.daysUntilExpiry <= 7 ? 'critical' : 'warning',
      category: 'inventory',
      title: `Expiring Soon: ${item.name}`,
      description: `Expires on ${item.expiryDate} (${item.daysUntilExpiry} days)`,
      actionLabel: 'View',
      actionUrl: '/inventory',
      timestamp: 'Just now',
    });
  });

  // Overdue receivables
  state.overdueReceivables.slice(0, 3).forEach((item, idx) => {
    alerts.push({
      id: `overdue-receivable-${idx}`,
      type: item.daysOverdue > 30 ? 'critical' : 'warning',
      category: 'billing',
      title: `Overdue Payment: ${item.patientName}`,
      description: `₹${(item.amount / 100).toLocaleString('en-IN')} overdue by ${item.daysOverdue} days`,
      actionLabel: 'Send Reminder',
      actionUrl: '/billing',
      timestamp: 'Just now',
    });
  });

  // Overdue recalls
  if (state.overdueRecalls > 0) {
    alerts.push({
      id: 'overdue-recalls',
      type: state.overdueRecalls > 20 ? 'critical' : 'warning',
      category: 'recall',
      title: `${state.overdueRecalls} Overdue Recalls`,
      description: 'Patients who missed follow-up appointments',
      actionLabel: 'Run Campaign',
      actionUrl: '/recall',
      timestamp: 'Just now',
    });
  }

  // Unfilled appointments
  if (state.unfilledAppointments > 0) {
    alerts.push({
      id: 'unfilled-appointments',
      type: 'info',
      category: 'scheduling',
      title: `${state.unfilledAppointments} Open Slots Today`,
      description: 'Opportunity to fill with waitlist patients',
      actionLabel: 'View Waitlist',
      actionUrl: '/appointments',
      timestamp: 'Just now',
    });
  }

  // Pending lab cases
  if (state.pendingLabCases > 0) {
    alerts.push({
      id: 'pending-lab',
      type: 'warning',
      category: 'scheduling',
      title: `${state.pendingLabCases} Pending Lab Cases`,
      description: 'Check delivery status and schedule patient callbacks',
      actionLabel: 'View Labs',
      actionUrl: '/lab',
      timestamp: 'Just now',
    });
  }

  return alerts;
}
