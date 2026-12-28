import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuthAndRole } from '@/lib/api-helpers'
import { generateInvoiceNo, calculateInvoiceTotals, gstConfig } from '@/lib/billing-utils'
import { DiscountType, InvoiceStatus, Prisma } from '@/lib/generated/prisma/client'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'
import { MONEY_ROLES } from '@/lib/roles'

// GET - List invoices with filters
export async function GET(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole([...MONEY_ROLES])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10') || 10))
    const search = searchParams.get('search') || ''
    const status = searchParams.get('status') || ''
    const patientId = searchParams.get('patientId') || ''
    const dateFrom = searchParams.get('dateFrom') || ''
    const dateTo = searchParams.get('dateTo') || ''
    const paymentMethod = searchParams.get('paymentMethod') || ''
    const overdue = searchParams.get('overdue') === 'true'

    const skip = (page - 1) * limit

    // Build where clause
    const where: any = { hospitalId }

    if (search) {
      where.OR = [
        { invoiceNo: { contains: search } },
        { patient: { firstName: { contains: search } } },
        { patient: { lastName: { contains: search } } },
        { patient: { patientId: { contains: search } } },
        { patient: { phone: { contains: search } } },
      ]
    }

    if (status) {
      where.status = status
    }

    if (patientId) {
      where.patientId = patientId
    }

    if (dateFrom || dateTo) {
      where.createdAt = {}
      if (dateFrom) {
        where.createdAt.gte = new Date(dateFrom)
      }
      if (dateTo) {
        const endDate = new Date(dateTo)
        endDate.setHours(23, 59, 59, 999)
        where.createdAt.lte = endDate
      }
    }

    if (overdue) {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      where.dueDate = { lt: today }
      where.status = { in: ['PENDING', 'PARTIALLY_PAID'] }
    }

    // If filtering by payment method, we need to join with payments
    if (paymentMethod) {
      where.payments = {
        some: {
          paymentMethod: paymentMethod,
        },
      }
    }

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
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
            select: {
              id: true,
              paymentNo: true,
              amount: true,
              paymentMethod: true,
              paymentDate: true,
              status: true,
            },
            orderBy: {
              paymentDate: 'desc',
            },
          },
          insuranceClaim: {
            select: {
              id: true,
              claimNumber: true,
              status: true,
              approvedAmount: true,
            },
          },
          _count: {
            select: {
              payments: true,
              items: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        skip,
        take: limit,
      }),
      prisma.invoice.count({ where }),
    ])

    return NextResponse.json({
      invoices,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    logger.error({ err: error }, 'Error fetching invoices:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch invoices') },
      { status: 500 }
    )
  }
}

