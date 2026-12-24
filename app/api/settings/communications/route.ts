import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { decryptSecret, maskSecret, secretForWrite } from '@/lib/settings/secrets'

// These settings carry live credentials for the clinic's SMS gateway and SMTP
// server: only the clinic owner may see them, and only masked.
const SETTINGS_ROLES = ['ADMIN']

function maskedValue(value: unknown): string | null {
  return typeof value === 'string' ? maskSecret(decryptSecret(value)) : null
}

// GET - Retrieve SMS and email settings
export async function GET(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole(SETTINGS_ROLES)
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    // Fetch all communication settings
    const settings = await prisma.setting.findMany({
      where: {
        hospitalId,
        category: {
          in: ['sms', 'email', 'reviews'],
        },
      },
    })

    // Organize settings by category
    const smsSettings: Record<string, string> = {}
    const emailSettings: Record<string, string> = {}

    settings.forEach((setting) => {
      if (setting.category === 'sms') {
        const key = setting.key.replace('sms.', '')
        smsSettings[key] =
          key === 'apiKey' || key === 'authKey'
            ? (maskedValue(setting.value) ?? '')
            : setting.value
      } else if (setting.category === 'email') {
        const key = setting.key.replace('email.', '').replace('.', '_')
        emailSettings[key] =
          key === 'smtp_password' ? (maskedValue(setting.value) ?? '') : setting.value
      }
    })

    // Also check for consolidated JSON settings
    const smsSettingsJson = await prisma.setting.findUnique({
      where: { hospitalId_key: { key: 'sms_settings', hospitalId } },
    })

    const emailSettingsJson = await prisma.setting.findUnique({
      where: { hospitalId_key: { key: 'email_settings', hospitalId } },
    })

    const reviewSettingsJson = await prisma.setting.findUnique({
      where: { hospitalId_key: { key: 'reviews_settings', hospitalId } },
    })

    const sms = smsSettingsJson ? JSON.parse(smsSettingsJson.value) : smsSettings
    if (sms && typeof sms === 'object') {
      if (sms.apiKey) sms.apiKey = maskedValue(sms.apiKey)
      if (sms.authKey) sms.authKey = maskedValue(sms.authKey)
    }

    const email = emailSettingsJson ? JSON.parse(emailSettingsJson.value) : emailSettings
    if (email && typeof email === 'object' && email.smtp_password) {
      email.smtp_password = maskedValue(email.smtp_password)
    }

    return NextResponse.json({
      sms,
      email,
      reviews: reviewSettingsJson ? JSON.parse(reviewSettingsJson.value) : {},
    })
  } catch (error) {
    logger.error({ err: error }, 'Error fetching communication settings:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch communication settings') },
      { status: 500 }
    )
  }
}

// The stored ciphertext for a secret, from the individual row first and the
// JSON blob second, so re-saving a masked value keeps the real secret.
async function storedSecret(
  hospitalId: string,
  settingKey: string,
  blobKey: string,
  blobField: string
): Promise<string | null> {
  const row = await prisma.setting.findUnique({
    where: { hospitalId_key: { key: settingKey, hospitalId } },
  })
  if (row?.value) return row.value

  const blob = await prisma.setting.findUnique({
    where: { hospitalId_key: { key: blobKey, hospitalId } },
  })
  if (!blob?.value) return null
  try {
    const parsed = JSON.parse(blob.value)
    const value = parsed?.[blobField]
    return typeof value === 'string' && value ? value : null
  } catch {
    return null
  }
}

