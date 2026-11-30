import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://neondb_owner:dummy@localhost:5432/neondb';

const sql = neon(connectionString);
export const db = drizzle(sql, { schema });
export type DB = typeof db;
