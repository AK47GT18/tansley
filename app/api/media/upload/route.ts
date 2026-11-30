import { auth } from '@/lib/auth';
import { deleteObject, ensureBucketCors, getDownloadUrl, getUploadUrl, mediaStorageKey, uploadObject } from '@/lib/storage/b2';
import { db } from '@/lib/db';
import { mediaAssets } from '@/lib/db/schema';
import { and, desc, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'crypto';

/** Set once per server process — avoids repeated PutBucketCors API calls */
let corsEnsured = false;

const ALLOWED_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-matroska',
];
const MAX_SIZE_BYTES = 4 * 1024 * 1024 * 1024; // 4 GB

const uploadSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().refine(
    (t) => ALLOWED_MIME_TYPES.includes(t),
    { message: 'Unsupported file type. Use MP4, WebM, MOV, or MKV.' },
  ),
  sizeBytes: z.number().int().positive().max(MAX_SIZE_BYTES),
  title: z.string().min(1).max(255),
});

export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return NextResponse.json({ assets: [] }, { status: 200 });
  }

  const rows = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.ownerId, session.user.id))
    .orderBy(desc(mediaAssets.createdAt))
    .limit(10);

  const assets = await Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      title: row.title,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      playbackUrl: row.storageKey ? await getDownloadUrl(row.storageKey, 7200) : null,
    })),
  );

  return NextResponse.json({ assets });
}

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return NextResponse.json({ error: 'Please sign in to upload to Backblaze B2.' }, { status: 401 });
  }

  // Auto-configure CORS once per process so browsers can PUT directly to B2
  if (!corsEnsured) {
    try {
      const origin = req.headers.get('origin') ?? '*';
      await ensureBucketCors(origin);
      corsEnsured = true;
    } catch (err) {
      // Non-fatal — direct PUT will fall back to server proxy
      console.warn('[B2] Failed to set bucket CORS:', err);
    }
  }

  const body = await req.json().catch(() => null);
  const parsed = uploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { filename, contentType, sizeBytes, title } = parsed.data;
  const assetId = randomUUID();
  const storageKey = mediaStorageKey(session.user.id, assetId, filename);

  await db.insert(mediaAssets).values({
    id: assetId,
    ownerId: session.user.id,
    title,
    sourceType: 'hosted',
    storageKey,
    mimeType: contentType,
    sizeBytes,
    status: 'ready',
  });

  const uploadUrl = await getUploadUrl(storageKey, contentType, 3600);
  const playbackUrl = await getDownloadUrl(storageKey, 7200);

  return NextResponse.json({ assetId, uploadUrl, playbackUrl, storageKey });
}

/** Server-proxied PUT fallback when B2 bucket CORS is not configured for direct browser PUT */
export async function PUT(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const key = req.nextUrl.searchParams.get('key');
  const contentType = req.nextUrl.searchParams.get('type') || 'video/mp4';

  if (!key || !key.startsWith(`media/${session.user.id}/`)) {
    return NextResponse.json({ error: 'Invalid storage key' }, { status: 403 });
  }
  if (!ALLOWED_MIME_TYPES.includes(contentType)) {
    return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
  }

  const arrayBuffer = await req.arrayBuffer();
  if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > 50 * 1024 * 1024) {
    return NextResponse.json({ error: 'File too large for server proxy upload' }, { status: 413 });
  }

  await uploadObject(key, new Uint8Array(arrayBuffer), contentType);
  return NextResponse.json({ ok: true });
}

/** Delete a media asset — removes from B2 storage and DB. Only the owner may delete. */
export async function DELETE(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Missing asset id' }, { status: 400 });
  }

  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(and(eq(mediaAssets.id, id), eq(mediaAssets.ownerId, session.user.id)))
    .limit(1);

  if (!asset) {
    return NextResponse.json({ error: 'Not found or not yours' }, { status: 404 });
  }

  if (asset.storageKey) {
    try {
      await deleteObject(asset.storageKey);
    } catch (err) {
      console.warn('[B2] Failed to delete object from storage:', err);
      // Proceed to remove DB record even if storage deletion fails
    }
  }

  await db.delete(mediaAssets).where(eq(mediaAssets.id, id));

  return NextResponse.json({ success: true });
}