// POST - Save SMS or email settings
export async function POST(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole(SETTINGS_ROLES)
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const body = await request.json()
    const { type, settings } = body

    if (!type || !settings) {
      return NextResponse.json(
        { error: await translateError('Type and settings are required') },
        { status: 400 }
      )
    }

    if (type !== 'sms' && type !== 'email' && type !== 'reviews') {
      return NextResponse.json(
        { error: await translateError("Type must be 'sms', 'email', or 'reviews'") },
        { status: 400 }
      )
    }

    // Secrets are encrypted at rest. A masked value from GET means "unchanged",
    // and an empty value also keeps the stored one (the form shows the mask).
    let secret: string | null = null
    let smsAuthKey: string | null = null
    if (type === 'sms') {
      const existing = await storedSecret(hospitalId, 'sms.apiKey', 'sms_settings', 'apiKey')
      secret = secretForWrite(settings.apiKey, existing)
      settings.apiKey = secret ?? ''

      const existingAuth = await storedSecret(hospitalId, 'sms.authKey', 'sms_settings', 'authKey')
      smsAuthKey = secretForWrite(settings.authKey, existingAuth)
      settings.authKey = smsAuthKey ?? ''
    } else if (type === 'email') {
      const existing = await storedSecret(
        hospitalId,
        'email.smtp.password',
        'email_settings',
        'smtp_password'
      )
      secret = secretForWrite(settings.smtp_password, existing)
      settings.smtp_password = secret ?? ''
    }

    // Store settings as JSON in a single setting record
    const settingKey = `${type}_settings`

    await prisma.setting.upsert({
      where: { hospitalId_key: { key: settingKey, hospitalId } },
      update: {
        value: JSON.stringify(settings),
        type: 'json',
        category: type,
        updatedAt: new Date(),
      },
      create: {
        key: settingKey,
        value: JSON.stringify(settings),
        type: 'json',
        category: type,
        description: `${type.toUpperCase()} configuration settings`,
        hospitalId,
      },
    })

    // Also store individual settings for backward compatibility
    const settingsArray = []

    if (type === 'sms') {
      settingsArray.push(
        { key: 'sms.gateway', value: settings.gateway || '', category: 'sms' },
        { key: 'sms.apiKey', value: secret ?? '', category: 'sms' },
        { key: 'sms.authKey', value: smsAuthKey ?? '', category: 'sms' },
        { key: 'sms.senderId', value: settings.senderId || '', category: 'sms' },
        { key: 'sms.route', value: settings.route || '4', category: 'sms' },
        { key: 'sms.enabled', value: String(settings.enabled ?? true), category: 'sms' }
      )
    } else if (type === 'reviews') {
      settingsArray.push(
        { key: 'google_review_url', value: settings.google_review_url || '', category: 'reviews' },
        {
          key: 'auto_review_requests',
          value: String(settings.auto_review_requests ?? false),
          category: 'reviews',
        },
        {
          key: 'review_request_delay_hours',
          value: String(settings.review_request_delay_hours || '2'),
          category: 'reviews',
        }
      )
    } else {
      settingsArray.push(
        { key: 'email.smtp.host', value: settings.smtp_host || '', category: 'email' },
        { key: 'email.smtp.port', value: settings.smtp_port || '587', category: 'email' },
        {
          key: 'email.smtp.secure',
          value: String(settings.smtp_secure ?? false),
          category: 'email',
        },
        { key: 'email.smtp.user', value: settings.smtp_user || '', category: 'email' },
        { key: 'email.smtp.password', value: secret ?? '', category: 'email' },
        { key: 'email.from.name', value: settings.from_name || '', category: 'email' },
        { key: 'email.from.email', value: settings.from_email || '', category: 'email' },
        { key: 'email.replyTo', value: settings.replyTo || '', category: 'email' },
        { key: 'email.enabled', value: String(settings.enabled ?? true), category: 'email' }
      )
    }

    // Upsert all individual settings
    for (const setting of settingsArray) {
      await prisma.setting.upsert({
        where: { hospitalId_key: { key: setting.key, hospitalId } },
        update: {
          value: setting.value,
          updatedAt: new Date(),
        },
        create: {
          key: setting.key,
          value: setting.value,
          category: setting.category,
          type: 'string',
          hospitalId,
        },
      })
    }

    return NextResponse.json({
      success: true,
      message: `${type.toUpperCase()} settings saved successfully`,
    })
  } catch (error) {
    logger.error({ err: error }, 'Error saving communication settings:')
    return NextResponse.json(
      { error: await translateError('Failed to save communication settings') },
      { status: 500 }
    )
  }
}
