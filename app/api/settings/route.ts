import { NextRequest, NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import prisma from '@/lib/prisma'
import { z } from 'zod'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import {
  JSON_SECRET_FIELDS,
  decryptSecret,
  isSecretSettingKey,
  maskSecret,
  secretForWrite,
} from '@/lib/settings/secrets'

function isServerControlledSetting(key: string, category?: string): boolean {
  return (
    category === 'subscription' ||
    key.startsWith('subscription.') ||
    key === 'state' && category === 'subscription'
  )
}

const updateSettingSchema = z.object({
  key: z.string(),
  value: z.string(),
  category: z.string().optional(),
  description: z.string().optional(),
})

type SettingRow = { key: string; value: string; category: string; [key: string]: unknown }

// Secret values never leave the server in clear text. An admin sees a mask; anyone
// else does not see the value at all.
function redactSetting(setting: SettingRow, isAdmin: boolean): SettingRow {
  if (!isSecretSettingKey(setting.key)) return setting
  if (!isAdmin) return { ...setting, value: '' }

  const nested = JSON_SECRET_FIELDS[setting.key]
  if (nested) {
    try {
      const parsed = JSON.parse(setting.value)
      for (const field of nested) {
        if (typeof parsed?.[field] === 'string' && parsed[field]) {
          parsed[field] = maskSecret(decryptSecret(parsed[field])) ?? ''
        }
      }
      return { ...setting, value: JSON.stringify(parsed) }
    } catch {
      return { ...setting, value: '' }
    }
  }

  return { ...setting, value: maskSecret(decryptSecret(setting.value)) ?? '' }
}

// Store a secret encrypted and preserve existing secret if client sent mask or empty.
function valueForWrite(key: string, value: string, existingValue?: string | null): string {
  if (!isSecretSettingKey(key)) return value
  const nested = JSON_SECRET_FIELDS[key]
  if (nested) {
    try {
      const incoming = JSON.parse(value)
      const existing = existingValue ? JSON.parse(existingValue) : {}
      for (const field of nested) {
        const nextVal = secretForWrite(incoming?.[field], existing?.[field])
        if (nextVal !== null) incoming[field] = nextVal
      }
      return JSON.stringify(incoming)
    } catch {
      return existingValue ?? value
    }
  }
  return secretForWrite(value, existingValue) ?? ''
}

// GET /api/settings - Get all settings or by category (ADMIN only)
export async function GET(req: NextRequest) {
  const { error, hospitalId, user } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const searchParams = req.nextUrl.searchParams
    const category = searchParams.get('category')

    const where: any = { hospitalId }
    if (category) where.category = category

    const settings = await prisma.setting.findMany({
      where,
      orderBy: [{ category: 'asc' }, { key: 'asc' }],
    })

    const isAdmin = user?.role === 'ADMIN'
    const visible = settings.map((setting) => redactSetting(setting as SettingRow, isAdmin))

    // Group by category
    const grouped = visible.reduce(
      (acc, setting) => {
        if (!acc[setting.category]) {
          acc[setting.category] = []
        }
        acc[setting.category].push(setting)
        return acc
      },
      {} as Record<string, SettingRow[]>
    )

    return NextResponse.json({
      success: true,
      data: visible,
      grouped,
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Get settings error:')
    return NextResponse.json(
      { error: await translateError('Failed to get settings') },
      { status: 500 }
    )
  }
}

// POST /api/settings - Create or update a setting
export async function POST(req: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const body = await req.json()
    const data = updateSettingSchema.parse(body)

    if (isServerControlledSetting(data.key, data.category)) {
      return NextResponse.json(
        { error: await translateError('Subscription settings are managed by billing and cannot be edited directly') },
        { status: 403 }
      )
    }

    const existing = await prisma.setting.findUnique({
      where: { hospitalId_key: { key: data.key, hospitalId } },
      select: { value: true },
    })
    const safeValue = valueForWrite(data.key, data.value, existing?.value)

    // Upsert setting
    const setting = await prisma.setting.upsert({
      where: { hospitalId_key: { key: data.key, hospitalId } },
      create: {
        key: data.key,
        value: safeValue,
        category: data.category || 'general',
        description: data.description,
        hospitalId,
      },
      update: {
        value: safeValue,
        category: data.category,
        description: data.description,
      },
    })

    return NextResponse.json({
      success: true,
      data: redactSetting(setting as SettingRow, true),
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: await translateError('Invalid request body') }, { status: 400 })
    }
    logger.error({ err: error }, 'Update setting error:')
    return NextResponse.json(
      { error: await translateError('Failed to update setting') },
      { status: 500 }
    )
  }
}

// PUT /api/settings - Bulk update settings
export async function PUT(req: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const body = await req.json()
    const { settings } = body

    if (!Array.isArray(settings)) {
      return NextResponse.json(
        { error: await translateError('Settings must be an array') },
        { status: 400 }
      )
    }

    const parsedSettings = z.array(updateSettingSchema).parse(settings)
    if (parsedSettings.some((s) => isServerControlledSetting(s.key, s.category))) {
      return NextResponse.json(
        { error: await translateError('Subscription settings are managed by billing and cannot be edited directly') },
        { status: 403 }
      )
    }

    const existingRows = await prisma.setting.findMany({
      where: { hospitalId, key: { in: parsedSettings.map((s) => s.key) } },
      select: { key: true, value: true },
    })
    const existingByKey = new Map(existingRows.map((r) => [r.key, r.value]))

    // Bulk upsert
    const results = await Promise.all(
      parsedSettings.map((setting) => {
        const safeValue = valueForWrite(setting.key, setting.value, existingByKey.get(setting.key))
        return prisma.setting.upsert({
          where: { hospitalId_key: { key: setting.key, hospitalId } },
          create: {
            key: setting.key,
            value: safeValue,
            category: setting.category || 'general',
            description: setting.description,
            hospitalId,
          },
          update: {
            value: safeValue,
            category: setting.category,
            description: setting.description,
          },
        })
      })
    )

    return NextResponse.json({
      success: true,
      data: results.map((r) => redactSetting(r as SettingRow, true)),
      count: results.length,
    })
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: await translateError('Invalid request body') }, { status: 400 })
    }
    logger.error({ err: error }, 'Bulk update settings error:')
    return NextResponse.json(
      { error: await translateError('Failed to update settings') },
      { status: 500 }
    )
  }
}
