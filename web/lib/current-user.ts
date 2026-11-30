import { headers } from 'next/headers'
import { eq } from 'drizzle-orm'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure'

export const GUEST_USER_ID = 'local-guest'

export type AppUser = { id: string; name: string; email: string }

export async function ensureGuestUser() {
  if (!process.env.DATABASE_URL) return
  await ensureSchema()
  const [existing] = await db.select().from(user).where(eq(user.id, GUEST_USER_ID)).limit(1)
  if (existing) return
  await db.insert(user).values({
    id: GUEST_USER_ID,
    name: 'Guest',
    email: 'guest@local.atelier',
    emailVerified: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  }).onConflictDoNothing()
}

export async function currentUser(): Promise<AppUser | null> {
  if (!process.env.DATABASE_URL) return { id: GUEST_USER_ID, name: 'Guest', email: 'guest@local.atelier' }
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (session?.user) {
      return { id: session.user.id, name: session.user.name, email: session.user.email }
    }
  } catch {
    // Fall through to guest while auth is optional.
  }
  await ensureGuestUser()
  return { id: GUEST_USER_ID, name: 'Guest', email: 'guest@local.atelier' }
}

/** Always returns a usable local identity. Sign-in is optional for now. */
export async function requireUser(): Promise<AppUser> {
  const user = await currentUser()
  return user ?? { id: GUEST_USER_ID, name: 'Guest', email: 'guest@local.atelier' }
}
