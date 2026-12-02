import { readFileSync } from 'node:fs'
import path from 'node:path'

function loadEnv() {
  try {
    for (const line of readFileSync(path.join(process.cwd(), '.env'), 'utf8').split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eq = trimmed.indexOf('=')
      if (eq <= 0) continue
      const key = trimmed.slice(0, eq).trim()
      let value = trimmed.slice(eq + 1).trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1)
      if (!(key in process.env)) process.env[key] = value
    }
  } catch { /* optional */ }
}

const QUEENS_GAMBIT = `[Event "Queen's Gambit repertoire"]
[Opening "Queen's Gambit Declined"]

1. d4 { Queen’s pawn. } 1... d5 { Stake the centre. } 2. c4 { Queen’s Gambit — pressure the centre without giving Black an easy ...e5. } 2... e6 { Declined — keep a solid pawn on d5. } ( 2... dxc4 { Queen’s Gambit Accepted. } 3. Nf3 { Develop and stop ...e5. } 3... Nf6 { Mirror development. } 4. e3 { Prepare to reclaim c4. } 4... e6 { Solidify. } 5. Bxc4 { Recapture with development. } 5... c5 { Chip the centre. } 6. O-O { Castle. } 6... a6 { Free the queenside; White aims for e4 or dxc5. } ) ( 2... c6 { Slav Defense — covered in its own chapter. } ) 3. Nc3 { Develop and pressure d5. } 3... Nf6 { Defend and develop. } 4. Bg5 { Pin the knight. } ( 4. cxd5 { Exchange Variation. } 4... exd5 { Recapture. } 5. Bg5 { Pin. } 5... c6 { Solid Carlsbad shell. } 6. e3 { Support. } 6... Bf5 { Bishop outside the chain. } 7. Qf3 { Probe. } 7... Bg6 { Keep the bishop. } 8. Bxf6 { Damage the kingside. } 8... Qxf6 { Recapture. } 9. Qxf6 { Queen trade. } 9... gxf6 { Carlsbad structure — White’s minority attack with b4-b5. } ) 4... Be7 { Break the pin. } 5. e3 { Solidify. } 5... O-O { Castle. } 6. Nf3 { Develop. } 6... Nbd7 { Support ...c5/...Nf6. } 7. Rc1 { Classical QGD shell — next: Bd3, O-O, and the minority-attack or e4 break. } 7... c6 { Solid triangle. } *

[Event "Queen's Gambit Accepted"]
[Opening "Queen's Gambit Accepted"]

1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Gambit. } 2... dxc4 { Accept. } 3. Nf3 { Stop ...e5. } 3... Nf6 { Develop. } 4. e3 { Reclaim c4. } 4... e6 { Solid. } 5. Bxc4 { Recapture. } 5... c5 { Chip. } 6. O-O { Castle. } 6... a6 { Queenside room. } 7. Bb3 { Keep the bishop; meet ...b5 with a4 ideas. } 7... cxd4 { Open. } 8. exd4 { Isolani. } 8... Nc6 { Pressure. } 9. Nc3 { Develop. } 9... Be7 { IQP middlegames — White uses the isolani for activity. } *
`

