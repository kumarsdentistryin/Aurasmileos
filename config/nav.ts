import {
  Users,
  Calendar,
  Stethoscope,
  Receipt,
  Package,
  FlaskConical,
  UserCog,
  BarChart3,
  Settings,
  FileText,
  CreditCard,
  Shield,
  TrendingUp,
  MessageSquare,
  BotMessageSquare,
  Sparkles,
  Pill,
  ClipboardList,
  ClipboardCheck,
  Building2,
  FileCheck,
  Heart,
  Crown,
  Gift,
  Share2,
  Clock,
  Link2,
  CalendarClock,
  Video,
  Zap,
  Star,
  Cpu,
  DollarSign,
  Activity,
  Upload,
  BookOpen,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  title: string
  href: string
  icon: LucideIcon
  roles?: string[]
  badge?: string
  subItems?: NavItem[]
}

export interface NavSection {
  title: string
  items: NavItem[]
}

/**
 * Pan-India clinic shell.
 * Visible structure a 1–3 chair owner recognizes in a sales demo —
 * not an ERP dump, and not a collapsed "More" drawer that hides the product.
 */
export const navigation: NavSection[] = [
  {
    title: 'Clinic',
    items: [
      {
        title: 'Today',
        href: '/appointments/queue',
        icon: Activity,
      },
      {
        title: 'Appointments',
        href: '/appointments',
        icon: Calendar,
        subItems: [
          {
            title: 'All Appointments',
            href: '/appointments',
            icon: Calendar,
          },
          {
            title: 'Waitlist',
            href: '/appointments/waitlist',
            icon: Clock,
            roles: ['ADMIN', 'RECEPTIONIST'],
          },
        ],
      },
      {
        title: 'Patients',
        href: '/patients',
        icon: Users,
      },
      {
        title: 'Recalls',
        href: '/crm',
        icon: Heart,
        roles: ['DOCTOR'],
      },
    ],
  },
  {
    title: 'Clinical',
    items: [
      {
        title: 'Treatments',
        href: '/treatments',
        icon: Stethoscope,
        roles: ['ADMIN', 'DOCTOR', 'NURSE', 'DENTAL_ASSISTANT', 'HYGIENIST'],
      },
      {
        title: 'Prescriptions',
        href: '/prescriptions',
        icon: ClipboardList,
        roles: ['ADMIN', 'DOCTOR'],
      },
      {
        title: 'Medicines',
        href: '/medications',
        icon: Pill,
        roles: ['ADMIN', 'DOCTOR', 'NURSE', 'HYGIENIST'],
      },
      {
        title: 'Lab',
        href: '/lab',
        icon: FlaskConical,
        roles: ['ADMIN', 'DOCTOR', 'DENTAL_ASSISTANT', 'LAB_TECH'],
      },
      {
        title: 'Video consults',
        href: '/video',
        icon: Video,
        roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST'],
      },
    ],
  },
  {
    title: 'Front desk',
    items: [
      {
        title: 'Billing',
        href: '/billing',
        icon: Receipt,
        roles: ['ADMIN', 'ACCOUNTANT', 'RECEPTIONIST'],
        subItems: [
          {
            title: 'Overview',
            href: '/billing',
            icon: Receipt,
          },
          {
            title: 'Invoices',
            href: '/billing/invoices',
            icon: FileText,
          },
          {
            title: 'Payments',
            href: '/billing/payments',
            icon: CreditCard,
          },
          {
            title: 'Payment Plans',
            href: '/billing/payment-plans',
            icon: CalendarClock,
            roles: ['ADMIN', 'ACCOUNTANT', 'RECEPTIONIST'],
          },
          {
            title: 'Insurance Claims',
            href: '/billing/insurance',
            icon: Shield,
            roles: ['ADMIN', 'ACCOUNTANT'],
          },
          {
            title: 'Pre-Authorizations',
            href: '/billing/insurance/pre-auth',
            icon: FileCheck,
            roles: ['ADMIN', 'ACCOUNTANT'],
          },
          {
            title: 'Insurance Providers',
            href: '/billing/insurance/providers',
            icon: Building2,
            roles: ['ADMIN'],
          },
          {
            title: 'Financial Reports',
            href: '/billing/reports',
            icon: TrendingUp,
            roles: ['ADMIN', 'ACCOUNTANT'],
          },
        ],
      },
      {
        title: 'Communications',
        href: '/communications',
        icon: MessageSquare,
        roles: ['ADMIN', 'RECEPTIONIST'],
        subItems: [
          {
            title: 'Send Messages',
            href: '/communications',
            icon: MessageSquare,
          },
          {
            title: 'Analytics',
            href: '/communications/analytics',
            icon: BarChart3,
            roles: ['ADMIN'],
          },
          {
            title: 'Automations',
            href: '/communications/automations',
            icon: Zap,
            roles: ['ADMIN'],
          },
          {
            title: 'Feedback',
            href: '/communications/feedback',
            icon: Star,
            roles: ['ADMIN'],
          },
        ],
      },
      {
        title: 'Recalls & CRM',
        href: '/crm',
        icon: Heart,
        roles: ['ADMIN', 'RECEPTIONIST'],
        subItems: [
          {
            title: 'Dashboard',
            href: '/crm',
            icon: Heart,
          },
          {
            title: 'Memberships',
            href: '/crm/memberships',
            icon: Crown,
          },
          {
            title: 'Loyalty',
            href: '/crm/loyalty',
            icon: Gift,
          },
          {
            title: 'Referrals',
            href: '/crm/referrals',
            icon: Share2,
          },
          {
            title: 'Segments',
            href: '/crm/segments',
            icon: Users,
            roles: ['ADMIN'],
          },
        ],
      },
    ],
  },
  {
    title: 'Practice',
    items: [
      {
        title: 'Staff',
        href: '/staff',
        icon: UserCog,
        roles: ['ADMIN'],
        subItems: [
          {
            title: 'All Staff',
            href: '/staff',
            icon: UserCog,
          },
          {
            title: 'Staff Invites',
            href: '/staff/invites',
            icon: UserCog,
          },
          {
            title: 'Attendance',
            href: '/staff/attendance',
            icon: Calendar,
          },
          {
            title: 'Leaves',
            href: '/staff/leaves',
            icon: Calendar,
          },
        ],
      },
      {
        title: 'Inventory',
        href: '/inventory',
        icon: Package,
        roles: ['ADMIN'],
      },
      {
        title: 'Sterilization',
        href: '/sterilization',
        icon: Shield,
        roles: ['ADMIN', 'DOCTOR', 'NURSE', 'DENTAL_ASSISTANT', 'HYGIENIST'],
        subItems: [
          {
            title: 'Dashboard',
            href: '/sterilization',
            icon: Shield,
          },
          {
            title: 'Instruments',
            href: '/sterilization/instruments',
            icon: Package,
          },
          {
            title: 'Cycle Logs',
            href: '/sterilization/logs',
            icon: ClipboardList,
          },
          {
            title: 'Compliance',
            href: '/sterilization/reports',
            icon: BarChart3,
            roles: ['ADMIN'],
          },
        ],
      },
      {
        title: 'Devices',
        href: '/devices',
        icon: Cpu,
        roles: ['ADMIN'],
      },
      {
        title: 'Reports',
        href: '/reports',
        icon: BarChart3,
        roles: ['ADMIN', 'ACCOUNTANT', 'DOCTOR'],
        subItems: [
          {
            title: 'Overview',
            href: '/reports',
            icon: BarChart3,
          },
          {
            title: 'Audit Log',
            href: '/reports/audit-log',
            icon: Activity,
            roles: ['ADMIN'],
          },
        ],
      },
      {
        title: 'Aura assistant (Beta)',
        href: '/chat',
        icon: BotMessageSquare,
        roles: ['ADMIN', 'DOCTOR'],
      },
      {
        title: 'Settings',
        href: '/settings',
        icon: Settings,
        roles: ['ADMIN'],
        subItems: [
          {
            title: 'General',
            href: '/settings',
            icon: Settings,
          },
          {
            title: 'Setup Guide',
            href: '/settings/setup-guide',
            icon: BookOpen,
          },
          {
            title: 'AI Features',
            href: '/settings/ai',
            icon: Sparkles,
          },
          {
            title: 'Forms',
            href: '/settings/forms',
            icon: ClipboardCheck,
          },
          {
            title: 'Integrations',
            href: '/settings/integrations',
            icon: Link2,
          },
          {
            title: 'Pricing Advisor',
            href: '/settings/pricing',
            icon: DollarSign,
          },
          {
            title: 'Data Import',
            href: '/settings/import',
            icon: Upload,
          },
        ],
      },
    ],
  },
]

