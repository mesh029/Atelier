import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { books, jobs, researchCache } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure'
import { extractBook } from '@/lib/books/extract'
import { explainPosition, middlegameIdeas } from '@/lib/research/explain'
import { cacheIdentity, evaluateFen, fetchExplorer } from '@/lib/research/sources'
import type { EngineReport } from '@atelier/chess'
import type { ExplorerSummary } from '@/lib/research/sources'

const DAY = 24 * 60 * 60 * 1000

export async function enqueue(userId: string, kind: string, payload: Record<string, string | number | boolean>) {
  await ensureSchema()
  const id = crypto.randomUUID()
  await db.insert(jobs).values({ id, userId, kind, payload, status: 'queued', error: null, createdAt: new Date(), updatedAt: new Date() })
  return id
}

export async function processNextJob() {
  await ensureSchema()
  if (!process.env.DATABASE_URL) return false
  const [job] = await db.select().from(jobs).where(eq(jobs.status, 'queued')).limit(1)
  if (!job) return false
  const claimed = await db.update(jobs).set({ status: 'running', updatedAt: new Date() }).where(and(eq(jobs.id, job.id), eq(jobs.status, 'queued'))).returning({ id: jobs.id })
  if (!claimed.length) return false
  try {
    const payload = job.payload as { bookId?: string; pageFrom?: number | string; pageTo?: number | string; maxPages?: number | string; forceOcr?: boolean | string }
    if (job.kind === 'extract-book' && payload.bookId) {
      await extractBook(payload.bookId, job.userId, {
        pageFrom: payload.pageFrom != null ? Number(payload.pageFrom) : undefined,
        pageTo: payload.pageTo != null ? Number(payload.pageTo) : undefined,
        maxPages: payload.maxPages != null ? Number(payload.maxPages) : undefined,
        forceOcr: payload.forceOcr === true || payload.forceOcr === 'true',
      })
    }
    await db.update(jobs).set({ status: 'done', updatedAt: new Date(), error: null }).where(eq(jobs.id, job.id))
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Extraction failed.'
    await db.update(jobs).set({ status: 'failed', error: message, updatedAt: new Date() }).where(eq(jobs.id, job.id))
    const payload = job.payload as { bookId?: string }
    if (payload.bookId) await db.update(books).set({ status: 'failed', error: message, updatedAt: new Date() }).where(eq(books.id, payload.bookId))
  }
  return true
}

const emptyExplorer: ExplorerSummary = { opening: null, eco: null, white: 0, draws: 0, black: 0, moves: [], games: [] }

/** Masters explorer must work even when Postgres/Aiven cache is down or slow. */
export async function positionResearch(fen: string, force = false) {
  const key = cacheIdentity(fen)
  let cached: { explorer: unknown; engine: unknown; explanation: string | null; expiresAt: Date } | null = null

  if (process.env.DATABASE_URL) {
    try {
      await ensureSchema()
      const [row] = await db.select().from(researchCache).where(eq(researchCache.fenKey, key)).limit(1)
      cached = row ?? null
    } catch {
      cached = null
    }
  }

  if (
    !force
    && cached
    && cached.expiresAt.getTime() > Date.now()
    && cached.explorer
    && cached.engine
  ) {
    return {
      explorer: cached.explorer as ExplorerSummary,
      engine: cached.engine as EngineReport,
      explanation: cached.explanation ?? '',
    }
  }

  const [explorer, engine] = await Promise.all([
    fetchExplorer(fen).catch(() => (cached?.explorer as ExplorerSummary | undefined) ?? null),
    evaluateFen(fen),
  ])

  if (process.env.DATABASE_URL) {
    try {
      const expiresAt = new Date(Date.now() + DAY)
      await db.insert(researchCache).values({
        fenKey: key,
        explorer: explorer ?? null,
        engine,
        explanation: cached?.explanation ?? null,
        expiresAt,
      }).onConflictDoUpdate({
        target: researchCache.fenKey,
        set: { explorer: explorer ?? null, engine, expiresAt },
      })
    } catch {
      // Cache write is best-effort — never fail the masters lookup.
    }
  }

  return {
    explorer: (explorer ?? emptyExplorer) as ExplorerSummary,
    engine,
    explanation: cached?.explanation ?? '',
  }
}

export async function storeExplanation(fen: string, userId: string, sans: string[]) {
  const research = await positionResearch(fen)
  const note = await explainPosition({ userId, fen, sans, explorer: research.explorer, engine: research.engine })
  if (note.text) {
    await db.update(researchCache).set({ explanation: note.text }).where(eq(researchCache.fenKey, cacheIdentity(fen)))
  }
  return { ...research, explanation: note.text || research.explanation, unavailable: note.unavailable, quota: note.quota }
}

export async function storeMiddlegameIdeas(input: {
  fen: string
  userId: string
  sans: string[]
  opening?: string
  event?: string
  candidates?: string[]
}) {
  const research = await positionResearch(input.fen)
  const note = await middlegameIdeas({
    userId: input.userId,
    fen: input.fen,
    sans: input.sans,
    opening: input.opening || research.explorer.opening || undefined,
    event: input.event,
    candidates: input.candidates ?? [],
    explorer: research.explorer,
    engine: research.engine,
  })
  return {
    ...research,
    middlegame: note.text,
    ideas: note.ideas,
    sources: note.sources,
    unavailable: note.unavailable,
    quota: note.quota,
  }
}
