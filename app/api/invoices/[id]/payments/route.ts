import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { generatePaymentNo } from '@/lib/billing-utils'
import { PaymentMethod } from '@/lib/generated/prisma/enums'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { clinicIdWhere } from '@/lib/tenant-queries'
import { toDateColumn } from '@/lib/date-column'
import { MONEY_ROLES } from '@/lib/roles'

// GET - Get payments for an invoice
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId } = await requireAuthAndRole([...MONEY_ROLES])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params

    // Check if invoice exists
    const invoice = await prisma.invoice.findUnique({
      where: clinicIdWhere(id, hospitalId),
      select: {
        id: true,
        invoiceNo: true,
        totalAmount: true,
        paidAmount: true,
        balanceAmount: true,
      },
    })

    if (!invoice) {
      return NextResponse.json(
        { error: await translateError('Invoice not found') },
        { status: 404 }
      )
    }

    const payments = await prisma.payment.findMany({
      where: { invoiceId: id, hospitalId },
      orderBy: {
        paymentDate: 'desc',
      },
    })

    return NextResponse.json({
      invoice,
      payments,
    })
  } catch (error) {
    logger.error({ err: error }, 'Error fetching payments:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch payments') },
      { status: 500 }
    )
  }
}

// POST - Record a payment for an invoice
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId, session } = await requireAuthAndRole([...MONEY_ROLES])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    if (!session?.user?.role || !(MONEY_ROLES as readonly string[]).includes(session.user.role)) {
      return NextResponse.json(
        { error: await translateError("You don't have permission to record payments") },
        { status: 403 }
      )
    }

    const { id } = await params
    const body = await request.json()

    const {
      amount,
      paymentMethod,
      paymentDate = new Date(),
      transactionId,
      bankName,
      chequeNumber,
      chequeDate,
      upiId,
      notes,
    } = body

    // Validate required fields
    if (!amount || amount <= 0) {
      return NextResponse.json(
        { error: await translateError('Valid payment amount is required') },
        { status: 400 }
      )
    }

    if (!paymentMethod) {
      return NextResponse.json(
        { error: await translateError('Payment method is required') },
        { status: 400 }
      )
    }

    const idempotencyKey =
      request.headers.get('idempotency-key')?.trim() ||
      (typeof transactionId === 'string' && transactionId.trim() ? transactionId.trim() : null)

    const txResult = await prisma.$transaction(
      async (tx) => {
        const freshInvoice = await tx.invoice.findUnique({
          where: clinicIdWhere(id, hospitalId),
        })

        if (!freshInvoice) {
          return { status: 404 as const, error: await translateError('Invoice not found') }
        }

        if (idempotencyKey) {
          const existingPayment = await tx.payment.findFirst({
            where: {
              invoiceId: id,
              hospitalId,
              transactionId: idempotencyKey,
              status: 'COMPLETED',
            },
          })
          if (existingPayment) {
            const existingInv = await tx.invoice.findUnique({
              where: clinicIdWhere(id, hospitalId),
              include: {
                patient: { select: { id: true, patientId: true, firstName: true, lastName: true } },
                payments: { orderBy: { paymentDate: 'desc' } },
              },
            })
            return { status: 200 as const, payment: existingPayment, invoice: existingInv }
          }
        }

        if (
          freshInvoice.status === 'DRAFT' ||
          freshInvoice.status === 'CANCELLED' ||
          freshInvoice.status === 'REFUNDED'
        ) {
          return {
            status: 400 as const,
            error: await translateError(
              freshInvoice.status === 'DRAFT'
                ? 'Issue the draft invoice before recording a payment'
                : 'Cannot add payment to a cancelled or refunded invoice'
            ),
          }
        }

        if (freshInvoice.status === 'PAID') {
          return {
            status: 400 as const,
            error: await translateError('Invoice is already fully paid'),
          }
        }

        const numericAmount = Number(amount)
        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
          return {
            status: 400 as const,
            error: await translateError('Payment amount must be a positive number'),
          }
        }
        const amountPaise = Math.round(numericAmount * 100)
        const freshBalancePaise = Math.round(Number(freshInvoice.balanceAmount) * 100)
        if (amountPaise > freshBalancePaise) {
          return {
            status: 400 as const,
            error: await translateError('Payment amount ({amount}) exceeds balance ({balance})', {
              amount: numericAmount,
              balance: Number(freshInvoice.balanceAmount),
            }),
          }
        }

        const paymentNo = await generatePaymentNo(tx)

        const createdPayment = await tx.payment.create({
          data: {
            hospitalId,
            paymentNo,
            invoiceId: id,
            amount,
            paymentMethod: paymentMethod as PaymentMethod,
            paymentDate: new Date(paymentDate),
            status: 'COMPLETED',
            transactionId: idempotencyKey || transactionId || null,
            bankName,
            chequeNumber,
            chequeDate: chequeDate ? new Date(chequeDate) : null,
            upiId,
            notes,
          },
        })

        const paidPaise = Math.round(Number(freshInvoice.paidAmount) * 100) + amountPaise
        const totalPaise = Math.round(Number(freshInvoice.totalAmount) * 100)
        const newPaidAmount = paidPaise / 100
        const newBalanceAmount = Math.max(0, totalPaise - paidPaise) / 100

        let newStatus:
          | 'DRAFT'
          | 'PENDING'
          | 'PARTIALLY_PAID'
          | 'PAID'
          | 'OVERDUE'
          | 'CANCELLED'
          | 'REFUNDED' = freshInvoice.status
        if (newBalanceAmount <= 0) {
          newStatus = 'PAID'
        } else if (newPaidAmount > 0) {
          newStatus = 'PARTIALLY_PAID'
        }

        const updatedInv = await tx.invoice.update({
          where: clinicIdWhere(id, hospitalId),
          data: {
            paidAmount: newPaidAmount,
            balanceAmount: newBalanceAmount,
            status: newStatus,
          },
          include: {
            patient: {
              select: {
                id: true,
                patientId: true,
                firstName: true,
                lastName: true,
              },
            },
            payments: {
              orderBy: {
                paymentDate: 'desc',
              },
            },
          },
        })

        // A settled bill ends today's chair visit so the next patient can sit.
        if (newStatus === 'PAID' && updatedInv.patient?.id) {
          await tx.appointment.updateMany({
            where: {
              hospitalId,
              patientId: updatedInv.patient.id,
              scheduledDate: toDateColumn(),
              status: { in: ['CHECKED_IN', 'IN_PROGRESS'] },
            },
            data: {
              status: 'COMPLETED',
              checkedOutAt: new Date(),
            },
          })
        }

        return { status: 201 as const, payment: createdPayment, invoice: updatedInv }
      },
      { isolationLevel: 'Serializable' }
    )

    if ('error' in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status })
    }

    const { payment, invoice: updatedInvoice } = txResult

    return NextResponse.json(
      {
        payment,
        invoice: updatedInvoice,
      },
      { status: txResult.status }
    )
  } catch (error) {
    logger.error({ err: error }, 'Error recording payment:')
    return NextResponse.json(
      { error: await translateError('Failed to record payment') },
      { status: 500 }
    )
  }
}