const SICILIAN = `[Event "Sicilian Defense repertoire"]
[Opening "Sicilian Defense"]

1. e4 { Open game. } 1... c5 { Sicilian — fight for d4 with a flank pawn and keep ...d6/...e6/...g6 options. } 2. Nf3 { Develop. } 2... d6 { Najdorf / Classical gateway. } ( 2... Nc6 { Open Sicilian with ...Nc6. } 3. d4 { Open. } 3... cxd4 { Take. } 4. Nxd4 { Recapture. } 4... Nf6 { Develop. } 5. Nc3 { Develop. } 5... e5 { Sveshnikov structure — Black claims space for a hole on d5. } ) ( 2... e6 { Taimanov / Kan path. } 3. d4 { Open. } 3... cxd4 { Take. } 4. Nxd4 { Recapture. } 4... Nc6 { Develop. } 5. Nc3 { Develop. } 5... Qc7 { Taimanov / Kan flavour. } ) 3. d4 { Open the centre. } 3... cxd4 { Take. } 4. Nxd4 { Recapture. } 4... Nf6 { Develop. } 5. Nc3 { Develop. } 5... a6 { Najdorf — restrain Nb5 and prepare ...e5 or ...e6. } 6. Be3 { English Attack start. } 6... e5 { Stake space. } 7. Nb3 { Retreat. } 7... Be6 { Develop. } 8. f3 { Clamp e4 and prepare Qd2. } 8... Be7 { Develop. } 9. Qd2 { English Attack setup — both sides race: White castles long, Black expands on the queenside. } 9... O-O { Castle into the race. } *

[Event "Sicilian Defense — Open skeleton"]
[Opening "Sicilian Defense"]

1. e4 { Centre. } 1... c5 { Sicilian. } 2. Nf3 { Develop. } 2... Nc6 { Develop. } 3. d4 { Open. } 3... cxd4 { Take. } 4. Nxd4 { Recapture. } 4... Nf6 { Develop. } 5. Nc3 { Develop. } 5... e6 { Scheveningen shell. } 6. Ndb5 { Jump toward d6 / Scheveningen pressure. } 6... Bb4 { Pin and counter. } 7. a3 { Ask the bishop. } 7... Bxc3+ { Trade. } 8. Nxc3 { Recapture. } 8... d5 { Black challenges the centre early. } *
`

const KID = `[Event "King's Indian Defense repertoire"]
[Opening "King's Indian Defense"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... g6 { King’s Indian — fianchetto, castle, then strike with ...e5 or ...c5. } 3. Nc3 { Develop. } 3... Bg7 { Complete the fianchetto. } 4. e4 { Big centre. } 4... d6 { Support. } 5. Nf3 { Classical. } 5... O-O { Castle. } 6. Be2 { Classical main line. } ( 6. Be3 { Gligoric / Classical quiet systems. } 6... e5 { Strike. } 7. d5 { Close. } 7... a5 { Restrain b4. } 8. Nd2 { Reroute. } 8... Na6 { Develop. } 9. O-O { Castle. } 9... Bd7 { Black restrains b4 before the ...f5 break. } ) 6... e5 { Classical break. } 7. O-O { Castle. } 7... Nc6 { Pressure. } 8. d5 { Close the centre. } 8... Ne7 { Closed centre — Black prepares ...f5; White expands on the queenside with c5. } 9. Ne1 { Start the manoeuvre. } 9... Nd7 { Support ...f5. } 10. Be3 { Develop. } 10... f5 { Thematic KID kingside storm. } *

[Event "King's Indian — Sämisch sketch"]
[Opening "King's Indian Defense: Sämisch"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... g6 { Fianchetto. } 3. Nc3 { Develop. } 3... Bg7 { Fianchetto. } 4. e4 { Centre. } 4... d6 { Support. } 5. f3 { Sämisch — solidify e4 and prepare Be3/Qd2. } 5... O-O { Castle. } 6. Be3 { Develop. } 6... e5 { Strike. } 7. d5 { Close. } 7... Nh5 { Toward ...f5. } 8. Qd2 { Prepare long castle. } 8... f5 { Break. } 9. O-O-O { Opposite-side castling race. } *
`

