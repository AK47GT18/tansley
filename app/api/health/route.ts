import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sql } from 'drizzle-orm';

export async function GET(_req: NextRequest) {
  try {
    // Test DB connection
    await db.execute(sql`SELECT 1`);

    return NextResponse.json({
      status: 'ok',
      services: {
        database: 'connected',
        app: 'running',
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        services: { database: 'failed' },
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 503 },
    );
  }
}
