import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as dotenv from 'dotenv';
import * as schema from './schema';

if (!process.env.DATABASE_URL) {
  dotenv.config({ path: '.env.local' });
  dotenv.config();
}

const connectionString =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/postgres';

// Use postgres client with prepare: false to remain compatible with Neon/Supabase Transaction pooler (PgBouncer)
const client = postgres(connectionString, {
  prepare: false,
  max: 10,
  idle_timeout: 120, // Keep connection pool warm for 2 minutes to eliminate TLS handshake latency
  connect_timeout: 15,
  max_lifetime: 1800, // 30 minutes
});

export const db = drizzle(client, { schema });
export type Database = typeof db;
export { schema };
