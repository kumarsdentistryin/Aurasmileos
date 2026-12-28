import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { calculateInvoiceTotals } from '@/lib/billing-utils'
import { DiscountType, InvoiceStatus } from '@/lib/generated/prisma/enums'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { clinicIdWhere } from '@/lib/tenant-queries'
import { MONEY_ROLES } from '@/lib/roles'

// GET - Get single invoice with full details
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, hospitalId } = await requireAuthAndRole([...MONEY_ROLES])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { id } = await params

    const invoice = await prisma.invoice.findUnique({
      where: clinicIdWhere(id, hospitalId),
      include: {
        patient: {
          select: {
            id: true,
            patientId: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true,
            address: true,
            city: true,
            state: true,
            pincode: true,
          },
        },
        items: {
          include: {
            treatment: {
              select: {
                id: true,
                treatmentNo: true,
                toothNumbers: true,
                procedure: {
                  select: {
                    id: true,
                    name: true,
                    code: true,
                    category: true,
                  },
                },
                doctor: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                  },
                },
              },
            },
          },
        },
        payments: {
          orderBy: {
            paymentDate: 'desc',
          },
        },
        insuranceClaim: true,
      },
    })

    if (!invoice) {
      return NextResponse.json(
        { error: await translateError('Invoice not found') },
        { status: 404 }
      )
    }

    return NextResponse.json(invoice)
  } catch (error) {
    logger.error({ err: error }, 'Error fetching invoice:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch invoice') },
      { status: 500 }
    )
  }
}

