import { auth } from '@/lib/auth';
import { getDownloadUrl, getUploadUrl, mediaStorageKey, uploadObject } from '@/lib/storage/b2';
import { db } from '@/lib/db';
import { mediaAssets } from '@/lib/db/schema';
import { desc, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'crypto';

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
