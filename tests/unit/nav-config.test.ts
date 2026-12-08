// @ts-nocheck
import { describe, it, expect } from 'vitest'
import { navigation, getNavigationForRole, isNavItemActive } from '@/config/nav'

describe('navigation config', () => {
  it('exports navigation as an array of sections', () => {
    expect(Array.isArray(navigation)).toBe(true)
    expect(navigation.length).toBeGreaterThan(0)
  })

  it('each section has title and items', () => {
    navigation.forEach((section) => {
      expect(section.title).toBeDefined()
      expect(Array.isArray(section.items)).toBe(true)
    })
  })

  it('each item has title, href, and icon', () => {
    navigation.forEach((section) => {
      section.items.forEach((item) => {
        expect(item.title).toBeDefined()
        expect(item.href).toBeDefined()
        expect(item.icon).toBeDefined()
      })
    })
  })

  it('uses clinic showcase sections', () => {
    expect(navigation.map((s) => s.title)).toEqual([
      'Clinic',
      'Clinical',
      'Front desk',
      'Practice',
    ])
  })

  it('Clinic section leads with Today', () => {
    const clinic = navigation.find((s) => s.title === 'Clinic')!
    expect(clinic.items[0].title).toBe('Today')
    expect(clinic.items[0].href).toBe('/appointments/queue')
  })

  it('Clinic surfaces Recalls for DOCTOR role (desk roles use Recalls & CRM)', () => {
    const clinic = navigation.find((s) => s.title === 'Clinic')!
    const recalls = clinic.items.find((i) => i.title === 'Recalls')!
    expect(recalls.href).toBe('/crm')
    expect(recalls.roles).toEqual(['DOCTOR'])
  })

  it('Settings requires ADMIN role', () => {
    const practice = navigation.find((s) => s.title === 'Practice')!
    const settings = practice.items.find((i) => i.title === 'Settings')!
    expect(settings.roles).toEqual(['ADMIN'])
  })

  it('Billing keeps invoice and payment paths', () => {
    const desk = navigation.find((s) => s.title === 'Front desk')!
    const billing = desk.items.find((i) => i.title === 'Billing')!
    expect(billing.subItems).toBeDefined()
    expect(billing.subItems!.length).toBeGreaterThan(0)
  })

  it('Appointments keeps Waitlist for desk roles', () => {
    const clinic = navigation.find((s) => s.title === 'Clinic')!
    const appointments = clinic.items.find((i) => i.title === 'Appointments')!
    const waitlist = appointments.subItems!.find((i) => i.title === 'Waitlist')
    expect(waitlist).toBeDefined()
    expect(waitlist!.roles).toContain('ADMIN')
  })
})

describe('isNavItemActive', () => {
  it('marks Today without marking Appointments', () => {
    expect(isNavItemActive('/appointments/queue', '/appointments/queue')).toBe(true)
    expect(isNavItemActive('/appointments/queue', '/appointments')).toBe(false)
  })

  it('marks billing family under Billing', () => {
    expect(isNavItemActive('/billing', '/billing')).toBe(true)
    expect(isNavItemActive('/billing/invoices', '/billing')).toBe(true)
  })
})

describe('getNavigationForRole', () => {
  it('ADMIN sees all showcase sections', () => {
    const titles = getNavigationForRole('ADMIN').map((s) => s.title)
    expect(titles).toEqual(['Clinic', 'Clinical', 'Front desk', 'Practice'])
  })

  it('ADMIN sees Settings', () => {
    const practice = getNavigationForRole('ADMIN').find((s) => s.title === 'Practice')!
    expect(practice.items.map((i) => i.title)).toContain('Settings')
  })

  it('DOCTOR does not see Settings', () => {
    const practice = getNavigationForRole('DOCTOR').find((s) => s.title === 'Practice')
    if (practice) {
      expect(practice.items.map((i) => i.title)).not.toContain('Settings')
    }
  })

  it('DOCTOR sees Treatments', () => {
    const clinical = getNavigationForRole('DOCTOR').find((s) => s.title === 'Clinical')!
    expect(clinical.items.map((i) => i.title)).toContain('Treatments')
  })

  it('RECEPTIONIST does not see Treatments', () => {
    const clinical = getNavigationForRole('RECEPTIONIST').find((s) => s.title === 'Clinical')
    if (clinical) {
      expect(clinical.items.map((i) => i.title)).not.toContain('Treatments')
    }
  })

  it('RECEPTIONIST sees Billing', () => {
    const desk = getNavigationForRole('RECEPTIONIST').find((s) => s.title === 'Front desk')!
    expect(desk.items.map((i) => i.title)).toContain('Billing')
  })

  it('ACCOUNTANT sees Billing but not Inventory', () => {
    const desk = getNavigationForRole('ACCOUNTANT').find((s) => s.title === 'Front desk')!
    expect(desk.items.map((i) => i.title)).toContain('Billing')
    const practice = getNavigationForRole('ACCOUNTANT').find((s) => s.title === 'Practice')
    if (practice) {
      expect(practice.items.map((i) => i.title)).not.toContain('Inventory')
    }
  })

  it('LAB_TECH sees Lab', () => {
    const clinical = getNavigationForRole('LAB_TECH').find((s) => s.title === 'Clinical')!
    expect(clinical.items.map((i) => i.title)).toContain('Lab')
  })

  it('LAB_TECH does not see Sterilization', () => {
    const practice = getNavigationForRole('LAB_TECH').find((s) => s.title === 'Practice')
    if (practice) {
      expect(practice.items.map((i) => i.title)).not.toContain('Sterilization')
    }
  })

  it('filters out empty sections', () => {
    getNavigationForRole('UNKNOWN_ROLE').forEach((section) => {
      expect(section.items.length).toBeGreaterThan(0)
    })
  })

  it('filters Waitlist subItems by role', () => {
    const clinic = getNavigationForRole('RECEPTIONIST').find((s) => s.title === 'Clinic')!
    const appointments = clinic.items.find((i) => i.title === 'Appointments')
    expect(appointments?.subItems?.find((i) => i.title === 'Waitlist')).toBeDefined()
  })

  it('DOCTOR does not see Waitlist subItem', () => {
    const clinic = getNavigationForRole('DOCTOR').find((s) => s.title === 'Clinic')!
    const appointments = clinic.items.find((i) => i.title === 'Appointments')
    expect(appointments?.subItems?.find((i) => i.title === 'Waitlist')).toBeUndefined()
  })

  it('everyone sees Today; DOCTOR sees Recalls and desk roles see Recalls & CRM', () => {
    for (const role of ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'ACCOUNTANT', 'LAB_TECH']) {
      const clinic = getNavigationForRole(role).find((s) => s.title === 'Clinic')!
      expect(clinic.items.map((i) => i.title)).toContain('Today')
    }
    const doctorClinic = getNavigationForRole('DOCTOR').find((s) => s.title === 'Clinic')!
    expect(doctorClinic.items.map((i) => i.title)).toContain('Recalls')
    for (const role of ['ADMIN', 'RECEPTIONIST']) {
      const desk = getNavigationForRole(role).find((s) => s.title === 'Front desk')!
      expect(desk.items.map((i) => i.title)).toContain('Recalls & CRM')
    }
  })
})
