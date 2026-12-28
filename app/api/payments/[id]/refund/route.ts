import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { getGateway } from '@/lib/payment-gateways'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

// POST - Process refund for a payment
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId, session } = await requireAuthAndRole(['ADMIN', 'ACCOUNTANT'])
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
    const parsedRefund = Number(refundAmount)

    // Validate refund amount (finite positive number, rounded to integer paise)
    const refundPaise = Math.round(parsedRefund * 100)
    if (!Number.isFinite(parsedRefund) || refundPaise <= 0) {
      return NextResponse.json(
        { error: await translateError('Valid refund amount is required') },
        { status: 400 }
      )
    }
    const normalizedRefundAmount = refundPaise / 100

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

    const paymentAmountPaise = Math.round(Number(existingPayment.amount) * 100)
    const prevRefundedPaise = Math.round(Number(existingPayment.refundAmount ?? 0) * 100)

    if (prevRefundedPaise >= paymentAmountPaise) {
      return NextResponse.json(
        { error: await translateError('Payment has already been refunded') },
        { status: 400 }
      )
    }

    // Check if refund amount (including any previous partial refunds) exceeds payment amount
    if (prevRefundedPaise + refundPaise > paymentAmountPaise) {
      return NextResponse.json(
        {
          error: await translateError(
            'Refund amount ({refund}) exceeds payment amount ({amount})',
            {
              refund: normalizedRefundAmount,
              amount: String((paymentAmountPaise - prevRefundedPaise) / 100),
            }
          ),
        },
        { status: 400 }
      )
    }

    // Step 1: Reserve refund atomically BEFORE calling any external gateway
    // so concurrent requests can never double-refund at the gateway.
    const reservedSnapshot = await prisma.$transaction(
      async (tx) => {
        const freshPayment = await tx.payment.findUnique({
          where: { id, hospitalId },
          include: { invoice: true },
        })
        if (!freshPayment || freshPayment.status !== 'COMPLETED') {
          throw new Error('REFUND_NOT_ELIGIBLE')
        }
        const freshAmountPaise = Math.round(Number(freshPayment.amount) * 100)
        const freshPrevRefundPaise = Math.round(Number(freshPayment.refundAmount ?? 0) * 100)
        if (freshPrevRefundPaise >= freshAmountPaise) {
          throw new Error('ALREADY_REFUNDED')
        }
        if (freshPrevRefundPaise + refundPaise > freshAmountPaise) {
          throw new Error('REFUND_EXCEEDS_REMAINING')
        }
        const totalRefundPaise = freshPrevRefundPaise + refundPaise
        const isFullRefund = totalRefundPaise >= freshAmountPaise

        await tx.payment.update({
          where: { id, hospitalId },
          data: {
            status: isFullRefund ? 'REFUNDED' : 'COMPLETED',
            refundAmount: totalRefundPaise / 100,
            refundDate: new Date(),
            refundReason,
          },
        })

        // For non-gateway payments, update the invoice in the same transaction.
        if (!freshPayment.gateway || !freshPayment.gatewayPaymentId) {
          const invoicePaidPaise = Math.round(Number(freshPayment.invoice.paidAmount) * 100)
          const invoiceTotalPaise = Math.round(Number(freshPayment.invoice.totalAmount) * 100)
          const newPaidPaise = Math.max(0, invoicePaidPaise - refundPaise)
          const newBalancePaise = Math.max(0, invoiceTotalPaise - newPaidPaise)

          let newStatus = freshPayment.invoice.status
          if (newPaidPaise <= 0) {
            newStatus = 'REFUNDED'
          } else if (newBalancePaise > 0) {
            newStatus = 'PARTIALLY_PAID'
          }

          await tx.invoice.update({
            where: { id: freshPayment.invoiceId },
            data: {
              paidAmount: newPaidPaise / 100,
              balanceAmount: newBalancePaise / 100,
              status: newStatus,
            },
          })
        }

        return {
          invoiceId: freshPayment.invoiceId,
          gateway: freshPayment.gateway,
          gatewayPaymentId: freshPayment.gatewayPaymentId,
          prevRefundAmount: freshPayment.refundAmount,
          prevRefundDate: freshPayment.refundDate,
          prevRefundReason: freshPayment.refundReason,
        }
      },
      { isolationLevel: 'Serializable' }
    )

    // Step 2: Online payments — call the gateway with our DB reservation held.
    // On failure, roll back the reservation so the payment can be retried cleanly.
    if (reservedSnapshot.gateway && reservedSnapshot.gatewayPaymentId) {
      const rollbackReservation = async () => {
        try {
          await prisma.payment.update({
            where: { id, hospitalId },
            data: {
              status: 'COMPLETED',
              refundAmount: reservedSnapshot.prevRefundAmount,
              refundDate: reservedSnapshot.prevRefundDate,
              refundReason: reservedSnapshot.prevRefundReason,
            },
          })
        } catch (rollbackErr) {
          logger.error({ err: rollbackErr, paymentId: id }, 'Failed to rollback refund reservation')
        }
      }

      const gw = await getGateway(hospitalId)
      if (!gw) {
        await rollbackReservation()
        return NextResponse.json(
          { error: await translateError('Payment gateway is not configured') },
          { status: 400 }
        )
      }
      try {
        const refundResult = await gw.gateway.initiateRefund({
          paymentId: reservedSnapshot.gatewayPaymentId,
          amount: normalizedRefundAmount,
          reason: refundReason || 'Clinic refund',
        })
        if (!refundResult.success) {
          await rollbackReservation()
          return NextResponse.json(
            { error: await translateError('Gateway refund failed') },
            { status: 502 }
          )
        }
      } catch (gatewayErr) {
        await rollbackReservation()
        logger.error({ err: gatewayErr }, 'Gateway refund request failed')
        return NextResponse.json(
          { error: await translateError('Gateway refund failed') },
          { status: 502 }
        )
      }

      // Step 3: Gateway succeeded — apply invoice ledger adjustment atomically.
      await prisma.$transaction(
        async (tx) => {
          const freshInvoice = await tx.invoice.findUnique({
            where: { id: reservedSnapshot.invoiceId },
          })
          if (!freshInvoice) return
          const invoicePaidPaise = Math.round(Number(freshInvoice.paidAmount) * 100)
          const invoiceTotalPaise = Math.round(Number(freshInvoice.totalAmount) * 100)
          const newPaidPaise = Math.max(0, invoicePaidPaise - refundPaise)
          const newBalancePaise = Math.max(0, invoiceTotalPaise - newPaidPaise)

          let newStatus = freshInvoice.status
          if (newPaidPaise <= 0) {
            newStatus = 'REFUNDED'
          } else if (newBalancePaise > 0) {
            newStatus = 'PARTIALLY_PAID'
          }

          await tx.invoice.update({
            where: { id: freshInvoice.id },
            data: {
              paidAmount: newPaidPaise / 100,
              balanceAmount: newBalancePaise / 100,
              status: newStatus,
            },
          })
        },
        { isolationLevel: 'Serializable' }
      )
    }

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
    if (error?.message === 'REFUND_EXCEEDS_REMAINING') {
      return NextResponse.json(
        { error: await translateError('Refund amount exceeds remaining refundable balance') },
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