const SLAV = `[Event "Slav Defense repertoire"]
[Opening "Slav Defense"]

1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Gambit. } 2... c6 { Slav — support d5 and keep the light-squared bishop free. } 3. Nf3 { Develop. } ( 3. cxd5 { Exchange Slav. } 3... cxd5 { Recapture. } 4. Nc3 { Develop. } 4... Nf6 { Develop. } 5. Bf4 { London-ish. } 5... Nc6 { Develop. } 6. e3 { Solid. } 6... a6 { Symmetrical structure; White eyes Nb5/Rc1. } ) 3... Nf6 { Develop. } 4. Nc3 { Develop. } 4... dxc4 { Main line — grab and hold the gambit pawn for a moment. } 5. a4 { Stop ...b5. } 5... Bf5 { Bishop outside the chain. } 6. e3 { Reclaim. } 6... e6 { Solidify. } 7. Bxc4 { Recapture. } 7... Bb4 { Pin. } 8. O-O { Castle. } 8... O-O { Classical Slav middlegame — Black is solid; White uses the bishop pair and space. } *

[Event "Slav Defense — Exchange"]
[Opening "Slav Defense: Exchange Variation"]

1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Ask. } 2... c6 { Slav. } 3. cxd5 { Exchange. } 3... cxd5 { Recapture. } 4. Nc3 { Develop. } 4... Nf6 { Develop. } 5. Bf4 { Active bishop. } 5... Nc6 { Develop. } 6. e3 { Solid. } 6... Bf5 { Bishop out. } 7. Nf3 { Develop. } 7... e6 { Solidify. } 8. Bb5 { Pin. } 8... Nd7 { Quiet Exchange — play for minority ideas and good-knight vs bad-bishop themes. } *
`

const ENGLISH = `[Event "English Opening repertoire"]
[Opening "English Opening"]

1. c4 { English — claim queenside space and transpose flexibly. } 1... e5 { Reversed Sicilian. } ( 1... c5 { Symmetrical English. } 2. Nc3 { Develop. } 2... Nc6 { Develop. } 3. g3 { Fianchetto. } 3... g6 { Mirror. } 4. Bg2 { Long diagonal. } 4... Bg7 { Complete. } 5. Nf3 { Develop. } 5... Nf6 { Develop. } 6. O-O { Castle. } 6... O-O { Botvinnik / Symmetrical structures. } ) ( 1... Nf6 { Flexible. } 2. Nc3 { Develop. } 2... e6 { Toward ...d5. } 3. Nf3 { Develop. } 3... d5 { Central strike. } 4. cxd5 { Open. } 4... exd5 { Recapture. } 5. d4 { Queen’s Gambit Declined flavour. } ) 2. Nc3 { Develop. } 2... Nf6 { Develop. } 3. Nf3 { Develop. } 3... Nc6 { Develop. } 4. g3 { Fianchetto. } 4... Bb4 { Pin. } 5. Bg2 { Diagonal. } 5... O-O { Castle. } 6. O-O { Castle. } 6... e4 { Space grab. } 7. Ne1 { Retreat. } 7... Bxc3 { Trade. } 8. dxc3 { Black grabs space; White relies on the bishop pair and c-file. } *

[Event "English Opening — Symmetrical"]
[Opening "English Opening: Symmetrical"]

1. c4 { English. } 1... c5 { Symmetrical. } 2. Nc3 { Develop. } 2... Nc6 { Develop. } 3. g3 { Fianchetto. } 3... g6 { Mirror. } 4. Bg2 { Diagonal. } 4... Bg7 { Complete. } 5. Nf3 { Develop. } 5... e5 { Botvinnik clamp. } 6. O-O { Castle. } 6... Nge7 { Toward the centre. } 7. a3 { Prepare b4. } 7... O-O { Castle. } 8. Rb1 { Support b4. } 8... a5 { Botvinnik setup — restrain b4, then prepare f4 or d3-Be3 plans. } *
`

