import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

function poolConfig(rawUrl: string | undefined) {
  if (!rawUrl) return { connectionString: rawUrl }
  const needsSsl = /sslmode=require|aivencloud\.com|neon\.tech|supabase\.co|ssl=true/i.test(rawUrl)
  if (!needsSsl) return { connectionString: rawUrl }
  // Managed Postgres (Aiven etc.): prefer explicit SSL + libpq-compat so
  // sslmode=require does not get upgraded to verify-full by node-pg.
  let connectionString = rawUrl
  if (!/uselibpqcompat=/i.test(connectionString)) {
    connectionString += (connectionString.includes('?') ? '&' : '?') + 'uselibpqcompat=true'
  }
  return {
    connectionString,
    ssl: { rejectUnauthorized: false },
    // Aiven free / small plans allow few connections — keep the pool tiny.
    max: 3,
    idleTimeoutMillis: 10_000,
  }
}

export const pool = new Pool(poolConfig(process.env.DATABASE_URL))
export const db = drizzle(pool, { schema })
