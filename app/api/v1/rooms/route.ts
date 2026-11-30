import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { rooms, roomMembers } from '@/lib/db/schema';
import { desc, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { randomBytes } from 'crypto';

const createRoomSchema = z.object({
  name: z.string().trim().min(1).max(128),
  description: z.string().trim().max(500).optional(),
  visibility: z.enum(['public', 'private', 'invite_only']).default('public'),
  settings: z
    .object({
      bufferingPolicy: z.enum(['local', 'room_wide', 'configurable']).default('local'),
      controlPolicy: z.enum(['host_only', 'everyone', 'host_sets']).default('host_sets'),
    })
    .default({
      bufferingPolicy: 'local',
      controlPolicy: 'host_sets',
    }),
});

// POST /api/v1/rooms — Create a public or private room
export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return NextResponse.json({ error: 'Please sign in to create a room.' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { name, description, visibility, settings } = parsed.data;
  const roomId = randomBytes(8).toString('hex');
  const slug = randomBytes(4).toString('hex');

  const [room] = await db
    .insert(rooms)
    .values({
      id: roomId,
      slug,
      hostId: session.user.id,
      name,
      description: description || null,
      visibility,
      settings,
      status: 'waiting',
    })
    .returning();

  await db.insert(roomMembers).values({
    id: randomBytes(8).toString('hex'),
    roomId: room.id,
    userId: session.user.id,
    role: 'host',
    status: 'active',
  });

  return NextResponse.json({ room }, { status: 201 });
}

// GET /api/v1/rooms — List public rooms (open to everyone) + user's own rooms (if signed in)
export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers }).catch(() => null);

  let publicRooms: (typeof rooms.$inferSelect)[] = [];
  try {
    publicRooms = await db
      .select()
      .from(rooms)
      .where(eq(rooms.visibility, 'public'))
      .orderBy(desc(rooms.createdAt))
      .limit(24);
  } catch {
    publicRooms = [];
  }

  let myRooms: Array<{ room: typeof rooms.$inferSelect; role: string }> = [];
  if (session) {
    try {
      myRooms = await db
        .select({ room: rooms, role: roomMembers.role })
        .from(roomMembers)
        .innerJoin(rooms, eq(rooms.id, roomMembers.roomId))
        .where(eq(roomMembers.userId, session.user.id))
        .orderBy(desc(rooms.createdAt));
    } catch {
      myRooms = [];
    }
  }

  return NextResponse.json({ publicRooms, myRooms });
}