const NIMZO = `[Event "Nimzo-Indian Defense repertoire"]
[Opening "Nimzo-Indian Defense"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible Indian start. } 2. c4 { Claim space. } 2... e6 { Prepare the Nimzo pin and keep ...d5/...c5 options. } 3. Nc3 { Natural development — and the target of Black’s pin. } 3... Bb4 { Nimzo-Indian — restrain e4 and fight for the dark squares. } ( 3... d5 { Transposes toward a Queen’s Gambit Declined. } ) 4. e3 { Rubinstein — solidify d4 and free the light bishop. } ( 4. Qc2 { Classical — keep the bishop pair idea and avoid doubled pawns. } 4... O-O { Castle. } 5. a3 { Ask the bishop. } 5... Bxc3+ { Trade. } 6. Qxc3 { White accepts the pair and builds a centre. } ) 4... O-O { King safety first. } 5. Bd3 { Aim at the kingside. } 5... c5 { Chip at the centre. } 6. Nf3 { Develop. } 6... d5 { Classical central challenge. } 7. O-O { Castle before the centre opens fully. } 7... dxc4 { Release the tension. } 8. Bxc4 { Recapture with development. } 8... Nc6 { Pressure d4. } 9. a3 { Ask the bishop a question. } 9... Bxc3 { Trade — White gets the bishop pair, Black gets structure and activity. } 10. bxc3 { Recapture toward the centre. } 10... Qc7 { Flexible queen — eyes e5 and the c-file. } *

[Event "Nimzo-Indian — Rubinstein sketch"]
[Opening "Nimzo-Indian Defense: Rubinstein"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare Nimzo. } 3. Nc3 { Develop. } 3... Bb4 { Pin. } 4. e3 { Quiet Rubinstein shell. } 4... O-O { Castle. } 5. Bd3 { Develop. } 5... d5 { Central stake. } 6. Nf3 { Develop. } 6... c5 { Chip. } 7. O-O { Castle. } 7... Nc6 { Pressure. } 8. a3 { Ask. } 8... Bxc3 { Trade. } 9. bxc3 { Recapture. } 9... dxc4 { Release. } 10. Bxc4 { Recapture. } 10... Qc7 { Typical Nimzo middlegame — White’s bishops vs Black’s pressure on the hanging pawns / dark squares. } *
`

/** Idea-first notes; rejected tries live as real PGN branches, not prose move dumps. Every ply annotated. */
const SCANDINAVIAN = `[Event "Scandinavian Defense repertoire"]
[Opening "Scandinavian Defense"]

1. e4 { Claim the centre. } 1... d5 { Scandinavian — hit e4 at once and force an early queen decision. } 2. exd5 { Take the pawn. } 2... Qxd5 { Main Classical — bring the queen out and be ready to lose a tempo. } ( 2... Nf6 { Modern Scandinavian — delay the queen; recover with ...Nxd5. } 3. d4 { Claim space. } 3... Nxd5 { Recapture. } 4. Nf3 { Develop. } 4... Bg4 { Pin and free the bishop. } 5. Be2 { Break the pin calmly. } 5... e6 { Solid shell. } 6. O-O { Castle. } 6... Be7 { Develop. } 7. c4 { Ask the knight. } 7... Nb6 { Retreat — Modern Scandinavian middlegame. } ) 3. Nc3 { Develop with a tempo on the queen. } 3... Qa5 { Classical nest — keep an eye on the a5–e1 diagonal. } ( 3... Qd6 { Alternative queen post — eyes the kingside and d-file. } 4. d4 { Centre. } 4... Nf6 { Develop. } 5. Nf3 { Develop. } 5... a6 { Soften Nb5. } 6. g3 { Fianchetto plan. } 6... Bg4 { Pin. } 7. Bg2 { Diagonal. } 7... Nc6 { Pressure. } ) 4. d4 { Take the centre while Black’s queen is out. } 4... Nf6 { Develop and watch e4/d5 squares. } 5. Nf3 { Natural development. } 5... Bg4 { Classical pin — fight for the dark squares. } ( 5... Bf5 { Bishop outside without the pin. } 6. Bc4 { Eye f7. } 6... e6 { Solidify. } 7. Bd2 { Prepare Nb5 / unpin ideas. } 7... c6 { Nest for the queen. } 8. O-O { Castle. } 8... Nbd7 { Support ...e5/...c5 later. } ) 6. h3 { Ask the bishop. } 6... Bh5 { Keep the pin. } 7. g4 { Gain space and kick. } 7... Bg6 { Retreat. } 8. Ne5 { Jump into the hole — classic Scandinavian pressure. } 8... e6 { Solidify. } 9. Bg2 { Finish development. } 9... c6 { Nest and prepare ...Nbd7 — Classical Scandinavian shell. } *

[Event "Scandinavian Defense — Modern"]
[Opening "Scandinavian Defense: Modern Variation"]

1. e4 { Centre. } 1... d5 { Scandinavian. } 2. exd5 { Take. } 2... Nf6 { Modern — recover later and keep the queen home. } 3. d4 { Space. } 3... Nxd5 { Recapture. } 4. Nf3 { Develop. } 4... g6 { Fianchetto flavour. } 5. c4 { Ask the knight. } 5... Nb6 { Retreat. } 6. Nc3 { Develop. } 6... Bg7 { Complete. } 7. Be3 { Support. } 7... O-O { Castle. } 8. Be2 { Quiet. } 8... Nc6 { Pressure d4 — Modern Scandinavian pressure on the centre. } *
`

