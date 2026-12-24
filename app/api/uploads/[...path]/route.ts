import { NextRequest, NextResponse } from 'next/server';
import { requireAuthAndRole } from '@/lib/api-helpers';
import { getStorage, keyBelongsToHospital, StorageNotFoundError, toStorageKey } from '@/lib/storage';
import { logger } from '@/lib/logger'
import { translateError } from '@/lib/i18n/api-messages'

const INLINE_SAFE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
])

// GET /api/uploads/[...path] - Serve uploaded files
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { error, hospitalId, user } = await requireAuthAndRole();

  if (error || !hospitalId || !user) {
    return error || NextResponse.json({ error: await translateError('Unauthorized') }, { status: 401 });
  }

  try {
    const { path: pathSegments } = await params;
    const requested = pathSegments.join('/');

    // Multi-tenant isolation: runs before storage lookup to prevent cross-clinic
    // existence oracles and path traversal.
    if (!keyBelongsToHospital(requested, hospitalId)) {
      return NextResponse.json(
        { error: await translateError('Access denied') },
        { status: 403 }
      );
    }

    // Prefix-level RBAC: staff HR files are admin-only (or self); patient docs
    // are restricted to clinic desk/clinical roles.
    const section = pathSegments[1];
    if (section === 'staff' && user.role !== 'ADMIN' && pathSegments[2] !== user.staffId) {
      return NextResponse.json(
        { error: await translateError('Access denied') },
        { status: 403 }
      );
    }
    if (
      (section === 'documents' || section === 'patients') &&
      !['ADMIN', 'DOCTOR', 'NURSE', 'DENTAL_ASSISTANT', 'HYGIENIST', 'RECEPTIONIST'].includes(user.role)
    ) {
      return NextResponse.json(
        { error: await translateError('Access denied') },
        { status: 403 }
      );
    }

    const object = await getStorage().get(toStorageKey(requested));
    const safeInline = INLINE_SAFE_TYPES.has(object.contentType);

    return new NextResponse(new Uint8Array(object.body), {
      headers: {
        'Content-Type': safeInline ? object.contentType : 'application/octet-stream',
        'Content-Length': String(object.size),
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "sandbox; default-src 'none'",
        'Content-Disposition': safeInline ? 'inline' : 'attachment',
      },
    });
  } catch (error: any) {
    if (error instanceof StorageNotFoundError) {
      return NextResponse.json(
        { error: await translateError('File not found') },
        { status: 404 }
      );
    }
    logger.error({ err: error }, 'Error serving file:');
    return NextResponse.json(
      { error: await translateError('Failed to serve file') },
      { status: 500 }
    );
  }
}