// POST - Create new invoice
export async function POST(request: NextRequest) {
  const { error, hospitalId, session } = await requireAuthAndRole([...MONEY_ROLES])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    if (!session?.user?.role || !(MONEY_ROLES as readonly string[]).includes(session.user.role)) {
      return NextResponse.json(
        { error: await translateError("You don't have permission to create invoices") },
        { status: 403 }
      )
    }

    const body = await request.json()
    const {
      patientId,
      items,
      discountType = 'FIXED',
      discountValue = 0,
      cgstRate = gstConfig.cgstRate,
      sgstRate = gstConfig.sgstRate,
      dueDate,
      notes,
      termsAndConditions,
      paymentTermDays = 0,
      status = 'DRAFT',
    } = body

    if (status !== 'DRAFT' && status !== 'PENDING') {
      return NextResponse.json(
        {
          error: await translateError(
            'New invoices must be DRAFT or PENDING. Record payments separately.'
          ),
        },
        { status: 400 }
      )
    }

    // Validate required fields
    if (!patientId) {
      return NextResponse.json(
        { error: await translateError('Patient is required') },
        { status: 400 }
      )
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: await translateError('At least one item is required') },
        { status: 400 }
      )
    }

    const numericDiscount = Number(discountValue)
    const numericCgstRate = Number(cgstRate)
    const numericSgstRate = Number(sgstRate)

    if (!Number.isFinite(numericDiscount) || numericDiscount < 0) {
      return NextResponse.json(
        { error: await translateError('Discount cannot be negative') },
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

    if (discountType === 'PERCENTAGE' && numericDiscount > 100) {
      return NextResponse.json(
        { error: await translateError('Percentage discount cannot exceed 100%') },
        { status: 400 }
      )
    }

    for (const item of items) {
      const qty = Number(item?.quantity)
      const price = Number(item?.unitPrice)
      if (!item?.description || !String(item.description).trim() || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price < 0) {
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
    if (discountType === 'FIXED' && Math.round(numericDiscount * 100) > rawSubtotalPaise) {
      return NextResponse.json(
        { error: await translateError('Discount cannot exceed invoice subtotal') },
        { status: 400 }
      )
    }

    // Check if patient exists
    const patient = await prisma.patient.findUnique({
      where: { id: patientId, hospitalId },
    })
    if (!patient) {
      return NextResponse.json(
        { error: await translateError('Patient not found') },
        { status: 404 }
      )
    }

    // Verify every treatmentId belongs to this clinic so invoices cannot link cross-tenant records.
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

    // Tax provider is driven by the clinic's country; place-of-supply (the
    // patient's region vs the clinic's) decides India's intra/inter-state split.
    const hospital = await prisma.hospital.findUnique({
      where: { id: hospitalId },
      select: { country: true, state: true },
    })

    // Calculate totals
    const calculatedTotals = calculateInvoiceTotals(
      items.map((item: any) => ({
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        taxable: item.taxable !== false,
      })),
      discountType as DiscountType,
      numericDiscount,
      numericCgstRate,
      numericSgstRate,
      {
        country: hospital?.country,
        placeOfSupply: patient.state ?? hospital?.state ?? undefined,
        clinicRegion: hospital?.state ?? undefined,
      }
    )

    // Generate invoice number
    const invoiceNo = await generateInvoiceNo(prisma, 'INV', hospitalId)

    // Calculate due date
    const invoiceDate = new Date()
    let calculatedDueDate: Date | null = null
    if (dueDate) {
      calculatedDueDate = new Date(dueDate)
    } else if (paymentTermDays > 0) {
      calculatedDueDate = new Date(invoiceDate)
      calculatedDueDate.setDate(calculatedDueDate.getDate() + paymentTermDays)
    }

    // Create invoice with items
    const invoice = await prisma.invoice.create({
      data: {
        hospitalId,
        invoiceNo,
        patientId,
        dueDate: calculatedDueDate,
        subtotal: calculatedTotals.subtotal,
        discountType: discountType as DiscountType,
        discountValue: numericDiscount,
        discountAmount: calculatedTotals.discountAmount,
        taxableAmount: calculatedTotals.taxableAmount,
        cgstRate: numericCgstRate,
        cgstAmount: calculatedTotals.cgstAmount,
        sgstRate: numericSgstRate,
        sgstAmount: calculatedTotals.sgstAmount,
        taxComponents: calculatedTotals.taxComponents as unknown as Prisma.InputJsonValue,
        taxAmount: calculatedTotals.taxAmount,
        totalAmount: calculatedTotals.totalAmount,
        paidAmount: 0,
        balanceAmount: calculatedTotals.totalAmount,
        status: status as InvoiceStatus,
        notes,
        termsAndConditions,
        items: {
          create: items.map((item: any) => {
            const qty = Number(item.quantity)
            const unitPricePaise = Math.round(Number(item.unitPrice) * 100)
            return {
              treatmentId: item.treatmentId || null,
              description: String(item.description).trim(),
              quantity: qty,
              unitPrice: unitPricePaise / 100,
              amount: Math.round(qty * unitPricePaise) / 100,
              taxable: item.taxable !== false,
              sacCode: item.sacCode || null,
            }
          }),
        },
      },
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
      },
    })

    return NextResponse.json(invoice, { status: 201 })
  } catch (error) {
    logger.error({ err: error }, 'Error creating invoice:')
    return NextResponse.json(
      { error: await translateError('Failed to create invoice') },
      { status: 500 }
    )
  }
}