/** Idea-first notes; rejected tries live as real PGN branches, not prose move dumps. Every ply annotated. */
const ITALIAN = `[Event "Italian Game repertoire"]
[Opening "Italian Game"]

1. e4 { Claim the centre and free the bishop. } 1... e5 { Mirror — fight for equal space. } 2. Nf3 { Develop with a threat on the e-pawn. } 2... Nc6 { Natural defence. } ( 2... Nf6 { Petrov — different chapter; stay in open Italian waters here. } ) 3. Bc4 { Italian — eye f7 and keep a quiet or sharp centre. } 3... Bc5 { Giuoco Piano — Black mirrors the bishop. } ( 3... Nf6 { Two Knights Defense. } 4. Ng5 { Sharp try — hit f7 before Black castles. } ( 4. d3 { Quiet Italian vs Two Knights — solidify and develop. } 4... Be7 { Develop safely. } 5. O-O { King to safety. } 5... O-O { Mirror castling. } 6. Re1 { Support e4 and prepare the slow build. } 6... d6 { Solid centre; ready for c3, Nbd2, later d4. } ) 4... d5 { Thematic central counter. } 5. exd5 { Accept the challenge. } 5... Na5 { Kick the bishop and reclaim space. } 6. Bb5+ { Check while keeping pieces active. } 6... c6 { Break the check and gain space. } 7. dxc6 { Cash the pawn — Black gets open lines for it. } 7... bxc6 { Gambit pawn for development and open lines. } ) 4. c3 { Prepare the classical central break. } ( 4. b4 { Evans Gambit — wing pawn for tempo and centre. } 4... Bxb4 { Take the pawn. } 5. c3 { Tempo on the bishop. } 5... Ba5 { Stay on the diagonal. } 6. d4 { Big centre while Black’s bishop is chased. } ) 4... Nf6 { Develop and eye e4. } 5. d4 { Open the centre while Black’s king is still home. } ( 5. d3 { Pianissimo — clamp, castle, then walk the knight. } 5... d6 { Support e5 and free the light bishop. } 6. O-O { King safe before the manoeuvre. } 6... O-O { Mirror. } 7. Nbd2 { Start the knight walk toward the kingside. } 7... a6 { Nest for the bishop. } 8. Bb3 { Keep the Italian bishop. } 8... Ba7 { Tucked and safe. } ) 5... exd4 { Accept the central tension. } 6. cxd4 { Recapture and keep the big centre. } 6... Bb4+ { Check and pin — classic Italian middlegame. } 7. Bd2 { Break the pin calmly. } 7... Bxd2+ { Trade before White gains more tempo. } 8. Nbxd2 { Develop while recapturing. } 8... d5 { Challenge the centre at once. } 9. exd5 { Open lines. } 9... Nxd5 { Recapture toward the centre. } 10. Qb3 { Pressure the centre and the queenside pawn. } 10... Na5 { Kick the queen and free the queenside. } 11. Qa4+ { Keep the queen active with check. } 11... Nc6 { Block and regroup. } 12. O-O { King to safety. } 12... O-O { Both kings safe — play for piece activity on the open board. } *

[Event "Italian Game — Pianissimo"]
[Opening "Italian Game: Giuoco Pianissimo"]

1. e4 { Claim the centre. } 1... e5 { Mirror. } 2. Nf3 { Develop with a threat. } 2... Nc6 { Defend e5. } 3. Bc4 { Italian bishop — eye f7. } 3... Bc5 { Mirror the bishop. } 4. d3 { Quiet clamp — no early fireworks. } 4... Nf6 { Develop and watch e4. } 5. O-O { Castle before manoeuvres. } 5... d6 { Support the centre. } 6. c3 { Prepare a later central break and a nest for the bishop. } 6... a6 { Make a nest for the bishop. } 7. Bb3 { Keep the Italian bishop on the diagonal. } 7... Ba7 { Tucked and safe. } 8. Nbd2 { Start the knight walk. } 8... O-O { King safety. } 9. Re1 { Support e4; free f1 for the knight. } 9... h6 { Soften back-rank and knight-hop ideas. } 10. Nf1 { Continue the walk toward g3. } 10... Be6 { Contest the diagonal and free the position. } 11. Ng3 { Classic Pianissimo setup — next Be3 or a central break when ready. } *
`

