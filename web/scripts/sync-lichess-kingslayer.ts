import { readFileSync } from 'node:fs'
import path from 'node:path'
function loadEnv() {
  try {
    for (const line of readFileSync(path.join(process.cwd(), '.env'), 'utf8').split('\n')) {
      const t = line.trim(); if (!t || t.startsWith('#')) continue
      const eq = t.indexOf('='); if (eq <= 0) continue
      const k = t.slice(0, eq).trim(); let v = t.slice(eq + 1).trim()
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
      if (!(k in process.env)) process.env[k] = v
    }
  } catch {}
}
async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'
  const { ensureSchema } = await import('../lib/db/ensure')
  const { GUEST_USER_ID, ensureGuestUser } = await import('../lib/current-user')
  const { saveLichessLink, syncLichessGames, recommendFromOpenings, listImportedGames } = await import('../lib/lichess/games')
  await ensureSchema()
  await ensureGuestUser()
  const username = await saveLichessLink(GUEST_USER_ID, 'king_slayer101')
  const result = await syncLichessGames(GUEST_USER_ID, 25)
  const recs = await recommendFromOpenings(GUEST_USER_ID)
  const games = await listImportedGames(GUEST_USER_ID)
  console.log(JSON.stringify({ linkedUsername: username, ...result, openings: recs.openings.slice(0, 8), gameCount: games.length, recent: games.slice(0, 8).map(g => ({ title: g.title, opening: g.opening })) }, null, 2))
}
main().catch((e) => { console.error(e); process.exit(1) })
