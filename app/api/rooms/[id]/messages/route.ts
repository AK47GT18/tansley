import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { rooms } from '@/lib/db/schema';
import { eq, or } from 'drizzle-orm';

const MessageSchema = z.object({
  id: z.string().min(1).max(128),
  sender: z.string().min(1).max(64),
  text: z.string().min(1).max(2000),
  time: z.string().max(32),
  isHost: z.boolean().optional(),
});

export interface RoomChatMessage {
  id: string;
  sender: string;
  text: string;
  time: string;
  isHost?: boolean;
  createdAt: number;
}

// Fast in-memory store for instant message delivery + fallback for ephemeral/demo rooms
const chatMemoryStore = new Map<string, RoomChatMessage[]>();
const MAX_MESSAGES_PER_ROOM = 100;

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: roomId } = await params;
  const cached = chatMemoryStore.get(roomId);
  if (cached) {
    return NextResponse.json({ messages: cached });
  }

  try {
    const [room] = await db
      .select({ settings: rooms.settings })
      .from(rooms)
      .where(or(eq(rooms.id, roomId), eq(rooms.slug, roomId)))
      .limit(1);

    const settings = (room?.settings ?? {}) as Record<string, unknown>;
    if (Array.isArray(settings.chatHistory)) {
      const history = settings.chatHistory as RoomChatMessage[];
      chatMemoryStore.set(roomId, history);
      return NextResponse.json({ messages: history });
    }
  } catch {
    // Fallback gracefully
  }

  return NextResponse.json({ messages: [] });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: roomId } = await params;
  const json = await req.json().catch(() => null);
  const parsed = MessageSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid message payload' }, { status: 400 });
  }

  const record: RoomChatMessage = {
    id: parsed.data.id,
    sender: parsed.data.sender,
    text: parsed.data.text,
    time: parsed.data.time,
    isHost: Boolean(parsed.data.isHost),
    createdAt: Date.now(),
  };

  const existing = chatMemoryStore.get(roomId) ?? [];
  if (!existing.some((m) => m.id === record.id)) {
    const updated = [...existing, record].slice(-MAX_MESSAGES_PER_ROOM);
    chatMemoryStore.set(roomId, updated);

    try {
      const [room] = await db
        .select({ id: rooms.id, settings: rooms.settings })
        .from(rooms)
        .where(or(eq(rooms.id, roomId), eq(rooms.slug, roomId)))
        .limit(1);

      if (room) {
        const nextSettings = {
          ...((room.settings ?? {}) as Record<string, unknown>),
          chatHistory: updated,
        };
        await db
          .update(rooms)
          .set({ settings: nextSettings, updatedAt: new Date() })
          .where(eq(rooms.id, room.id));
      }
    } catch {
      // In-memory store still succeeds for ephemeral/demo rooms
    }
  }

  return NextResponse.json({ message: record });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: roomId } = await params;
  const messageId = req.nextUrl.searchParams.get('messageId');
  if (!messageId) {
    return NextResponse.json({ error: 'Missing messageId' }, { status: 400 });
  }

  const existing = chatMemoryStore.get(roomId) ?? [];
  const updated = existing.filter((m) => m.id !== messageId);
  chatMemoryStore.set(roomId, updated);

  try {
    const [room] = await db
      .select({ id: rooms.id, settings: rooms.settings })
      .from(rooms)
      .where(or(eq(rooms.id, roomId), eq(rooms.slug, roomId)))
      .limit(1);

    if (room) {
      const settings = (room.settings ?? {}) as Record<string, unknown>;
      const dbHistory = Array.isArray(settings.chatHistory) ? (settings.chatHistory as RoomChatMessage[]) : [];
      const nextHistory = dbHistory.filter((m) => m.id !== messageId);
      chatMemoryStore.set(roomId, nextHistory);
      await db
        .update(rooms)
        .set({
          settings: { ...settings, chatHistory: nextHistory },
          updatedAt: new Date(),
        })
        .where(eq(rooms.id, room.id));
    }
  } catch {
    // In-memory store still updated
  }

  return NextResponse.json({ ok: true, deletedId: messageId });
}
