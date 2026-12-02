/**
 * Ensure EVERY MCO repertoire chapter has a paired illustrative sample game.
 * Titles: "Sample game — <chapter short>" so nothing is missed on the Games lane.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { and, eq, ilike } from 'drizzle-orm'

function loadEnv() {
  try {
    for (const line of readFileSync(path.join(process.cwd(), '.env'), 'utf8').split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqSign = trimmed.indexOf('=')
      if (eqSign <= 0) continue
      const key = trimmed.slice(0, eqSign).trim()
      let value = trimmed.slice(eqSign + 1).trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      }
      if (!(key in process.env)) process.env[key] = value
    }
  } catch { /* optional */ }
}

function chapterKey(title: string) {
  return title
    .replace(/\s*\(MCO.*?\)\s*/i, '')
    .replace(/\s*\(MCO Queen.?s Pawn family\)\s*/i, '')
    .replace(/\u2026/g, '...') // normalize unicode ellipsis
    .trim()
}

/** Resolve CHAPTER_GAMES entry with ellipsis / apostrophe normalization. */
function samplePgnForChapter(title: string): { key: string; pgn: string } | null {
  const key = chapterKey(title)
  const candidates = [
    key,
    key.replace(/\.\.\./g, '…'),
    key.replace(/'/g, '’'),
    key.replace(/’/g, "'"),
    key.replace(/…/g, '...'),
  ]
  for (const candidate of candidates) {
    const pgn = CHAPTER_GAMES[candidate]
    if (pgn) return { key: candidate, pgn }
  }
  // Fuzzy: any CHAPTER_GAMES key contained in the chapter key (or vice versa).
  const lower = key.toLowerCase()
  for (const [gameKey, pgn] of Object.entries(CHAPTER_GAMES)) {
    const gk = gameKey.toLowerCase().replace(/\u2026/g, '...')
    if (lower.includes(gk) || gk.includes(lower)) return { key: gameKey, pgn }
  }
  return null
}

/** Short every-ply illustrative PGN keyed by chapter title fragment. */
const CHAPTER_GAMES: Record<string, string> = {
  'Bird Opening repertoire': `[Event "Sample game — Bird Opening repertoire"]
[Opening "Bird Opening"]
1. f4 { Bird. } 1... d5 { Classical. } 2. Nf3 { Develop. } 2... Nf6 { Mirror. } 3. e3 { Solid. } 3... c5 { Chip. } 4. b3 { Fianchetto. } 4... Nc6 { Pressure. } 5. Bb5 { Pin. } 5... Bd7 { Break. } 6. Bb2 { Diagonal. } 6... e6 { Solid. } 7. O-O { Castle. } 7... Be7 { Develop. } 8. d3 { Clamp. } 8... O-O { Both safe — Bird middlegame plans begin. } *`,

  "Bird Opening — From's Gambit": `[Event "Sample game — Bird Opening — From's Gambit"]
[Opening "Bird Opening"]
1. f4 { Bird. } 1... e5 { From’s. } 2. fxe5 { Accept. } 2... d6 { Open. } 3. exd6 { Take. } 3... Bxd6 { Develop. } 4. Nf3 { Natural. } 4... g5 { Grab. } 5. d4 { Centre. } 5... g4 { Kick. } 6. Ne5 { Jump. } 6... Bxe5 { Trade. } 7. dxe5 { Recapture. } 7... Qxd1+ { Force. } 8. Kxd1 { Endgame — extra pawn themes. } *`,

  'Bird Opening — Sicilian-style': `[Event "Sample game — Bird Opening — Sicilian-style"]
[Opening "Bird Opening"]
1. f4 { Bird. } 1... c5 { Flank. } 2. Nf3 { Develop. } 2... Nc6 { Pressure. } 3. e3 { Solid. } 3... g6 { Fianchetto. } 4. Be2 { Quiet. } 4... Bg7 { Complete. } 5. O-O { Castle. } 5... d6 { Support. } 6. d3 { Clamp. } 6... e5 { Stake. } 7. Nc3 { Develop. } 7... Nge7 { Toward f5. } 8. a4 { Restrain — Bird vs ...c5 illustration. } *`,

  'London System repertoire': `[Event "Sample game — London System repertoire"]
[Opening "London System"]
1. d4 { Queen’s pawn. } 1... d5 { Classical. } 2. Nf3 { Develop. } 2... Nf6 { Mirror. } 3. Bf4 { London. } 3... c5 { Chip. } 4. e3 { Support. } 4... Nc6 { Pressure. } 5. c3 { Triangle. } 5... Qb6 { Hit b2. } 6. Qb3 { Mirror. } 6... c4 { Close. } 7. Qc2 { Dance. } 7... Bf5 { Tempo. } 8. Qc1 { Nest — London queen dance complete. } *`,

  "London System vs King's Indian": `[Event "Sample game — London System vs King's Indian"]
[Opening "London System"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. Nf3 { Develop. } 2... g6 { Fianchetto. } 3. Bf4 { London. } 3... Bg7 { Complete. } 4. e3 { Solid. } 4... O-O { Castle. } 5. Be2 { Quiet. } 5... d6 { Prepare. } 6. O-O { Castle. } 6... Nbd7 { Support. } 7. h3 { Nest. } 7... Qe8 { Prepare ...e5. } 8. c4 { Space. } 8... e5 { Break — meet calmly. } *`,

  "London System vs King’s Indian setups": `[Event "Sample game — London System vs King's Indian"]
[Opening "London System"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. Nf3 { Develop. } 2... g6 { Fianchetto. } 3. Bf4 { London. } 3... Bg7 { Complete. } 4. e3 { Solid. } 4... O-O { Castle. } 5. Be2 { Quiet. } 5... d6 { Prepare. } 6. O-O { Castle. } 6... Nbd7 { Support. } 7. h3 { Nest. } 7... Qe8 { Prepare ...e5. } 8. c4 { Space. } 8... e5 { Break — meet calmly. } *`,

  'London System vs …e6': `[Event "Sample game — London System vs …e6"]
[Opening "London System"]
1. d4 { Queen’s pawn. } 1... d5 { Classical. } 2. Nf3 { Develop. } 2... Nf6 { Mirror. } 3. Bf4 { London. } 3... e6 { Solid. } 4. e3 { Support. } 4... Bd6 { Challenge. } 5. Bg3 { Keep. } 5... O-O { Castle. } 6. Nbd2 { Develop. } 6... c5 { Chip. } 7. c3 { Triangle. } 7... Nc6 { Pressure. } 8. Bd3 { Classical London vs …e6. } *`,

  'London System vs ...e6': `[Event "Sample game — London System vs …e6"]
[Opening "London System"]
1. d4 { Queen’s pawn. } 1... d5 { Classical. } 2. Nf3 { Develop. } 2... Nf6 { Mirror. } 3. Bf4 { London. } 3... e6 { Solid. } 4. e3 { Support. } 4... Bd6 { Challenge. } 5. Bg3 { Keep. } 5... O-O { Castle. } 6. Nbd2 { Develop. } 6... c5 { Chip. } 7. c3 { Triangle. } 7... Nc6 { Pressure. } 8. Bd3 { Classical London vs …e6. } *`,

  'Italian Game repertoire': `[Event "Sample game — Italian Game repertoire"]
[Opening "Italian Game"]
1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nc6 { Defend. } 3. Bc4 { Italian. } 3... Bc5 { Giuoco. } 4. c3 { Prepare. } 4... Nf6 { Develop. } 5. d4 { Break. } 5... exd4 { Take. } 6. cxd4 { Recapture. } 6... Bb4+ { Check. } 7. Bd2 { Block. } 7... Bxd2+ { Trade. } 8. Nbxd2 { Develop. } 8... d5 { Challenge — open Italian middlegame. } *`,

  'Italian Game — Pianissimo': `[Event "Sample game — Italian Game — Pianissimo"]
[Opening "Italian Game"]
1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nc6 { Defend. } 3. Bc4 { Italian. } 3... Bc5 { Mirror. } 4. d3 { Pianissimo. } 4... Nf6 { Develop. } 5. O-O { Castle. } 5... d6 { Support. } 6. c3 { Nest. } 6... a6 { Nest. } 7. Bb3 { Keep. } 7... Ba7 { Tuck. } 8. Nbd2 { Walk. } 8... O-O { Castle. } 9. Re1 { Support. } 9... h6 { Soften. } 10. Nf1 { Continue. } 10... Be6 { Contest. } 11. Ng3 { Classic Pianissimo post. } *`,

  'Ruy Lopez repertoire': `[Event "Sample game — Ruy Lopez repertoire"]
[Opening "Ruy Lopez"]
1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nc6 { Defend. } 3. Bb5 { Ruy. } 3... a6 { Morphy. } 4. Ba4 { Keep. } 4... Nf6 { Develop. } 5. O-O { Castle. } 5... Be7 { Closed. } 6. Re1 { Support. } 6... b5 { Expand. } 7. Bb3 { Nest. } 7... d6 { Solid. } 8. c3 { Prepare. } 8... O-O { Castle. } 9. h3 { Soften. } 9... Na5 { Kick. } 10. Bc2 { Keep. } 10... c5 { Chip — Closed Spanish plan. } *`,

  'Ruy Lopez — Berlin sketch': `[Event "Sample game — Ruy Lopez — Berlin sketch"]
[Opening "Ruy Lopez"]
1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nc6 { Defend. } 3. Bb5 { Ruy. } 3... Nf6 { Berlin. } 4. O-O { Castle. } 4... Nxe4 { Take. } 5. d4 { Open. } 5... Nd6 { Regroup. } 6. Bxc6 { Structure. } 6... dxc6 { Recapture. } 7. dxe5 { Pawn. } 7... Nf5 { Active. } 8. Qxd8+ { Trade. } 8... Kxd8 { Berlin endgame shell. } *`,

  'Scotch Game repertoire': `[Event "Sample game — Scotch Game repertoire"]
[Opening "Scotch Game"]
1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nc6 { Defend. } 3. d4 { Scotch. } 3... exd4 { Take. } 4. Nxd4 { Recapture. } 4... Nf6 { Hit e4. } 5. Nxc6 { Structure. } 5... bxc6 { Recapture. } 6. e5 { Space. } 6... Qe7 { Pin ideas. } 7. Qe2 { Support. } 7... Nd5 { Outpost. } 8. c4 { Ask. } 8... Ba6 { Diagonal — Scotch race themes. } *`,

  'Scotch Game — Classical': `[Event "Sample game — Scotch Game — Classical"]
[Opening "Scotch Game"]
1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nc6 { Defend. } 3. d4 { Scotch. } 3... exd4 { Take. } 4. Nxd4 { Recapture. } 4... Bc5 { Classical. } 5. Nb3 { Tempo. } 5... Bb6 { Keep. } 6. Nc3 { Develop. } 6... Nf6 { Hit e4. } 7. Qe2 { Support. } 7... O-O { Castle. } 8. Be3 { Challenge. } 8... d6 { Solid. } 9. O-O-O { Race. } *`,

  'Petroff Defense repertoire': `[Event "Sample game — Petroff Defense repertoire"]
[Opening "Petroff Defense"]
1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nf6 { Petroff. } 3. Nxe5 { Take. } 3... d6 { Kick. } 4. Nf3 { Back. } 4... Nxe4 { Equalise. } 5. d4 { Space. } 5... d5 { Centre. } 6. Bd3 { Develop. } 6... Bd6 { Develop. } 7. O-O { Castle. } 7... O-O { Mirror. } 8. c4 { Chip. } 8... c6 { Solid Petroff shell. } *`,

  'Petroff Defense — Classical sketch': `[Event "Sample game — Petroff Defense — Classical sketch"]
[Opening "Petroff Defense"]
1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nf6 { Petroff. } 3. Nxe5 { Take. } 3... d6 { Kick. } 4. Nf3 { Back. } 4... Nxe4 { Equalise. } 5. Qe2 { Classical pin try. } 5... Qe7 { Break. } 6. d3 { Kick. } 6... Nf6 { Retreat. } 7. Bg5 { Pin. } 7... Qxe2+ { Trade. } 8. Bxe2 { Recapture. } 8... Be7 { Quiet shell. } *`,

  'Sicilian Defense repertoire': `[Event "Sample game — Sicilian Defense repertoire"]
[Opening "Sicilian Defense"]
1. e4 { Centre. } 1... c5 { Sicilian. } 2. Nf3 { Develop. } 2... d6 { Gateway. } 3. d4 { Open. } 3... cxd4 { Take. } 4. Nxd4 { Recapture. } 4... Nf6 { Develop. } 5. Nc3 { Develop. } 5... a6 { Najdorf. } 6. Be3 { English Attack. } 6... e5 { Space. } 7. Nb3 { Retreat. } 7... Be6 { Develop. } 8. f3 { Clamp. } 8... Be7 { Develop. } 9. Qd2 { Race setup. } 9... O-O { Castle into the race. } *`,

  'Sicilian Defense — Open skeleton': `[Event "Sample game — Sicilian Defense — Open skeleton"]
[Opening "Sicilian Defense"]
1. e4 { Centre. } 1... c5 { Sicilian. } 2. Nf3 { Develop. } 2... Nc6 { Develop. } 3. d4 { Open. } 3... cxd4 { Take. } 4. Nxd4 { Recapture. } 4... Nf6 { Develop. } 5. Nc3 { Develop. } 5... e6 { Scheveningen. } 6. Ndb5 { Jump. } 6... Bb4 { Pin. } 7. a3 { Ask. } 7... Bxc3+ { Trade. } 8. Nxc3 { Recapture. } 8... d5 { Central challenge. } *`,

  'Scandinavian Defense repertoire': `[Event "Sample game — Scandinavian Defense repertoire"]
[Opening "Scandinavian Defense"]
1. e4 { Centre. } 1... d5 { Scandinavian. } 2. exd5 { Take. } 2... Qxd5 { Classical. } 3. Nc3 { Tempo. } 3... Qa5 { Nest. } 4. d4 { Centre. } 4... Nf6 { Develop. } 5. Nf3 { Develop. } 5... Bg4 { Pin. } 6. h3 { Ask. } 6... Bh5 { Keep. } 7. g4 { Kick. } 7... Bg6 { Retreat. } 8. Ne5 { Jump. } 8... e6 { Solid. } 9. Bg2 { Develop. } 9... c6 { Nest — Classical Scandinavian shell. } *`,

  'Scandinavian Defense — Modern Variation': `[Event "Sample game — Scandinavian Defense — Modern Variation"]
[Opening "Scandinavian Defense"]
1. e4 { Centre. } 1... d5 { Scandinavian. } 2. exd5 { Take. } 2... Nf6 { Modern. } 3. d4 { Space. } 3... Nxd5 { Recapture. } 4. Nf3 { Develop. } 4... g6 { Fianchetto. } 5. c4 { Ask. } 5... Nb6 { Retreat. } 6. Nc3 { Develop. } 6... Bg7 { Complete. } 7. Be3 { Support. } 7... O-O { Castle. } 8. Be2 { Quiet. } 8... Nc6 { Pressure d4. } *`,

  'Caro-Kann Defense repertoire': `[Event "Sample game — Caro-Kann Defense repertoire"]
[Opening "Caro-Kann Defense"]
1. e4 { Centre. } 1... c6 { Caro. } 2. d4 { Centre. } 2... d5 { Challenge. } 3. Nc3 { Classical. } 3... dxe4 { Take. } 4. Nxe4 { Recapture. } 4... Bf5 { Bishop out. } 5. Ng3 { Tempo. } 5... Bg6 { Keep. } 6. h4 { Probe. } 6... h6 { Nest. } 7. Nf3 { Develop. } 7... Nd7 { Support. } 8. h5 { Fix. } 8... Bh7 { Tuck. } 9. Bd3 { Offer. } 9... Bxd3 { Trade. } 10. Qxd3 { Recapture — Classical Caro shell. } *`,

  'Caro-Kann Defense — Advance Variation': `[Event "Sample game — Caro-Kann Defense — Advance Variation"]
[Opening "Caro-Kann Defense"]
1. e4 { Centre. } 1... c6 { Caro. } 2. d4 { Centre. } 2... d5 { Challenge. } 3. e5 { Advance. } 3... Bf5 { Out. } 4. Nf3 { Develop. } 4... e6 { Solid. } 5. Be2 { Quiet. } 5... c5 { Chip. } 6. Be3 { Support. } 6... cxd4 { Open. } 7. Nxd4 { Recapture. } 7... Ne7 { Toward f5. } 8. O-O { Castle. } 8... Nbc6 { Fight the clamp. } *`,

  'French Defense repertoire': `[Event "Sample game — French Defense repertoire"]
[Opening "French Defense"]
1. e4 { Centre. } 1... e6 { French. } 2. d4 { Space. } 2... d5 { Challenge. } 3. Nc3 { Classical. } 3... Nf6 { Classical path. } 4. Bg5 { Pin. } 4... Be7 { Break. } 5. e5 { Space. } 5... Nfd7 { Retreat. } 6. Bxe7 { Trade. } 6... Qxe7 { Recapture. } 7. f4 { Support. } 7... O-O { Castle. } 8. Nf3 { Develop. } 8... c5 { Hit d4 — Classical French plan. } *`,

  'French Defense — Advance Variation': `[Event "Sample game — French Defense — Advance Variation"]
[Opening "French Defense"]
1. e4 { Centre. } 1... e6 { French. } 2. d4 { Space. } 2... d5 { Challenge. } 3. e5 { Advance. } 3... c5 { Chip. } 4. c3 { Support. } 4... Nc6 { Pressure. } 5. Nf3 { Develop. } 5... Qb6 { Hit d4. } 6. a3 { Soften. } 6... Nh6 { Toward f5. } 7. Bd3 { Aim. } 7... cxd4 { Open. } 8. cxd4 { Recapture. } 8... Nf5 { Hit d4. } *`,

  "Queen's Gambit repertoire": `[Event "Sample game — Queen's Gambit repertoire"]
[Opening "Queen's Gambit Declined"]
1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Gambit. } 2... e6 { Declined. } 3. Nc3 { Develop. } 3... Nf6 { Develop. } 4. Bg5 { Pin. } 4... Be7 { Break. } 5. e3 { Solid. } 5... O-O { Castle. } 6. Nf3 { Develop. } 6... Nbd7 { Support. } 7. Rc1 { Classical. } 7... c6 { Triangle — QGD shell. } *`,

  "Queen's Gambit Accepted": `[Event "Sample game — Queen's Gambit Accepted"]
[Opening "Queen's Gambit Accepted"]
1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Gambit. } 2... dxc4 { Accept. } 3. Nf3 { Stop ...e5. } 3... Nf6 { Develop. } 4. e3 { Reclaim. } 4... e6 { Solid. } 5. Bxc4 { Recapture. } 5... c5 { Chip. } 6. O-O { Castle. } 6... a6 { Room. } 7. Bb3 { Keep. } 7... cxd4 { Open. } 8. exd4 { Isolani. } 8... Nc6 { Pressure. } 9. Nc3 { Develop. } 9... Be7 { IQP middlegame. } *`,

  'Semi-Slav Defense repertoire': `[Event "Sample game — Semi-Slav Defense repertoire"]
[Opening "Semi-Slav Defense"]
1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Ask. } 2... c6 { Slav. } 3. Nf3 { Develop. } 3... Nf6 { Develop. } 4. Nc3 { Develop. } 4... e6 { Semi-Slav. } 5. e3 { Meran path. } 5... Nbd7 { Support. } 6. Bd3 { Develop. } 6... dxc4 { Take. } 7. Bxc4 { Recapture. } 7... b5 { Expand. } 8. Bd3 { Nest. } 8... a6 { Prepare ...c5. } 9. e4 { Space. } 9... c5 { Meran break. } *`,

  'Semi-Slav — Meran sketch': `[Event "Sample game — Semi-Slav — Meran sketch"]
[Opening "Semi-Slav Defense"]
1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Ask. } 2... c6 { Slav. } 3. Nf3 { Develop. } 3... Nf6 { Develop. } 4. Nc3 { Develop. } 4... e6 { Semi-Slav. } 5. e3 { Quiet. } 5... Nbd7 { Support. } 6. Bd3 { Develop. } 6... dxc4 { Take. } 7. Bxc4 { Recapture. } 7... b5 { Expand. } 8. Bd3 { Back. } 8... Bb7 { Diagonal. } 9. O-O { Castle. } 9... a6 { Meran setup. } *`,

  'Slav Defense repertoire': `[Event "Sample game — Slav Defense repertoire"]
[Opening "Slav Defense"]
1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Ask. } 2... c6 { Slav. } 3. Nf3 { Develop. } 3... Nf6 { Develop. } 4. Nc3 { Develop. } 4... dxc4 { Main. } 5. a4 { Stop ...b5. } 5... Bf5 { Out. } 6. e3 { Reclaim. } 6... e6 { Solid. } 7. Bxc4 { Recapture. } 7... Bb4 { Pin. } 8. O-O { Castle. } 8... O-O { Classical Slav. } *`,

  'Slav Defense — Exchange Variation': `[Event "Sample game — Slav Defense — Exchange Variation"]
[Opening "Slav Defense"]
1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Ask. } 2... c6 { Slav. } 3. cxd5 { Exchange. } 3... cxd5 { Recapture. } 4. Nc3 { Develop. } 4... Nf6 { Develop. } 5. Bf4 { Active. } 5... Nc6 { Develop. } 6. e3 { Solid. } 6... Bf5 { Out. } 7. Nf3 { Develop. } 7... e6 { Solidify. } 8. Bb5 { Pin. } 8... Nd7 { Quiet Exchange themes. } *`,

  'Catalan Opening repertoire': `[Event "Sample game — Catalan Opening repertoire"]
[Opening "Catalan Opening"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare. } 3. g3 { Catalan. } 3... d5 { Centre. } 4. Bg2 { Diagonal. } 4... Be7 { Develop. } 5. Nf3 { Develop. } 5... O-O { Castle. } 6. O-O { Castle. } 6... dxc4 { Open. } 7. Qc2 { Recover. } 7... a6 { Prepare. } 8. a4 { Restrain. } 8... Nc6 { Pressure. } 9. Qxc4 { Recapture — Open Catalan. } *`,

  'Catalan Opening — Closed sketch': `[Event "Sample game — Catalan Opening — Closed sketch"]
[Opening "Catalan Opening"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare. } 3. g3 { Catalan. } 3... d5 { Centre. } 4. Bg2 { Diagonal. } 4... Be7 { Develop. } 5. Nf3 { Develop. } 5... O-O { Castle. } 6. O-O { Castle. } 6... Nbd7 { Support. } 7. Qc2 { Flexible. } 7... c6 { Closed. } 8. Nbd2 { Toward e4. } 8... b6 { Free Bb7. } 9. e4 { Space — Closed Catalan plan. } *`,

  'Nimzo-Indian Defense repertoire': `[Event "Sample game — Nimzo-Indian Defense repertoire"]
[Opening "Nimzo-Indian Defense"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare. } 3. Nc3 { Develop. } 3... Bb4 { Nimzo. } 4. e3 { Rubinstein. } 4... O-O { Castle. } 5. Bd3 { Aim. } 5... c5 { Chip. } 6. Nf3 { Develop. } 6... d5 { Challenge. } 7. O-O { Castle. } 7... dxc4 { Release. } 8. Bxc4 { Recapture. } 8... Nc6 { Pressure. } 9. a3 { Ask. } 9... Bxc3 { Trade. } 10. bxc3 { Recapture. } 10... Qc7 { Nimzo middlegame. } *`,

  'Nimzo-Indian — Rubinstein sketch': `[Event "Sample game — Nimzo-Indian — Rubinstein sketch"]
[Opening "Nimzo-Indian Defense"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare. } 3. Nc3 { Develop. } 3... Bb4 { Pin. } 4. e3 { Quiet. } 4... O-O { Castle. } 5. Bd3 { Develop. } 5... d5 { Centre. } 6. Nf3 { Develop. } 6... c5 { Chip. } 7. O-O { Castle. } 7... Nc6 { Pressure. } 8. a3 { Ask. } 8... Bxc3 { Trade. } 9. bxc3 { Recapture. } 9... dxc4 { Release. } 10. Bxc4 { Recapture. } 10... Qc7 { Rubinstein middlegame. } *`,

  "Queen's Indian Defense repertoire": `[Event "Sample game — Queen's Indian Defense repertoire"]
[Opening "Queen's Indian Defense"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare. } 3. Nf3 { Anti-Nimzo. } 3... b6 { QID. } 4. g3 { Fianchetto. } 4... Ba6 { Hit c4. } 5. b3 { Support. } 5... Bb4+ { Tempo. } 6. Bd2 { Block. } 6... Be7 { Regroup. } 7. Bg2 { Diagonal. } 7... c6 { Solid. } 8. O-O { Castle. } 8... d5 { Classical QID. } *`,

  "Queen's Indian — Classical sketch": `[Event "Sample game — Queen's Indian — Classical sketch"]
[Opening "Queen's Indian Defense"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare. } 3. Nf3 { Anti-Nimzo. } 3... b6 { QID. } 4. e3 { Classical. } 4... Bb7 { Diagonal. } 5. Bd3 { Develop. } 5... d5 { Centre. } 6. O-O { Castle. } 6... Bd6 { Toward kingside. } 7. b3 { Support. } 7... O-O { Castle. } 8. Bb2 { Diagonal. } 8... Nbd7 { Natural QID development. } *`,

  'Grünfeld Defense repertoire': `[Event "Sample game — Grünfeld Defense repertoire"]
[Opening "Grünfeld Defense"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... g6 { Fianchetto. } 3. Nc3 { Develop. } 3... d5 { Grünfeld. } 4. cxd5 { Exchange. } 4... Nxd5 { Recapture. } 5. e4 { Centre. } 5... Nxc3 { Trade. } 6. bxc3 { Recapture. } 6... Bg7 { Pressure. } 7. Nf3 { Develop. } 7... c5 { Chip. } 8. Rb1 { Soften. } 8... O-O { Castle. } 9. Be2 { Quiet. } 9... cxd4 { Open. } 10. cxd4 { Exchange Grünfeld. } *`,

  'Grünfeld Defense — Russian sketch': `[Event "Sample game — Grünfeld Defense — Russian sketch"]
[Opening "Grünfeld Defense"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... g6 { Fianchetto. } 3. Nc3 { Develop. } 3... d5 { Grünfeld. } 4. Nf3 { Develop. } 4... Bg7 { Fianchetto. } 5. Qb3 { Russian. } 5... dxc4 { Take. } 6. Qxc4 { Recapture. } 6... O-O { Castle. } 7. e4 { Centre. } 7... a6 { Prepare. } 8. Be2 { Develop. } 8... b5 { Expand. } 9. Qb3 { Retreat. } 9... c5 { Dynamic counterplay. } *`,

  "King's Indian Defense repertoire": `[Event "Sample game — King's Indian Defense repertoire"]
[Opening "King's Indian Defense"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... g6 { KID. } 3. Nc3 { Develop. } 3... Bg7 { Fianchetto. } 4. e4 { Centre. } 4... d6 { Support. } 5. Nf3 { Classical. } 5... O-O { Castle. } 6. Be2 { Classical. } 6... e5 { Break. } 7. O-O { Castle. } 7... Nc6 { Pressure. } 8. d5 { Close. } 8... Ne7 { Prepare ...f5. } 9. Ne1 { Manoeuvre. } 9... Nd7 { Support. } 10. Be3 { Develop. } 10... f5 { Thematic storm. } *`,

  "King's Indian — Sämisch sketch": `[Event "Sample game — King's Indian — Sämisch sketch"]
[Opening "King's Indian Defense"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... g6 { Fianchetto. } 3. Nc3 { Develop. } 3... Bg7 { Complete. } 4. e4 { Centre. } 4... d6 { Support. } 5. f3 { Sämisch. } 5... O-O { Castle. } 6. Be3 { Develop. } 6... e5 { Strike. } 7. d5 { Close. } 7... Nh5 { Toward f5. } 8. Qd2 { Long castle. } 8... f5 { Break. } 9. O-O-O { Opposite-side race. } *`,

  'Benoni Defense repertoire': `[Event "Sample game — Benoni Defense repertoire"]
[Opening "Modern Benoni"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... c5 { Benoni. } 3. d5 { Space. } 3... e6 { Chip. } 4. Nc3 { Develop. } 4... exd5 { Open. } 5. cxd5 { Recapture. } 5... d6 { Shell. } 6. e4 { Centre. } 6... g6 { Fianchetto. } 7. Nf3 { Develop. } 7... Bg7 { Complete. } 8. Be2 { Quiet. } 8... O-O { Castle. } 9. O-O { Castle. } 9... Re8 { Hit e4. } 10. Nd2 { Support. } 10... Nbd7 { Toward e5 — Benoni play. } *`,

  'Benoni Defense — Classical sketch': `[Event "Sample game — Benoni Defense — Classical sketch"]
[Opening "Benoni Defense"]
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... c5 { Benoni. } 3. d5 { Space. } 3... e6 { Chip. } 4. Nc3 { Develop. } 4... exd5 { Take. } 5. cxd5 { Recapture. } 5... d6 { Shell. } 6. e4 { Centre. } 6... g6 { Fianchetto. } 7. f4 { Aggressive. } 7... Bg7 { Develop. } 8. Nf3 { Develop. } 8... O-O { Castle. } 9. Be2 { Develop. } 9... Re8 { Hit e4 before the storm. } *`,

  'English Opening repertoire': `[Event "Sample game — English Opening repertoire"]
[Opening "English Opening"]
1. c4 { English. } 1... e5 { Reversed Sicilian. } 2. Nc3 { Develop. } 2... Nf6 { Develop. } 3. Nf3 { Develop. } 3... Nc6 { Develop. } 4. g3 { Fianchetto. } 4... Bb4 { Pin. } 5. Bg2 { Diagonal. } 5... O-O { Castle. } 6. O-O { Castle. } 6... e4 { Space. } 7. Ne1 { Retreat. } 7... Bxc3 { Trade. } 8. dxc3 { Bishop pair vs space. } *`,

  'English Opening — Symmetrical': `[Event "Sample game — English Opening — Symmetrical"]
[Opening "English Opening"]
1. c4 { English. } 1... c5 { Symmetrical. } 2. Nc3 { Develop. } 2... Nc6 { Develop. } 3. g3 { Fianchetto. } 3... g6 { Mirror. } 4. Bg2 { Diagonal. } 4... Bg7 { Complete. } 5. Nf3 { Develop. } 5... e5 { Botvinnik. } 6. O-O { Castle. } 6... Nge7 { Toward centre. } 7. a3 { Prepare b4. } 7... O-O { Castle. } 8. Rb1 { Support. } 8... a5 { Restrain — Symmetrical plan. } *`,

  'Réti Opening repertoire': `[Event "Sample game — Réti Opening repertoire"]
[Opening "Réti Opening"]
1. Nf3 { Réti. } 1... d5 { Classical. } 2. c4 { Chip. } 2... e6 { Solid. } 3. g3 { Fianchetto. } 3... Nf6 { Develop. } 4. Bg2 { Diagonal. } 4... Be7 { Develop. } 5. O-O { Castle. } 5... O-O { Mirror. } 6. b3 { Queenside fianchetto. } 6... c5 { Chip. } 7. Bb2 { Diagonal — Réti pressure. } *`,

  'Réti Opening — vs ...d5': `[Event "Sample game — Réti Opening — vs ...d5"]
[Opening "Réti Opening"]
1. Nf3 { Réti. } 1... d5 { Centre. } 2. g3 { Quiet. } 2... Nf6 { Develop. } 3. Bg2 { Diagonal. } 3... c6 { Solid. } 4. O-O { Castle. } 4... Bf5 { Out. } 5. d3 { Flexible. } 5... e6 { Solidify. } 6. Nbd2 { Toward e4. } 6... h6 { Nest. } 7. b3 { Prepare. } 7... Be7 { Develop. } 8. Bb2 { Slow Réti squeeze. } *`,
}

async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'

  const { createTree, mainlineSans, rekeyTree, treeFromPgn, treeFromMoveText, updateNode } = await import('@atelier/chess')
  const { db } = await import('../lib/db')
  const { lessons } = await import('../lib/db/schema')
  const { ensureSchema } = await import('../lib/db/ensure')
  const { GUEST_USER_ID, ensureGuestUser } = await import('../lib/current-user')
  const { createLessonFromTree, saveLessonTree } = await import('../lib/books/store')

  await ensureSchema()
  await ensureGuestUser()

  function parse(pgn: string) {
    try { return rekeyTree(treeFromPgn(pgn)) } catch {
      return rekeyTree(treeFromMoveText(pgn, 'line') || createTree('line'))
    }
  }

  // All MCO / London / Bird repertoire chapters (not sample games themselves).
  const allRows = await db.select().from(lessons).where(eq(lessons.userId, GUEST_USER_ID))
  const mcoRows = allRows.filter((row) => {
    if (/^Sample game/i.test(row.title)) return false
    return /\(MCO|London System|Bird Opening|Queen.?s Pawn family/i.test(row.title)
  })

  const results: unknown[] = []
  const missing: string[] = []

  for (const row of mcoRows) {
    const matched = samplePgnForChapter(row.title)
    if (!matched) {
      missing.push(row.title)
      continue
    }
    const { key, pgn } = matched
    const sampleTitle = `Sample game — ${key.replace(/\.\.\./g, '…')}`
    const copy = `Sample game for the MCO chapter “${key}”. Illustrates the same opening ideas on a full illustrative game — step the notes with the board.`
    const takeaway = `After this sample, return to the repertoire chapter “${key}” and compare the plans.`
    let tree = parse(pgn)
    if (!(tree.nodes[tree.rootId]?.comment || '').trim()) {
      tree = updateNode(tree, tree.rootId, { comment: copy.slice(0, 1400) })
    }
    const [found2] = await db.select().from(lessons).where(and(
      eq(lessons.userId, GUEST_USER_ID),
      ilike(lessons.title, 'Sample game — London System vs%e6%'),
    )).limit(1).catch(() => [undefined])
    const [existing] = await db.select().from(lessons).where(and(
      eq(lessons.userId, GUEST_USER_ID),
      ilike(lessons.title, `Sample game — ${key.replace(/%/g, '').replace(/\u2026/g, '%').replace(/\.\.\./g, '%')}%`),
    )).limit(1)
    const rowExisting = existing || ( /london.*e6/i.test(key) ? found2 : undefined)
    if (rowExisting) {
      await db.update(lessons).set({
        title: sampleTitle,
        subtitle: `MODEL GAME · ${key}`,
        copy,
        takeaway,
      }).where(eq(lessons.id, rowExisting.id))
      await saveLessonTree(GUEST_USER_ID, rowExisting.id, tree)
      results.push({ title: sampleTitle, nodes: Object.keys(tree.nodes).length, action: 'update', mainline: mainlineSans(tree).join(' ') })
    } else {
      const id = await createLessonFromTree({
        userId: GUEST_USER_ID,
        title: sampleTitle,
        subtitle: `MODEL GAME · ${key}`,
        copy,
        takeaway,
        tree,
      })
      results.push({ id, title: sampleTitle, nodes: Object.keys(tree.nodes).length, action: 'create', mainline: mainlineSans(tree).join(' ') })
    }
  }

  console.log(JSON.stringify({
    mcoChapters: mcoRows.length,
    sampleGamesUpserted: results.length,
    missingTemplates: missing,
    results,
  }, null, 2))
  if (missing.length) {
    console.error('Missing CHAPTER_GAMES templates for:', missing)
    process.exit(1)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
