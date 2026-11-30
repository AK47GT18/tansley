import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { rooms, roomMembers } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { randomBytes } from 'crypto';

const createRoomSchema = z.object({
  name: z.string().min(1).max(128),
  description: z.string().max(500).optional(),
  visibility: z.enum(['public', 'private', 'invite_only']).default('invite_only'),
  settings: z.object({
    bufferingPolicy: z.enum(['local', 'room_wide', 'configurable']).default('local'),
    controlPolicy: z.enum(['host_only', 'everyone', 'host_sets']).default('host_sets'),
  }).default({
    bufferingPolicy: 'local',
    controlPolicy: 'host_sets',
  }),
});

// POST /api/v1/rooms — Create a room
export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { name, description, visibility, settings } = parsed.data;
  const roomId = randomBytes(8).toString('hex');
  const slug = randomBytes(4).toString('hex');

  const [room] = await db.insert(rooms).values({
    id: roomId,
    slug,
    hostId: session.user.id,
    name,
    description,
    visibility,
    settings,
    status: 'waiting',
  }).returning();

  // Add creator as host member
  await db.insert(roomMembers).values({
    id: randomBytes(8).toString('hex'),
    roomId: room.id,
    userId: session.user.id,
    role: 'host',
    status: 'active',
  });

  return NextResponse.json({ room }, { status: 201 });
}

// GET /api/v1/rooms (list user's rooms)
export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const memberRooms = await db
    .select({ room: rooms, role: roomMembers.role })
    .from(roomMembers)
    .innerJoin(rooms, eq(rooms.id, roomMembers.roomId))
    .where(eq(roomMembers.userId, session.user.id));

  return NextResponse.json({ rooms: memberRooms });
}
