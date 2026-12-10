import { NextRequest, NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import prisma from '@/lib/prisma'
import { z } from 'zod'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import {
  JSON_SECRET_FIELDS,
  decryptSecret,
  encryptSecret,
  isMaskedValue,
  isSecretSettingKey,
  maskSecret,
} from '@/lib/settings/secrets'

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

// Store a secret encrypted unless the client sent back our mask.
function valueForWrite(key: string, value: string): string {
  if (!isSecretSettingKey(key) || isMaskedValue(value)) return value
  return encryptSecret(value)
}

// GET /api/settings - Get all settings or by category
export async function GET(req: NextRequest) {
  const { error, hospitalId, user } = await requireAuthAndRole()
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
      { error: await translateError(error.message || 'Failed to get settings') },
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

    // Upsert setting
    const setting = await prisma.setting.upsert({
      where: { hospitalId_key: { key: data.key, hospitalId } },
      create: {
        key: data.key,
        value: valueForWrite(data.key, data.value),
        category: data.category || 'general',
        description: data.description,
        hospitalId,
      },
      update: {
        value: valueForWrite(data.key, data.value),
        category: data.category,
        description: data.description,
      },
    })

    return NextResponse.json({
      success: true,
      data: setting,
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Update setting error:')
    return NextResponse.json(
      { error: await translateError(error.message || 'Failed to update setting') },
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

    // Bulk upsert
    const results = await Promise.all(
      settings.map((setting: any) =>
        prisma.setting.upsert({
          where: { hospitalId_key: { key: setting.key, hospitalId } },
          create: {
            key: setting.key,
            value: valueForWrite(setting.key, setting.value),
            category: setting.category || 'general',
            description: setting.description,
            hospitalId,
          },
          update: {
            value: valueForWrite(setting.key, setting.value),
            category: setting.category,
            description: setting.description,
          },
        })
      )
    )

    return NextResponse.json({
      success: true,
      data: results,
      count: results.length,
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Bulk update settings error:')
    return NextResponse.json(
      { error: await translateError(error.message || 'Failed to update settings') },
      { status: 500 }
    )
  }
}