async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'

  const { createTree, mainlineSans, rekeyTree, treeFromPgn, treeFromMoveText } = await import('@atelier/chess')
  const { and, eq, ilike } = await import('drizzle-orm')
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

  function treesFromBlob(blob: string) {
    return blob
      .split(/(?=\[Event )/g)
      .map((chunk) => chunk.trim())
      .filter(Boolean)
      .map((chunk) => parse(chunk))
  }

  async function upsert(matchTitle: string, title: string, subtitle: string, copy: string, takeaway: string, treeIn: ReturnType<typeof parse>) {
    const { updateNode } = await import('@atelier/chess')
    let tree = treeIn
    const intro = copy.trim()
    if (intro && !(tree.nodes[tree.rootId]?.comment || '').trim()) {
      tree = updateNode(tree, tree.rootId, { comment: intro.slice(0, 1400) })
    }
    const [found] = await db.select().from(lessons).where(and(eq(lessons.userId, GUEST_USER_ID), ilike(lessons.title, matchTitle))).limit(1)
    if (found) {
      await db.update(lessons).set({ title, subtitle, copy, takeaway }).where(eq(lessons.id, found.id))
      await saveLessonTree(GUEST_USER_ID, found.id, tree)
      return { id: found.id, title, nodes: Object.keys(tree.nodes).length, mainline: mainlineSans(tree).join(' ') }
    }
    const id = await createLessonFromTree({ userId: GUEST_USER_ID, title, subtitle, copy, takeaway, tree })
    return { id, title, nodes: Object.keys(tree.nodes).length, mainline: mainlineSans(tree).join(' ') }
  }

  const results: unknown[] = []

  const qg = treesFromBlob(QUEENS_GAMBIT)
  results.push(await upsert(
    "Queen's Gambit repertoire%",
    "Queen's Gambit repertoire (MCO-15)",
    'Modern Chess Openings · Closed Games',
    'Before the moves: Queen’s Gambit from MCO — 1.d4 d5 2.c4. Declined main line first; Accepted and Exchange ideas live in the side branches.',
    'In the Declined, finish development before the minority attack or e4; in the Accepted, use the isolani actively.',
    qg[0]!,
  ))
  if (qg[1]) {
    results.push(await upsert(
      "Queen's Gambit Accepted%",
      "Queen's Gambit Accepted (MCO-15)",
      'Modern Chess Openings · Queen’s Gambit',
      'Chapter intro: QGA — Black snatches on c4 and aims for ...c5; White gets easy development and often an isolani middlegame.',
      'Don’t cling to the c4 pawn forever — complete development and challenge the centre.',
      qg[1]!,
    ))
  }

  const sic = treesFromBlob(SICILIAN)
  results.push(await upsert(
    'Sicilian Defense repertoire%',
    'Sicilian Defense repertoire (MCO-15)',
    'Modern Chess Openings · Semi-Open Games',
    'Before the moves: Open Sicilian from MCO — 1.e4 c5. Know your ...e5 vs ...e6 choice; the Najdorf English Attack is the main skeleton here.',
    'Know your …e5 vs …e6 choice; in the Najdorf, race on opposite wings after Be3/Qd2.',
    sic[0]!,
  ))
  if (sic[1]) {
    results.push(await upsert(
      'Sicilian Defense — Open%',
      'Sicilian Defense — Open skeleton (MCO-15)',
      'Modern Chess Openings · Sicilian Defense',
      'Chapter intro: Open Sicilian development drill — piece pressure before the queenside expands; meet early Nb5 ideas in time.',
      'Don’t let White’s early Nb5 ideas go unanswered; break with …d5 when ready.',
      sic[1]!,
    ))
  }

  const kid = treesFromBlob(KID)
  results.push(await upsert(
    "King's Indian Defense repertoire%",
    "King's Indian Defense repertoire (MCO-15)",
    'Modern Chess Openings · Indian Defenses',
    'Before the moves: Classical King’s Indian from MCO — fianchetto, castle, then strike with ...e5/...f5 while White expands on the queenside.',
    'When the centre closes, play …f5; restrain White’s queenside before you abandon the queenside entirely.',
    kid[0]!,
  ))
  if (kid[1]) {
    results.push(await upsert(
      "King's Indian — S%",
      "King's Indian — Sämisch sketch (MCO-15)",
      'Modern Chess Openings · King’s Indian',
      'Chapter intro: Sämisch (5.f3) — White clamps e4 and often castles long; expect a pawn-storm race after ...e5/...f5.',
      'Meet the Sämisch with timely …e5 and …f5; expect a pawn storm race.',
      kid[1]!,
    ))
  }

  const slav = treesFromBlob(SLAV)
  results.push(await upsert(
    'Slav Defense repertoire%',
    'Slav Defense repertoire (MCO-15)',
    'Modern Chess Openings · Closed Games',
    'Before the moves: Slav from MCO — support d5 with ...c6 and free the light-squared bishop. Main line ...dxc4 and Bf5 is the spine.',
    'Get the light-squared bishop outside the chain; meet a4 systems with solid …e6 development.',
    slav[0]!,
  ))
  if (slav[1]) {
    results.push(await upsert(
      'Slav Defense — Exchange%',
      'Slav Defense — Exchange Variation (MCO-15)',
      'Modern Chess Openings · Slav Defense',
      'Chapter intro: Exchange Slav — symmetrical pawns, unequal ambitions. Play for good-knight vs bad-bishop and minority pressure.',
      'Play for good-knight vs bad-bishop and minority pressure; don’t force tactics for their own sake.',
      slav[1]!,
    ))
  }

  const eng = treesFromBlob(ENGLISH)
  results.push(await upsert(
    'English Opening repertoire%',
    'English Opening repertoire (MCO-15)',
    'Modern Chess Openings · Flank Openings',
    'Before the moves: English Opening from MCO — 1.c4. Vs ...e5 know the ...Bb4/...e4 ideas; vs ...c5 the Symmetrical/Botvinnik plans apply.',
    'Vs …e5, know the …Bb4 / …e4 ideas; vs …c5, the Botvinnik clamp with e5 and Nge7 is a reliable plan.',
    eng[0]!,
  ))
  if (eng[1]) {
    results.push(await upsert(
      'English Opening — Symmetrical%',
      'English Opening — Symmetrical (MCO-15)',
      'Modern Chess Openings · English Opening',
      'Chapter intro: Symmetrical English with an early ...e5 Botvinnik setup — restrain b4 with ...a5, then choose your break.',
      'Restrain b4 with …a5, then choose between kingside expansion and central breaks.',
      eng[1]!,
    ))
  }

  const scan = treesFromBlob(SCANDINAVIAN)
  results.push(await upsert(
    'Scandinavian Defense repertoire%',
    'Scandinavian Defense repertoire (MCO-15)',
    'Modern Chess Openings · Semi-Open Games',
    'Before the moves: Scandinavian Defense from MCO — 1.e4 d5. The Classical queen check (...Qxd5–Qa5) is the main shell; the Modern (...Nf6) recovers without early queen walks. Branches live on the board.',
    'After …Qa5, nest with …c6 and finish development before …c5/…e5; in the Modern, pressure d4 with pieces, not premature pawn grabs.',
    scan[0]!,
  ))
  if (scan[1]) {
    results.push(await upsert(
      'Scandinavian Defense — Modern%',
      'Scandinavian Defense — Modern Variation (MCO-15)',
      'Modern Chess Openings · Scandinavian Defense',
      'Chapter intro: Modern Scandinavian (2…Nf6) — leave the queen home, fianchetto or develop quietly, and chip at White’s centre with piece pressure.',
      'Don’t rush …c5 until development is ready; meet c4/Nc3 space with timely …Bg4/…Nc6 ideas.',
      scan[1]!,
    ))
  }

  const ita = treesFromBlob(ITALIAN)
  results.push(await upsert(
    'Italian Game repertoire%',
    'Italian Game repertoire (MCO-15)',
    'Modern Chess Openings · Open Games',
    'Before the moves: Italian Game from MCO — develop the bishop to c4 and fight for the centre. The main line opens with a classical central break; quiet Pianissimo, Two Knights, and Evans ideas live as real side branches on the board (not move dumps in the notes).',
    'Know your pace: open the centre when Black’s king is slow, or clamp with d3 and reroute knights when you want a slow squeeze.',
    ita[0]!,
  ))
  if (ita[1]) {
    results.push(await upsert(
      'Italian Game — Pianissimo%',
      'Italian Game — Pianissimo (MCO-15)',
      'Modern Chess Openings · Italian Game',
      'Chapter intro: Giuoco Pianissimo — quiet clamp with d3, castle, then walk the queen’s knight toward the kingside. Notes explain the plan; every try is on the board.',
      'Reroute the knight (Nd2–f1–g3), tuck the bishop on a7/b3, and only open the centre when your pieces are ready.',
      ita[1]!,
    ))
  }

  const nimzo = treesFromBlob(NIMZO)
  results.push(await upsert(
    'Nimzo-Indian Defense repertoire%',
    'Nimzo-Indian Defense repertoire (MCO-15)',
    'Modern Chess Openings · Indian Defenses',
    'Before the moves: Nimzo-Indian from MCO — pin the knight on c3, restrain e4, and fight for the dark squares. Rubinstein (4.e3) is the main shell here; Classical 4.Qc2 lives as a side branch.',
    'Pin, castle, then chip with …c5/…d5 — trade on c3 only when the structure and activity compensate for the bishop pair.',
    nimzo[0]!,
  ))
  if (nimzo[1]) {
    results.push(await upsert(
      'Nimzo-Indian — Rubinstein%',
      'Nimzo-Indian — Rubinstein sketch (MCO-15)',
      'Modern Chess Openings · Nimzo-Indian',
      'Chapter intro: Rubinstein Nimzo — solid centre with e3/Bd3, then meet …c5/…d5. Notes explain the plan; hanging-pawn structures show up after the bishop trade.',
      'Accept the bishop pair only with a clear plan against Black’s pressure on the dark squares and hanging pawns.',
      nimzo[1]!,
    ))
  }

  console.log(JSON.stringify(results, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
