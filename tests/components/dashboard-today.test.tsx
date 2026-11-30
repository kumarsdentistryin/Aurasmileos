// @ts-nocheck
// The dashboard's "Today's appointments" card: the subtitle counts today's
// appointments still to be seen, not every booking from tomorrow on.
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import React from 'react'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/dashboard',
}))

// Charts and AI insights have their own tests; they need a canvas and the AI
// provider, which this check doesn't.
vi.mock('recharts', () => {
  const Noop = ({ children }) => <div>{children}</div>
  const names =
    'LineChart Line BarChart Bar PieChart Pie Cell XAxis YAxis CartesianGrid Tooltip Legend ResponsiveContainer'
  return Object.fromEntries(names.split(' ').map((name) => [name, Noop]))
})
vi.mock('@/components/ai/insights-panel', () => ({ InsightsPanel: () => null }))

import DashboardPage from '@/app/(dashboard)/dashboard/page'

const stats = {
  overview: {
    totalPatients: 50,
    newPatientsThisMonth: 5,
    patientGrowth: 10,
    todayAppointments: 9,
    thisMonthAppointments: 120,
    appointmentGrowth: 5,
    // Booked from tomorrow on: not part of today's card.
    pendingAppointments: 37,
    completedAppointmentsToday: 4,
    pendingAppointmentsToday: 3,
    thisMonthRevenue: 50000,
    todayRevenue: 8000,
    revenueGrowth: 12,
    pendingPayments: 15000,
    totalRevenue: 500000,
  },
  charts: {
    last7DaysRevenue: [],
    last6MonthsRevenue: [],
    appointmentsByStatus: [],
    topProcedures: [],
  },
  recentActivity: {
    todayAppointments: [
      {
        id: 'apt-1',
        patientName: 'Asha Patel',
        doctorName: 'Dr. Meera Rao',
        time: '10:30',
        type: 'CONSULTATION',
        status: 'CONFIRMED',
      },
    ],
    upcomingAppointments: [],
    lowStockItems: [],
  },
}

describe("dashboard: today's appointments", () => {
  it('shows completed and still-to-be-seen counts for today', async () => {
    global.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ success: true, data: stats }),
    }))
    render(<DashboardPage />)
    expect(await screen.findByText('4 completed, 3 pending')).toBeInTheDocument()
    expect(screen.queryByText(/37 pending/)).not.toBeInTheDocument()
  })

  it("shows today's schedule with a direct appointment link", async () => {
    global.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ success: true, data: stats }),
    }))

    render(<DashboardPage />)

    expect(await screen.findByText('Asha Patel')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Asha Patel/ })).toHaveAttribute(
      'href',
      '/appointments/apt-1'
    )
  })

  it("does not repeat a visit that is already in today's schedule", async () => {
    const data = {
      ...stats,
      recentActivity: {
        ...stats.recentActivity,
        upcomingAppointments: [
          {
            id: 'apt-1',
            patientName: 'Asha Patel',
            doctorName: 'Dr. Meera Rao',
            date: '2026-11-28',
            time: '10:30',
            type: 'CONSULTATION',
            status: 'CONFIRMED',
          },
          {
            id: 'apt-2',
            patientName: 'Rohan Das',
            doctorName: 'Dr. Meera Rao',
            date: '2026-12-01',
            time: '11:00',
            type: 'CONSULTATION',
            status: 'SCHEDULED',
          },
        ],
      },
    }

    global.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ success: true, data }),
    }))

    render(<DashboardPage />)

    expect(await screen.findByText('Asha Patel')).toBeInTheDocument()
    expect(screen.getAllByText('Asha Patel')).toHaveLength(1)
    expect(screen.getByText('Rohan Das')).toBeInTheDocument()
  })

  it('shows a useful empty state when there are no visits today', async () => {
    global.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          ...stats,
          recentActivity: { ...stats.recentActivity, todayAppointments: [] },
        },
      }),
    }))

    render(<DashboardPage />)

    expect(await screen.findByText("No visits on today's schedule")).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Book Appointment' })).toHaveLength(2)
  })
})
