import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { rooms } from '@/lib/db/schema';
import { eq, or } from 'drizzle-orm';

const SyncPayloadSchema = z.object({
  mode: z.enum(['modeA', 'modeB', 'modeC', 'modeD']),
  youtubeVideoId: z.string().max(32).optional(),
  b2VideoUrl: z.string().url().max(2048).optional(),
  b2VideoTitle: z.string().max(255).optional(),
  externalUrl: z.string().max(2048).optional(),
  externalEmbed: z.boolean().optional(),
  isPlaying: z.boolean(),
  position: z.number().min(0).max(86400),
  rate: z.number().min(0.25).max(4),
  senderId: z.string().max(128).optional(),
});

export interface RoomSyncRecord {
  mode: 'modeA' | 'modeB' | 'modeC' | 'modeD';
  youtubeVideoId?: string;
  b2VideoUrl?: string;
  b2VideoTitle?: string;
  externalUrl?: string;
  externalEmbed?: boolean;
  isPlaying: boolean;
  position: number;
  rate: number;
  updatedAt: number;
  senderId?: string;
}

// Fast in-memory store for instant sync + fallback for demo rooms, synced to DB when room exists
const syncMemoryStore = new Map<string, RoomSyncRecord>();

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: roomId } = await params;
  const cached = syncMemoryStore.get(roomId);
  if (cached) {
    return NextResponse.json({ sync: cached, serverNow: Date.now() });
  }

  try {
    const [room] = await db
      .select({ settings: rooms.settings })
      .from(rooms)
      .where(or(eq(rooms.id, roomId), eq(rooms.slug, roomId)))
      .limit(1);

    const settings = (room?.settings ?? {}) as Record<string, unknown>;
    if (settings.playbackSync && typeof settings.playbackSync === 'object') {
      const record = settings.playbackSync as RoomSyncRecord;
      syncMemoryStore.set(roomId, record);
      return NextResponse.json({ sync: record, serverNow: Date.now() });
    }
  } catch {
    // Fallback gracefully
  }

  return NextResponse.json({ sync: null, serverNow: Date.now() });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: roomId } = await params;
  const json = await req.json().catch(() => null);
  const parsed = SyncPayloadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid sync payload' }, { status: 400 });
  }

  const record: RoomSyncRecord = {
    ...parsed.data,
    updatedAt: Date.now(),
  };
  syncMemoryStore.set(roomId, record);

  try {
    const [existing] = await db
      .select({ id: rooms.id, settings: rooms.settings })
      .from(rooms)
      .where(or(eq(rooms.id, roomId), eq(rooms.slug, roomId)))
      .limit(1);

    if (existing) {
      const nextSettings = {
        ...((existing.settings ?? {}) as Record<string, unknown>),
        playbackSync: record,
      };
      await db
        .update(rooms)
        .set({ settings: nextSettings, updatedAt: new Date() })
        .where(eq(rooms.id, existing.id));
    }
  } catch {
    // In-memory sync still succeeds for demo/ephemeral rooms
  }

  return NextResponse.json({ sync: record, serverNow: Date.now() });
}
