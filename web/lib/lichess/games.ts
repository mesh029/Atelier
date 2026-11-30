import { rekeyTree, treeFromPgn } from '@atelier/chess'
import { and, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { importedGames, lessons, lichessLinks } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure'
import { createLessonFromTree } from '@/lib/books/store'

type NdGame = {
  id?: string
  createdAt?: number
  status?: string
  winner?: string
  opening?: { eco?: string; name?: string }
  players?: { white?: { user?: { name?: string } }; black?: { user?: { name?: string } } }
  pgn?: string
}

export async function getLichessLink(userId: string) {
  await ensureSchema()
  const [row] = await db.select().from(lichessLinks).where(eq(lichessLinks.userId, userId)).limit(1)
  return row ?? null
}

export async function saveLichessLink(userId: string, username: string, accessToken?: string | null) {
  await ensureSchema()
  const clean = username.trim().replace(/^@/, '')
  if (!/^[A-Za-z0-9_-]{2,30}$/.test(clean)) throw new Error('That Lichess username looks invalid.')
  await db.insert(lichessLinks).values({
    userId,
    username: clean,
    accessToken: accessToken?.trim() || null,
    updatedAt: new Date(),
  }).onConflictDoUpdate({
    target: lichessLinks.userId,
    set: { username: clean, accessToken: accessToken?.trim() || null, updatedAt: new Date() },
  })
  return clean
}

export async function listImportedGames(userId: string) {
  await ensureSchema()
  return db.select().from(importedGames).where(eq(importedGames.userId, userId)).orderBy(desc(importedGames.createdAt))
}

export async function importPgnGame(input: {
  userId: string
  pgn: string
  source?: string
  externalId?: string | null
  opening?: string | null
  eco?: string | null
  result?: string | null
  playedAt?: Date | null
}) {
  await ensureSchema()
  const tree = rekeyTree(treeFromPgn(input.pgn))
  const title = tree.title || 'Imported game'
  const fromLichess = (input.source || '').toLowerCase() === 'lichess'
  const white = /\[White "([^"]+)"\]/.exec(input.pgn)?.[1]
  const black = /\[Black "([^"]+)"\]/.exec(input.pgn)?.[1]
  const gameTitle = white && black ? `${white} vs ${black}` : title
  const lessonId = await createLessonFromTree({
    userId: input.userId,
    title: gameTitle,
    subtitle: fromLichess
      ? `LICHESS · ${input.opening || tree.subtitle || 'Recent game'}`
      : (input.opening || tree.subtitle || 'IMPORTED GAME'),
    copy: fromLichess
      ? `Source: Lichess. Opening: ${input.opening || 'unknown'}.`
      : (input.opening ? `Opening: ${input.opening}` : 'Imported for study beside the board.'),
    takeaway: 'Step the game, mark plans, and compare with your book lessons.',
    tree,
  })
  const id = crypto.randomUUID()
  await db.insert(importedGames).values({
    id,
    userId: input.userId,
    lessonId,
    source: input.source || 'pgn',
    externalId: input.externalId ?? null,
    title: gameTitle,
    opening: input.opening ?? tree.subtitle ?? null,
    eco: input.eco ?? null,
    result: input.result ?? null,
    playedAt: input.playedAt ?? null,
    pgn: input.pgn,
  })
  return { id, lessonId, title }
}

export async function importFenPosition(userId: string, fen: string, title = 'Custom position') {
  const { createTree, validateFen, rekeyTree } = await import('@atelier/chess')
  const valid = validateFen(fen)
  if (!valid) throw new Error('That FEN is not legal.')
  const tree = rekeyTree(createTree(title, 'CUSTOM FEN', valid))
  const lessonId = await createLessonFromTree({
    userId,
    title,
    subtitle: 'CUSTOM POSITION',
    copy: 'A single position ready for annotation and middlegame plans.',
    takeaway: 'Mark the key squares, then ask for a plan.',
    tree,
  })
  return { lessonId }
}

export async function syncLichessGames(userId: string, max = 20) {
  const link = await getLichessLink(userId)
  if (!link) throw new Error('Link a Lichess username first.')
  const headers: Record<string, string> = {
    Accept: 'application/x-ndjson',
    'User-Agent': 'AtelierChess/0.1 (study)',
  }
  if (link.accessToken) headers.Authorization = `Bearer ${link.accessToken}`
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(link.username)}?max=${Math.min(50, Math.max(1, max))}&pgnInJson=true&opening=true&moves=true&tags=true`
  const response = await fetch(url, { headers })
  if (!response.ok) throw new Error('Lichess could not export those games. Check the username or token.')
  const text = await response.text()
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean)
  let imported = 0
  for (const line of lines) {
    const game = JSON.parse(line) as NdGame
    if (!game.pgn || !game.id) continue
    const existing = await db.select().from(importedGames).where(and(eq(importedGames.userId, userId), eq(importedGames.externalId, game.id))).limit(1)
    if (existing.length) continue
    const white = game.players?.white?.user?.name ?? 'White'
    const black = game.players?.black?.user?.name ?? 'Black'
    await importPgnGame({
      userId,
      pgn: game.pgn,
      source: 'lichess',
      externalId: game.id,
      opening: game.opening?.name ?? null,
      eco: game.opening?.eco ?? null,
      result: game.winner ? `${game.winner} wins` : game.status ?? null,
      playedAt: game.createdAt ? new Date(game.createdAt) : null,
    })
    imported += 1
    void white
    void black
  }
  return { imported, username: link.username }
}

export async function recommendFromOpenings(userId: string) {
  await ensureSchema()
  const games = await listImportedGames(userId)
  const counts = new Map<string, number>()
  for (const game of games) {
    const key = game.opening || game.eco || 'Unknown'
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  const lessonRows = await db.select().from(lessons).where(eq(lessons.userId, userId))
  const matches = top.flatMap(([opening]) => {
    const needle = opening.toLowerCase()
    return lessonRows
      .filter((lesson) => lesson.title.toLowerCase().includes(needle.split(':')[0] ?? needle) || lesson.subtitle.toLowerCase().includes(needle) || lesson.copy.toLowerCase().includes(needle))
      .slice(0, 2)
      .map((lesson) => ({ opening, lessonId: lesson.id, title: lesson.title }))
  })
  return { openings: top.map(([opening, count]) => ({ opening, count })), matches }
}
