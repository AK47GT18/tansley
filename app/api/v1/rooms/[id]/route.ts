import { auth } from '@/lib/auth';
import { db } from '@/lib/db';
import { rooms } from '@/lib/db/schema';
import { and, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';

/**
 * DELETE /api/v1/rooms/[id]
 * Deletes a room owned by the authenticated user.
 * roomMembers cascade-delete via FK constraint in schema.
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'Missing room id' }, { status: 400 });
  }

  const [deleted] = await db
    .delete(rooms)
    .where(and(eq(rooms.id, id), eq(rooms.hostId, session.user.id)))
    .returning({ id: rooms.id });

  if (!deleted) {
    return NextResponse.json(
      { error: 'Room not found or you are not the host' },
      { status: 404 },
    );
  }

  return NextResponse.json({ success: true });
}
