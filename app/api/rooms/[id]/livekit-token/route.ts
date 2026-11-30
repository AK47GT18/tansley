import { auth } from '@/lib/auth';
import { generateLivekitToken, livekitRoomName } from '@/lib/livekit/server';
import { db } from '@/lib/db';
import { roomMembers, rooms } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: roomId } = await params;

  // Verify membership
  const [member] = await db
    .select()
    .from(roomMembers)
    .where(
      and(
        eq(roomMembers.roomId, roomId),
        eq(roomMembers.userId, session.user.id),
        eq(roomMembers.status, 'active'),
      ),
    )
    .limit(1);

  if (!member) {
    return NextResponse.json({ error: 'Not a room member' }, { status: 403 });
  }

  const isHost = member.role === 'host' || member.role === 'co_host';
  const lkRoom = livekitRoomName(roomId);

  const token = await generateLivekitToken({
    roomName: lkRoom,
    participantIdentity: session.user.id,
    participantName: session.user.name ?? session.user.email,
    canPublish: isHost,
    canSubscribe: true,
    canPublishData: true,
  });

  return NextResponse.json({
    token,
    url: process.env.LIVEKIT_URL,
    roomName: lkRoom,
  });
}
