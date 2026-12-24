import { NextRequest, NextResponse } from 'next/server'
import { requireAuthAndRole } from '@/lib/api-helpers'
import prisma from '@/lib/prisma'
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

// GET - Fetch all categories
export async function GET(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])

  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const categories = await prisma.inventoryCategory.findMany({
      where: { hospitalId },
      include: {
        _count: {
          select: {
            items: true,
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    })

    // Transform the response to match expected format
    const categoriesWithCount = categories.map((category) => ({
      ...category,
      item_count: category._count.items,
    }))

    return NextResponse.json({
      success: true,
      data: categoriesWithCount,
    })
  } catch (error: any) {
    logger.error({ err: error }, 'Error fetching categories:')
    return NextResponse.json(
      { error: await translateError('Failed to fetch categories') },
      { status: 500 }
    )
  }
}

// POST - Create a new inventory category
export async function POST(request: NextRequest) {
  const { error, hospitalId } = await requireAuthAndRole(['ADMIN'])
  if (error || !hospitalId) {
    return (
      error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 })
    )
  }

  try {
    const body = await request.json()
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const description = typeof body?.description === 'string' ? body.description.trim() || null : null
    if (!name) {
      return NextResponse.json(
        { error: await translateError('Category name is required') },
        { status: 400 }
      )
    }

    const existing = await prisma.inventoryCategory.findFirst({
      where: { hospitalId, name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    })
    if (existing) {
      return NextResponse.json(
        { error: await translateError('A category with this name already exists') },
        { status: 409 }
      )
    }

    const category = await prisma.inventoryCategory.create({
      data: { hospitalId, name, description },
    })

    return NextResponse.json({ success: true, data: category }, { status: 201 })
  } catch (error: any) {
    logger.error({ err: error }, 'Error creating category:')
    return NextResponse.json(
      { error: await translateError('Failed to create category') },
      { status: 500 }
    )
  }
}
