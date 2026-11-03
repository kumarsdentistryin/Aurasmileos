import { getSupabase, isSupabaseConfigured } from './supabase';

export interface DashboardMetrics {
  revenue: {
    today: {
      collected: number; // paise
      target: number;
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
      todayVsYesterday: number; // percentage
      thisMonthVsLastMonth: number; // percentage
    };
  };
  kpis: {
    newPatientsToday: number;
    newPatientsThisMonth: number;
    recallRate: number; // percentage
    caseAcceptanceRate: number; // percentage
    averageWaitTime: number; // minutes
    chairUtilization: number; // percentage
    pendingFollowUps: number;
    overdueRecalls: number;
  };
  alerts: {
    lowStockItems: number;
    expiringItems: number;
    overdueReceivables: number;
    overdueRecalls: number;
    unfilledAppointments: number;
    pendingLabCases: number;
  };
}

export async function fetchDashboardMetrics(
  clinicId: string,
  options?: {
    date?: string; // YYYY-MM-DD, defaults to today IST
    month?: string; // YYYY-MM, defaults to current month
  }
): Promise<DashboardMetrics> {
  const sb = getSupabase();
  
  if (!sb || !isSupabaseConfigured()) {
    return getEmptyMetrics();
  }

  const todayIST = options?.date || getTodayIST();
  const currentMonth = options?.month || todayIST.slice(0, 7);

  try {
    // Fetch today's appointments
    const { data: todayAppointments, error: apptError } = await sb
      .from('appointments')
      .select('*')
      .eq('clinic_id', clinicId)
      .eq('appt_date', todayIST);

    if (apptError) {
      console.warn('[Dashboard] Failed to fetch appointments:', apptError.message);
    }

    // Fetch today's receipts
    const { data: todayReceipts, error: receiptError } = await sb
      .from('clinical_receipts')
      .select('amount_paise')
      .eq('clinic_id', clinicId)
      .gte('created_at', `${todayIST}T00:00:00`)
      .lte('created_at', `${todayIST}T23:59:59`);

    if (receiptError) {
      console.warn('[Dashboard] Failed to fetch receipts:', receiptError.message);
    }

    // Fetch this month's receipts
    const { data: monthReceipts, error: monthReceiptError } = await sb
      .from('clinical_receipts')
      .select('amount_paise')
      .eq('clinic_id', clinicId)
      .gte('created_at', `${currentMonth}-01T00:00:00`)
      .lte('created_at', `${currentMonth}-31T23:59:59`);

    if (monthReceiptError) {
      console.warn('[Dashboard] Failed to fetch month receipts:', monthReceiptError.message);
    }

    // Fetch patient counts
    const { count: newPatientsToday } = await sb
      .from('patients')
      .select('*', { count: 'exact', head: true })
      .eq('clinic_id', clinicId)
      .gte('created_at', `${todayIST}T00:00:00`)
      .lte('created_at', `${todayIST}T23:59:59`);

    const { count: newPatientsThisMonth } = await sb
      .from('patients')
      .select('*', { count: 'exact', head: true })
      .eq('clinic_id', clinicId)
      .gte('created_at', `${currentMonth}-01T00:00:00`);

    // Fetch overdue recalls (patients with next_appointment_date in the past)
    const { count: overdueRecalls } = await sb
      .from('patients')
      .select('*', { count: 'exact', head: true })
      .eq('clinic_id', clinicId)
      .lt('next_appointment_date', todayIST)
      .not('next_appointment_date', 'is', null);

    // Calculate metrics
    const todayCollected = (todayReceipts || []).reduce(
      (sum, r) => sum + (r.amount_paise || 0),
      0
    );

    const monthCollected = (monthReceipts || []).reduce(
      (sum, r) => sum + (r.amount_paise || 0),
      0
    );

    const todayAppointmentsCount = (todayAppointments || []).length;
    const completedCount = (todayAppointments || []).filter(
      a => a.status === 'COMPLETED'
    ).length;
    const cancelledCount = (todayAppointments || []).filter(
      a => a.status === 'CANCELLED'
    ).length;

    // TODO: Fetch these from clinic settings or configuration
    const dailyTarget = 10000000; // ₹1,00,000 default target
    const monthlyTarget = 25000000; // ₹2,50,000 default target

    return {
      revenue: {
        today: {
          collected: todayCollected,
          target: dailyTarget,
          appointments: todayAppointmentsCount,
          completed: completedCount,
          cancelled: cancelledCount,
        },
        thisMonth: {
          collected: monthCollected,
          target: monthlyTarget,
          newPatients: newPatientsThisMonth || 0,
          recallPatients: 0, // TODO: Calculate from appointment history
        },
        comparison: undefined, // TODO: Fetch yesterday/last month data
      },
      kpis: {
        newPatientsToday: newPatientsToday || 0,
        newPatientsThisMonth: newPatientsThisMonth || 0,
        recallRate: 0, // TODO: Calculate from patient visit patterns
        caseAcceptanceRate: 0, // TODO: Calculate from treatment plan lines
        averageWaitTime: 0, // TODO: Track from appointment check-in times
        chairUtilization: 0, // TODO: Calculate from chair occupancy logs
        pendingFollowUps: overdueRecalls || 0,
        overdueRecalls: overdueRecalls || 0,
      },
      alerts: {
        lowStockItems: 0, // TODO: Fetch from inventory
        expiringItems: 0, // TODO: Fetch from inventory
        overdueReceivables: 0, // TODO: Fetch from dues
        overdueRecalls: overdueRecalls || 0,
        unfilledAppointments: 0, // TODO: Calculate from schedule gaps
        pendingLabCases: 0, // TODO: Fetch from lab orders
      },
    };
  } catch (error) {
    console.error('[Dashboard] Failed to fetch metrics:', error);
    return getEmptyMetrics();
  }
}

function getTodayIST(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getEmptyMetrics(): DashboardMetrics {
  return {
    revenue: {
      today: {
        collected: 0,
        target: 0,
        appointments: 0,
        completed: 0,
        cancelled: 0,
      },
      thisMonth: {
        collected: 0,
        target: 0,
        newPatients: 0,
        recallPatients: 0,
      },
    },
    kpis: {
      newPatientsToday: 0,
      newPatientsThisMonth: 0,
      recallRate: 0,
      caseAcceptanceRate: 0,
      averageWaitTime: 0,
      chairUtilization: 0,
      pendingFollowUps: 0,
      overdueRecalls: 0,
    },
    alerts: {
      lowStockItems: 0,
      expiringItems: 0,
      overdueReceivables: 0,
      overdueRecalls: 0,
      unfilledAppointments: 0,
      pendingLabCases: 0,
    },
  };
}