// PUT - Update invoice
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
        { error: await translateError("You don't have permission to update invoices") },
        { status: 403 }
      )
    }

    const { id } = await params
    const body = await request.json()

    // Check if invoice exists
    const existingInvoice = await prisma.invoice.findUnique({
      where: clinicIdWhere(id, hospitalId),
      include: {
        payments: true,
        patient: { select: { state: true } },
      },
    })

    if (!existingInvoice) {
      return NextResponse.json(
        { error: await translateError('Invoice not found') },
        { status: 404 }
      )
    }

    // Clinic country/region for the tax provider + place-of-supply split.
    const hospital = await prisma.hospital.findUnique({
      where: { id: hospitalId },
      select: { country: true, state: true },
    })

    // Don't allow editing paid or refunded invoices
    if (existingInvoice.status === 'PAID' || existingInvoice.status === 'REFUNDED') {
      return NextResponse.json(
        { error: await translateError('Cannot edit a paid or refunded invoice') },
        { status: 400 }
      )
    }

    // Issued invoices cannot have line items/amounts edited; only DRAFTs are editable
    if (existingInvoice.status !== 'DRAFT' && body.items) {
      return NextResponse.json(
        { error: await translateError('Only draft invoices can be edited; void and reissue instead') },
        { status: 400 }
      )
    }

    if (body.status === 'PAID' || body.status === 'PARTIALLY_PAID') {
      return NextResponse.json(
        {
          error: await translateError(
            'Cannot mark invoice as PAID directly; record a payment instead'
          ),
        },
        { status: 400 }
      )
    }

    const {
      items,
      discountType,
      discountValue,
      cgstRate = existingInvoice.cgstRate,
      sgstRate = existingInvoice.sgstRate,
      dueDate,
      notes,
      termsAndConditions,
      status,
    } = body

    let updateData: any = {
      notes,
      termsAndConditions,
    }

    // Update due date if provided
    if (dueDate !== undefined) {
      updateData.dueDate = dueDate ? new Date(dueDate) : null
    }

    // Validate status transition BEFORE mutating items so an invalid transition
    // never leaves the invoice with wiped line items.
    if (status) {
      const validTransitions: Record<InvoiceStatus, InvoiceStatus[]> = {
        DRAFT: ['PENDING', 'CANCELLED'],
        PENDING: ['PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED'],
        PARTIALLY_PAID: ['PAID', 'OVERDUE', 'CANCELLED'],
        PAID: ['REFUNDED'],
        OVERDUE: ['PARTIALLY_PAID', 'PAID', 'CANCELLED'],
        CANCELLED: [],
        REFUNDED: [],
      }

      const allowedStatuses = validTransitions[existingInvoice.status]
      if (allowedStatuses && allowedStatuses.includes(status)) {
        updateData.status = status
      } else if (status !== existingInvoice.status) {
        return NextResponse.json(
          {
            error: await translateError('Cannot transition from {from} to {to}', {
              from: existingInvoice.status,
              to: status,
            }),
          },
          { status: 400 }
        )
      }
    }

    // Recalculate totals if items are being updated
    let validatedItems: any[] | null = null
    if (items !== undefined) {
      if (!Array.isArray(items) || items.length === 0) {
        return NextResponse.json(
          { error: await translateError('At least one item is required') },
          { status: 400 }
        )
      }

      const numericDiscount = Number(
        discountValue !== undefined ? discountValue : existingInvoice.discountValue
      )
      const numericCgstRate = Number(cgstRate)
      const numericSgstRate = Number(sgstRate)
      const effectiveDiscountType = (discountType || existingInvoice.discountType) as DiscountType

      if (!Number.isFinite(numericDiscount) || numericDiscount < 0) {
        return NextResponse.json(
          { error: await translateError('Discount cannot be negative') },
          { status: 400 }
        )
      }
      if (effectiveDiscountType === 'PERCENTAGE' && numericDiscount > 100) {
        return NextResponse.json(
          { error: await translateError('Percentage discount cannot exceed 100%') },
          { status: 400 }
        )
      }
      if (
        !Number.isFinite(numericCgstRate) ||
        !Number.isFinite(numericSgstRate) ||
        numericCgstRate < 0 ||
        numericSgstRate < 0 ||
        numericCgstRate > 100 ||
        numericSgstRate > 100
      ) {
        return NextResponse.json(
          { error: await translateError('Tax rates must be between 0 and 100') },
          { status: 400 }
        )
      }

      for (const item of items) {
        const qty = Number(item?.quantity)
        const price = Number(item?.unitPrice)
        if (
          !item?.description ||
          !String(item.description).trim() ||
          !Number.isFinite(qty) ||
          qty <= 0 ||
          !Number.isFinite(price) ||
          price < 0
        ) {
          return NextResponse.json(
            {
              error: await translateError(
                'Invalid item data. Description, quantity (>0), and unit price (>=0) are required'
              ),
            },
            { status: 400 }
          )
        }
      }

      const rawSubtotalPaise = items.reduce(
        (sum: number, item: { quantity: number; unitPrice: number }) =>
          sum + Math.round(Number(item.quantity) * Math.round(Number(item.unitPrice) * 100)),
        0
      )
      if (effectiveDiscountType === 'FIXED' && Math.round(numericDiscount * 100) > rawSubtotalPaise) {
        return NextResponse.json(
          { error: await translateError('Discount cannot exceed invoice subtotal') },
          { status: 400 }
        )
      }

      // Every treatment id on an item must belong to this clinic. Otherwise a
      // caller could link their invoice to another hospital's treatment.
      const rawTreatmentIds: unknown[] = items.map((item: any) => item.treatmentId)
      const itemTreatmentIds = Array.from(
        new Set(
          rawTreatmentIds.filter(
            (value): value is string => typeof value === 'string' && value.length > 0
          )
        )
      )
      if (itemTreatmentIds.length > 0) {
        const owned = await prisma.treatment.findMany({
          where: { id: { in: itemTreatmentIds }, hospitalId },
          select: { id: true },
        })
        if (owned.length !== itemTreatmentIds.length) {
          return NextResponse.json(
            { error: await translateError('Treatment not found for this clinic') },
            { status: 400 }
          )
        }
      }

      const calculatedTotals = calculateInvoiceTotals(
        items.map((item: any) => ({
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          taxable: item.taxable !== false,
        })),
        effectiveDiscountType,
        numericDiscount,
        numericCgstRate,
        numericSgstRate,
        {
          country: hospital?.country,
          placeOfSupply: existingInvoice.patient?.state ?? hospital?.state ?? undefined,
          clinicRegion: hospital?.state ?? undefined,
        }
      )

      const newTotalPaise = Math.round(calculatedTotals.totalAmount * 100)
      const paidPaise = Math.round(Number(existingInvoice.paidAmount) * 100)

      updateData = {
        ...updateData,
        subtotal: calculatedTotals.subtotal,
        discountType: effectiveDiscountType,
        discountValue: numericDiscount,
        discountAmount: calculatedTotals.discountAmount,
        taxableAmount: calculatedTotals.taxableAmount,
        cgstRate: numericCgstRate,
        cgstAmount: calculatedTotals.cgstAmount,
        sgstRate: numericSgstRate,
        sgstAmount: calculatedTotals.sgstAmount,
        taxComponents: calculatedTotals.taxComponents,
        taxAmount: calculatedTotals.taxAmount,
        totalAmount: calculatedTotals.totalAmount,
        balanceAmount: Math.max(0, newTotalPaise - paidPaise) / 100,
      }

      validatedItems = items.map((item: any) => {
        const qty = Number(item.quantity)
        const unitPricePaise = Math.round(Number(item.unitPrice) * 100)
        return {
          invoiceId: id,
          treatmentId: item.treatmentId || null,
          description: String(item.description).trim(),
          quantity: qty,
          unitPrice: unitPricePaise / 100,
          amount: Math.round(qty * unitPricePaise) / 100,
          taxable: item.taxable !== false,
          sacCode: item.sacCode || null,
        }
      })
    }

    const invoice = await prisma.$transaction(async (tx) => {
      if (validatedItems) {
        await tx.invoiceItem.deleteMany({
          where: { invoiceId: id },
        })
        await tx.invoiceItem.createMany({
          data: validatedItems,
        })
      }

      return tx.invoice.update({
        where: clinicIdWhere(id, hospitalId),
        data: updateData,
        include: {
          patient: {
            select: {
              id: true,
              patientId: true,
              firstName: true,
              lastName: true,
              phone: true,
              email: true,
            },
          },
          items: {
            include: {
              treatment: {
                select: {
                  id: true,
                  treatmentNo: true,
                  procedure: {
                    select: {
                      name: true,
                      code: true,
                    },
                  },
                },
              },
            },
          },
          payments: {
            orderBy: {
              paymentDate: 'desc',
            },
          },
        },
      })
    })

    return NextResponse.json(invoice)
  } catch (error) {
    logger.error({ err: error }, 'Error updating invoice:')
    return NextResponse.json(
      { error: await translateError('Failed to update invoice') },
      { status: 500 }
    )
  }
}