export function getNavigationForRole(role: string): NavSection[] {
  return navigation
    .map((section) => ({
      ...section,
      items: section.items
        .filter((item) => !item.roles || item.roles.includes(role))
        .map((item) => ({
          ...item,
          subItems: item.subItems?.filter(
            (subItem) => !subItem.roles || subItem.roles.includes(role)
          ),
        })),
    }))
    .filter((section) => section.items.length > 0)
}

/** True when this nav href should show as the current place in the shell. */
export function isNavItemActive(pathname: string, href: string): boolean {
  if (pathname === href) return true

  if (href === '/appointments/queue') {
    return pathname.startsWith('/appointments/queue')
  }

  if (href === '/appointments') {
    if (pathname.startsWith('/appointments/queue') || pathname.startsWith('/appointments/new')) {
      return false
    }
    return pathname === '/appointments' || pathname.startsWith('/appointments/')
  }

  if (href === '/dashboard' || href === '/chat') {
    return pathname === href
  }

  if (href === '/billing') {
    return pathname === '/billing' || pathname.startsWith('/billing/')
  }

  if (href === '/communications') {
    return pathname === '/communications' || pathname.startsWith('/communications/')
  }

  if (href === '/crm') {
    return pathname === '/crm' || pathname.startsWith('/crm/')
  }

  return pathname.startsWith(`${href}/`)
}
