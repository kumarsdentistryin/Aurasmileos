import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { decryptSecret, maskSecret, secretForWrite } from '@/lib/settings/secrets'
import { translateError } from '@/lib/i18n/api-messages'

/**
 * GET: Fetch payment gateway configuration for the hospital.
 * Secrets are masked in response.
 */
export async function GET() {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  const config = await prisma.paymentGatewayConfig.findUnique({
    where: { hospitalId },
  })

  if (!config) {
    return NextResponse.json({ config: null })
  }

  return NextResponse.json({
    config: {
      provider: config.provider,
      isEnabled: config.isEnabled,
      isLiveMode: config.isLiveMode,
      razorpayKeyId: config.razorpayKeyId,
      razorpayKeySecret: config.razorpayKeySecret
        ? maskSecret(decryptSecret(config.razorpayKeySecret))
        : null,
      phonepeMerchantId: config.phonepeMerchantId,
      phonepeSaltKey: config.phonepeSaltKey ? maskSecret(decryptSecret(config.phonepeSaltKey)) : null,
      phonepeSaltIndex: config.phonepeSaltIndex,
      paytmMid: config.paytmMid,
      paytmMerchantKey: config.paytmMerchantKey
        ? maskSecret(decryptSecret(config.paytmMerchantKey))
        : null,
      paytmWebsite: config.paytmWebsite,
      // Encrypted at rest, masked on read like the other secrets.
      webhookSecret: config.webhookSecret ? maskSecret(decryptSecret(config.webhookSecret)) : null,
      webhookUrl: `${process.env.NEXTAUTH_URL}/api/webhooks/payment/${config.provider.toLowerCase()}`,
    },
  })
}

/**
 * PUT: Create or update payment gateway configuration.
 */
export async function PUT(req: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  const body = await req.json()
  const {
    provider,
    isEnabled,
    isLiveMode,
    razorpayKeyId,
    razorpayKeySecret,
    phonepeMerchantId,
    phonepeSaltKey,
    phonepeSaltIndex,
    paytmMid,
    paytmMerchantKey,
    paytmWebsite,
    webhookSecret,
  } = body

  if (!provider || !['RAZORPAY', 'PHONEPE', 'PAYTM'].includes(provider)) {
    return NextResponse.json(
      { error: await translateError('Valid provider is required (RAZORPAY, PHONEPE, PAYTM)') },
      { status: 400 }
    )
  }

  // Build update data — only encrypt secrets that are actually new (not masked)
  const existing = await prisma.paymentGatewayConfig.findUnique({
    where: { hospitalId },
  })

  const data: Record<string, unknown> = {
    provider,
    isEnabled: isEnabled ?? false,
    isLiveMode: isLiveMode ?? false,
    // Not provider-specific: keep the secret unless it is cleared.
    webhookSecret: secretForWrite(webhookSecret, existing?.webhookSecret),
  }

  // Razorpay fields
  if (provider === 'RAZORPAY') {
    data.razorpayKeyId = razorpayKeyId || null
    data.razorpayKeySecret = secretForWrite(
      razorpayKeySecret,
      existing?.provider === 'RAZORPAY' ? existing.razorpayKeySecret : null
    )
    // Clear other provider fields
    data.phonepeMerchantId = null
    data.phonepeSaltKey = null
    data.phonepeSaltIndex = null
    data.paytmMid = null
    data.paytmMerchantKey = null
    data.paytmWebsite = null
  }

  // PhonePe fields
  if (provider === 'PHONEPE') {
    data.phonepeMerchantId = phonepeMerchantId || null
    data.phonepeSaltKey = secretForWrite(
      phonepeSaltKey,
      existing?.provider === 'PHONEPE' ? existing.phonepeSaltKey : null
    )
    data.phonepeSaltIndex = phonepeSaltIndex || null
    // Clear other provider fields
    data.razorpayKeyId = null
    data.razorpayKeySecret = null
    data.paytmMid = null
    data.paytmMerchantKey = null
    data.paytmWebsite = null
  }

  // Paytm fields
  if (provider === 'PAYTM') {
    data.paytmMid = paytmMid || null
    data.paytmMerchantKey = secretForWrite(
      paytmMerchantKey,
      existing?.provider === 'PAYTM' ? existing.paytmMerchantKey : null
    )
    data.paytmWebsite = paytmWebsite || null
    // Clear other provider fields
    data.razorpayKeyId = null
    data.razorpayKeySecret = null
    data.phonepeMerchantId = null
    data.phonepeSaltKey = null
    data.phonepeSaltIndex = null
  }

  const config = await prisma.paymentGatewayConfig.upsert({
    where: { hospitalId },
    create: { hospitalId, ...data } as never,
    update: data as never,
  })

  return NextResponse.json({
    success: true,
    config: {
      provider: config.provider,
      isEnabled: config.isEnabled,
      isLiveMode: config.isLiveMode,
      webhookUrl: `${process.env.NEXTAUTH_URL}/api/webhooks/payment/${config.provider.toLowerCase()}`,
    },
  })
}