// DELETE - Delete/Cancel invoice
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error, hospitalId, session } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    // Check if user has permission
    if (!['ADMIN'].includes(session.user.role)) {
      return NextResponse.json(
        { error: await translateError("You don't have permission to delete invoices") },
        { status: 403 }
      )
    }

    const { id } = await params

    // Check if invoice exists
    const existingInvoice = await prisma.invoice.findUnique({
      where: clinicIdWhere(id, hospitalId),
      include: {
        payments: true,
      },
    })

    if (!existingInvoice) {
      return NextResponse.json(
        { error: await translateError('Invoice not found') },
        { status: 404 }
      )
    }

    // If there are any completed or refunded payments, don't delete - just cancel
    const historicalPayments = existingInvoice.payments.filter(
      (p) => p.status === 'COMPLETED' || p.status === 'REFUNDED'
    )

    if (historicalPayments.length > 0) {
      // Cancel instead of delete
      const invoice = await prisma.invoice.update({
        where: clinicIdWhere(id, hospitalId),
        data: { status: 'CANCELLED' },
      })
      return NextResponse.json({
        message: 'Invoice cancelled (has payment history)',
        invoice,
      })
    }

    // If no payments, delete related rows and the invoice atomically scoped to the clinic.
    await prisma.$transaction(async (tx) => {
      await tx.invoiceItem.deleteMany({
        where: { invoiceId: id },
      })

      await tx.payment.deleteMany({
        where: { invoiceId: id, hospitalId },
      })

      await tx.invoice.delete({
        where: clinicIdWhere(id, hospitalId),
      })
    })

    return NextResponse.json({ message: 'Invoice deleted successfully' })
  } catch (error) {
    logger.error({ err: error }, 'Error deleting invoice:')
    return NextResponse.json(
      { error: await translateError('Failed to delete invoice') },
      { status: 500 }
    )
  }
}
