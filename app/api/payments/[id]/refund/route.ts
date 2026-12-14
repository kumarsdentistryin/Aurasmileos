import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { getGateway } from '@/lib/payment-gateways'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

// POST - Process refund for a payment
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId, session } = await requireAuthAndRole()
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    // Check if user has permission
    if (!['ADMIN', 'ACCOUNTANT'].includes(session.user.role)) {
      return NextResponse.json(
        { error: await translateError("You don't have permission to process refunds") },
        { status: 403 }
      )
    }

    const { id } = await params
    const body = await request.json()

    const { refundAmount, refundReason } = body

    // Validate refund amount
    if (!refundAmount || refundAmount <= 0) {
      return NextResponse.json(
        { error: await translateError('Valid refund amount is required') },
        { status: 400 }
      )
    }

    // Check if payment exists
    const existingPayment = await prisma.payment.findUnique({
      where: { id, hospitalId },
      include: {
        invoice: true,
      },
    })

    if (!existingPayment) {
      return NextResponse.json(
        { error: await translateError('Payment not found') },
        { status: 404 }
      )
    }

    // Only allow refund on completed payments
    if (existingPayment.status !== 'COMPLETED') {
      return NextResponse.json(
        { error: await translateError('Can only refund completed payments') },
        { status: 400 }
      )
    }

    // Check if already refunded
    if (existingPayment.refundAmount && Number(existingPayment.refundAmount) > 0) {
      return NextResponse.json(
        { error: await translateError('Payment has already been refunded') },
        { status: 400 }
      )
    }

    // Check if refund amount exceeds payment amount
    if (refundAmount > Number(existingPayment.amount)) {
      return NextResponse.json(
        {
          error: await translateError(
            'Refund amount ({refund}) exceeds payment amount ({amount})',
            { refund: refundAmount, amount: String(existingPayment.amount) }
          ),
        },
        { status: 400 }
      )
    }

    // Online payments: refund at the gateway before touching the ledger.
    if (existingPayment.gateway && existingPayment.gatewayPaymentId) {
      const gw = await getGateway(hospitalId)
      if (!gw) {
        return NextResponse.json(
          { error: await translateError('Payment gateway is not configured') },
          { status: 400 }
        )
      }
      try {
        const refundResult = await gw.gateway.initiateRefund({
          paymentId: existingPayment.gatewayPaymentId,
          amount: refundAmount,
          reason: refundReason || 'Clinic refund',
        })
        if (!refundResult.success) {
          return NextResponse.json(
            { error: await translateError('Gateway refund failed') },
            { status: 502 }
          )
        }
      } catch (gatewayErr) {
        logger.error({ err: gatewayErr }, 'Gateway refund request failed')
        return NextResponse.json(
          { error: await translateError('Gateway refund failed') },
          { status: 502 }
        )
      }
    }

    // Process refund atomically in Serializable transaction
    await prisma.$transaction(
      async (tx) => {
        const freshPayment = await tx.payment.findUnique({
          where: { id, hospitalId },
          include: { invoice: true },
        })
        if (!freshPayment || freshPayment.status !== 'COMPLETED') {
          throw new Error('REFUND_NOT_ELIGIBLE')
        }
        if (freshPayment.refundAmount && Number(freshPayment.refundAmount) > 0) {
          throw new Error('ALREADY_REFUNDED')
        }

        await tx.payment.update({
          where: { id, hospitalId },
          data: {
            status: 'REFUNDED',
            refundAmount,
            refundDate: new Date(),
            refundReason,
          },
        })

        const newPaidAmount = Math.max(
          0,
          Math.round((Number(freshPayment.invoice.paidAmount) - refundAmount) * 100) / 100
        )
        const newBalanceAmount = Math.max(
          0,
          Math.round((Number(freshPayment.invoice.totalAmount) - newPaidAmount) * 100) / 100
        )

        let newStatus = freshPayment.invoice.status
        if (newPaidAmount <= 0) {
          newStatus = 'REFUNDED'
        } else if (newBalanceAmount > 0) {
          newStatus = 'PARTIALLY_PAID'
        }

        await tx.invoice.update({
          where: { id: freshPayment.invoiceId },
          data: {
            paidAmount: newPaidAmount,
            balanceAmount: newBalanceAmount,
            status: newStatus,
          },
        })
      },
      { isolationLevel: 'Serializable' }
    )

    // Return updated payment with invoice
    const updatedPayment = await prisma.payment.findUnique({
      where: { id, hospitalId },
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNo: true,
            totalAmount: true,
            paidAmount: true,
            balanceAmount: true,
            status: true,
            patient: {
              select: {
                id: true,
                patientId: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
    })

    return NextResponse.json({
      message: 'Refund processed successfully',
      payment: updatedPayment,
    })
  } catch (error: any) {
    if (error?.message === 'REFUND_NOT_ELIGIBLE') {
      return NextResponse.json(
        { error: await translateError('Can only refund completed payments') },
        { status: 400 }
      )
    }
    if (error?.message === 'ALREADY_REFUNDED') {
      return NextResponse.json(
        { error: await translateError('Payment has already been refunded') },
        { status: 400 }
      )
    }
    logger.error({ err: error }, 'Error processing refund:')
    return NextResponse.json(
      { error: await translateError('Failed to process refund') },
      { status: 500 }
    )
  }
}
