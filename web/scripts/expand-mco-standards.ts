/**
 * Bring every MCO shelf topic up to the reading standard:
 * idea-first notes, rejected tries as real branches, every ply commented.
 */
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
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      }
      if (!(key in process.env)) process.env[key] = value
    }
  } catch { /* optional */ }
}

/** Idea-first · branches on the board · every ply annotated. */
const BIRD = `[Event "Bird Opening repertoire"]
[Opening "Bird Opening"]

1. f4 { Bird — claim kingside space and play a Dutch with colours reversed. } 1... d5 { Classical answer — occupy the centre. } ( 1... e5 { From’s Gambit — sharp. } 2. fxe5 { Take the pawn. } 2... d6 { Open lines. } 3. exd6 { Cash in. } 3... Bxd6 { Develop with tempo ideas. } 4. Nf3 { Develop and watch g5. } 4... g5 { Thematic kingside grab — only if you know the forcing lines. } ) ( 1... c5 { Flank reply — Sicilian flavour. } 2. Nf3 { Natural development. } 2... Nc6 { Pressure the centre. } 3. e3 { Solid shell. } 3... g6 { Fianchetto plan. } 4. Be2 { Quiet development. } 4... Bg7 { Complete the fianchetto. } 5. O-O { King safety before the fight. } ) 2. Nf3 { Develop and support f4. } 2... Nf6 { Mirror development. } 3. e3 { Support f4; prepare b3/Bb2 or Be2. } 3... c5 { Chip the centre. } ( 3... g6 { Fianchetto vs the Bird. } 4. b3 { Queenside fianchetto. } 4... Bg7 { Complete Black’s fianchetto. } 5. Bb2 { Long diagonal. } 5... O-O { Castle. } 6. Be2 { Quiet development. } 6... c5 { Now chip. } 7. O-O { King safe. } 7... Nc6 { Natural pressure. } ) 4. b3 { Prepare Bb2. } 4... Nc6 { Pressure d4/e5. } 5. Bb5 { Pin the knight and fight for central control. } 5... Bd7 { Break the pin calmly. } 6. Bb2 { Long diagonal online. } 6... e6 { Solid centre. } 7. O-O { Castle before plans. } 7... Be7 { Develop. } 8. d3 { Clamp and free pieces. } 8... O-O { Both kings safe — next: Nbd2, Qe1–h4, or Ne5. } *

[Event "Bird Opening — From's Gambit"]
[Opening "Bird Opening: From's Gambit"]

1. f4 { Bird. } 1... e5 { From’s Gambit — open the game at once. } 2. fxe5 { Accept the challenge. } 2... d6 { Open lines for the pieces. } 3. exd6 { Take again. } 3... Bxd6 { Develop with bite. } 4. Nf3 { Natural development. } 4... g5 { Thematic grab — White must know the reply. } ( 4... Nf6 { Quieter development. } 5. d4 { Claim the centre. } 5... O-O { Castle. } 6. Bg5 { Pin and slow Black down. } ) 5. d4 { Meet the storm with a central stake. } 5... g4 { Kick the knight. } 6. Ne5 { Jump into the hole. } 6... Bxe5 { Trade the attacker. } 7. dxe5 { Recapture. } 7... Qxd1+ { Force the queen trade. } 8. Kxd1 { Endgame — White keeps the extra pawn for now. } *

[Event "Bird Opening — Sicilian-style"]
[Opening "Bird Opening"]

1. f4 { Bird. } 1... c5 { Flank counter. } 2. Nf3 { Develop. } 2... Nc6 { Pressure. } 3. e3 { Solid shell. } 3... g6 { Fianchetto. } 4. Be2 { Quiet development. } 4... Bg7 { Complete the fianchetto. } 5. O-O { Castle. } 5... d6 { Support the centre. } 6. d3 { Flexible clamp. } 6... e5 { Black stakes the centre. } 7. Nc3 { Develop. } 7... Nge7 { Toward the kingside. } 8. a4 { Restrain queenside expansion before choosing e4 or b3. } *
`

const LONDON = `[Event "London System repertoire"]
[Opening "London System"]

1. d4 { Queen’s pawn. } 1... d5 { Classical reply. } 2. Nf3 { Develop. } 2... Nf6 { Mirror. } 3. Bf4 { London bishop — develop, castle short, keep a solid e3–c3 shell. } 3... c5 { Immediate chip. } ( 3... e6 { Solid Classical shell. } 4. e3 { Support d4. } 4... Bd6 { Challenge the London bishop. } 5. Bg3 { Keep the diagonal. } 5... O-O { Castle. } 6. Nbd2 { Develop. } 6... c5 { Now chip. } 7. c3 { Solid triangle. } 7... Nc6 { Pressure. } 8. Bd3 { Aim at the kingside. } ) ( 3... Bf5 { Slav-like development. } 4. e3 { Support. } 4... e6 { Solid. } 5. c4 { Ask the centre. } 5... c6 { Support d5. } 6. Nc3 { Develop. } 6... Nbd7 { Natural. } 7. Qb3 { Pressure b7. } 7... Qb6 { Meet the queen. } ) 4. e3 { Support d4. } 4... Nc6 { Pressure. } 5. c3 { Triangle. } 5... Qb6 { Hit b2. } 6. Qb3 { Mirror the pressure. } 6... c4 { Close the queenside. } 7. Qc2 { Retreat with eyes on e4/Bf5. } 7... Bf5 { Develop with tempo ideas. } 8. Qc1 { Standard London queen dance after ...c4 — next: Nbd2, Be2, O-O. } *

[Event "London System vs King's Indian"]
[Opening "London System"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. Nf3 { Develop. } 2... g6 { Fianchetto. } 3. Bf4 { London vs KID setups. } 3... Bg7 { Complete the fianchetto. } 4. e3 { Solid shell. } 4... O-O { Castle. } 5. Be2 { Quiet development. } 5... d6 { Prepare ...e5. } 6. O-O { King safe. } 6... Nbd7 { Support the break. } 7. h3 { Nest for the bishop. } 7... Qe8 { Prepare ...e5 without blocking. } 8. c4 { Claim space. } 8... e5 { Thematic break — meet calmly; trade on e5 or keep the bishop useful on the h2–b8 diagonal. } *
`

const CARO = `[Event "Caro-Kann Defense repertoire"]
[Opening "Caro-Kann Defense"]

1. e4 { Claim the centre. } 1... c6 { Caro-Kann — prepare ...d5 without blocking the light-squared bishop. } 2. d4 { Take the centre. } 2... d5 { The Caro challenge. } 3. Nc3 { Classical. } ( 3. e5 { Advance Variation. } 3... Bf5 { Get the bishop out before ...e6. } 4. Nf3 { Develop. } 4... e6 { Solidify. } 5. Be2 { Quiet development. } 5... c5 { Chip the head of the pawn chain. } 6. Be3 { Support d4. } 6... Nd7 { Toward the centre. } ) ( 3. exd5 { Exchange. } 3... cxd5 { Recapture. } 4. Bd3 { Aim at the kingside. } 4... Nc6 { Develop. } 5. c3 { Solid. } 5... Nf6 { Develop. } 6. Bf4 { London-ish shell. } 6... Bg4 { Pin and free the position. } ) 3... dxe4 { Take on e4. } 4. Nxe4 { Recapture. } 4... Bf5 { Main Classical — bishop outside the chain. } 5. Ng3 { Gain a tempo. } 5... Bg6 { Keep the bishop. } 6. h4 { Probe the bishop. } 6... h6 { Nest. } 7. Nf3 { Develop. } 7... Nd7 { Support ...e5/...Ngf6. } 8. h5 { Fix the bishop. } 8... Bh7 { Tucked. } 9. Bd3 { Offer the trade. } 9... Bxd3 { Often best. } 10. Qxd3 { Recapture. } 10... e6 { Solid Caro shell — next: Ngf6, Bd6/Be7, O-O. } *

[Event "Caro-Kann Defense — Advance"]
[Opening "Caro-Kann Defense: Advance Variation"]

1. e4 { Centre. } 1... c6 { Caro. } 2. d4 { Centre. } 2... d5 { Challenge. } 3. e5 { Advance — gain space. } 3... Bf5 { Bishop out first. } 4. Nf3 { Develop. } 4... e6 { Solidify. } 5. Be2 { Quiet. } 5... c5 { Chip the chain. } 6. Be3 { Support d4. } 6... cxd4 { Open the c-file. } 7. Nxd4 { Recapture toward the centre. } 7... Ne7 { Toward f5/c6. } 8. O-O { Castle. } 8... Nbc6 { Fight the d4/e5 clamp with piece pressure. } *
`

const FRENCH = `[Event "French Defense repertoire"]
[Opening "French Defense"]

1. e4 { Centre. } 1... e6 { French — counter with ...d5 and a later ...c5 break. } 2. d4 { Take space. } 2... d5 { The French challenge. } 3. Nc3 { Classical. } ( 3. e5 { Advance. } 3... c5 { Chip at once. } 4. c3 { Support d4. } 4... Nc6 { Pressure. } 5. Nf3 { Develop. } 5... Qb6 { Hit d4/b2. } 6. a3 { Typical Advance queenside clamp. } 6... c4 { Close and expand. } 7. Nbd2 { Reroute. } 7... Na5 { Queenside space. } ) ( 3. Nd2 { Tarrasch. } 3... c5 { Immediate chip. } 4. exd5 { Open. } 4... exd5 { Recapture. } 5. Ngf3 { Develop. } 5... Nc6 { Pressure. } 6. Bb5 { Pin. } 6... Bd6 { Develop toward the kingside. } ) 3... Nf6 { Classical path. } ( 3... Bb4 { Winawer. } 4. e5 { Gain space. } 4... c5 { Chip. } 5. a3 { Ask the bishop. } 5... Bxc3+ { Trade. } 6. bxc3 { Recapture. } 6... Ne7 { Toward the kingside. } 7. Qg4 { Sharp Winawer start — know your ...O-O vs ...Qc7 choice. } ) 4. Bg5 { Pin. } 4... Be7 { Break the pin. } 5. e5 { Gain space. } 5... Nfd7 { Retreat with ...c5 ideas. } 6. Bxe7 { Trade. } 6... Qxe7 { Recapture. } 7. f4 { Support the wedge. } 7... O-O { Castle. } 8. Nf3 { Develop. } 8... c5 { Classical French — pressure d4 and prepare ...f6 later. } *

[Event "French Defense — Advance"]
[Opening "French Defense: Advance Variation"]

1. e4 { Centre. } 1... e6 { French. } 2. d4 { Space. } 2... d5 { Challenge. } 3. e5 { Advance wedge. } 3... c5 { Chip. } 4. c3 { Support. } 4... Nc6 { Pressure. } 5. Nf3 { Develop. } 5... Qb6 { Hit d4. } 6. a3 { Soften ...Nb4/...cxd4 ideas. } 6... Nh6 { Toward f5. } 7. Bd3 { Aim at the kingside. } 7... cxd4 { Open. } 8. cxd4 { Recapture. } 8... Nf5 { Hit d4 — White often meets this with Bxf5 or Be3. } *
`

const RUY = `[Event "Ruy Lopez repertoire"]
[Opening "Ruy Lopez"]

1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Develop with a threat. } 2... Nc6 { Defend. } 3. Bb5 { Ruy Lopez — pressure the defender of e5. } 3... a6 { Morphy — ask the bishop. } ( 3... Nf6 { Berlin — solid endgame path. } 4. O-O { Castle into the Berlin. } 4... Nxe4 { Take the pawn. } 5. d4 { Open the centre. } 5... Nd6 { Typical Berlin regroup. } 6. Bxc6 { Damage the structure. } 6... dxc6 { Recapture. } 7. dxe5 { Recover the pawn. } 7... Nf5 { Active knight. } 8. Qxd8+ { Queen trade. } 8... Kxd8 { Berlin endgame shell. } ) 4. Ba4 { Keep the bishop. } 4... Nf6 { Develop and eye e4. } 5. O-O { Castle. } 5... Be7 { Closed Spanish. } ( 5... Nxe4 { Open Spanish. } 6. d4 { Open the centre. } 6... b5 { Kick. } 7. Bb3 { Keep the bishop. } 7... d5 { Stake the centre. } ) 6. Re1 { Support e4. } 6... b5 { Expand. } 7. Bb3 { Nest. } 7... d6 { Solid centre. } 8. c3 { Prepare d4 and a nest for the bishop. } 8... O-O { Castle. } 9. h3 { Soften ...Bg4. } 9... Na5 { Kick the bishop. } 10. Bc2 { Keep the Spanish bishop. } 10... c5 { Chip the centre — classic Closed Ruy middlegame. } *

[Event "Ruy Lopez — Berlin sketch"]
[Opening "Ruy Lopez: Berlin Defense"]

1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nc6 { Defend. } 3. Bb5 { Ruy. } 3... Nf6 { Berlin. } 4. O-O { Castle. } 4... Nxe4 { Take. } 5. d4 { Open. } 5... Nd6 { Regroup. } 6. Bxc6 { Structure. } 6... dxc6 { Recapture. } 7. dxe5 { Pawn back. } 7... Nf5 { Active. } 8. Qxd8+ { Trade. } 8... Kxd8 { Berlin endgame — play for structure and the bishop pair ideas. } *
`

async function main() {
  loadEnv()
  process.env.DATABASE_URL ||= 'postgres://atelier:atelier@127.0.0.1:54329/atelier'

  const { createTree, mainlineSans, rekeyTree, treeFromPgn, treeFromMoveText, updateNode } = await import('@atelier/chess')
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

  const bird = treesFromBlob(BIRD)
  results.push(await upsert(
    'Bird Opening repertoire%',
    'Bird Opening repertoire (MCO-15)',
    'Modern Chess Openings · Flank Openings',
    'Before the moves: MCO’s Bird (1.f4) — claim kingside space, meet ...d5 with e3/b3 ideas, know From’s Gambit, and stay flexible vs ...c5. Side lines live as real branches on the board.',
    'In the classical Bird, castle then choose Ne5 or Qe1–h4; vs From’s, know the forcing lines before you accept.',
    bird[0]!,
  ))
  if (bird[1]) {
    results.push(await upsert(
      "Bird Opening — From%",
      "Bird Opening — From's Gambit (MCO-15)",
      'Modern Chess Openings · Bird Opening',
      'Chapter intro: From’s Gambit (1.f4 e5) is the sharp answer to the Bird. Accept only if you know the forcing lines — otherwise decline and transpose.',
      'If you accept, meet ...g5 with accurate central play; the queen trade often leaves an extra pawn for White.',
      bird[1]!,
    ))
  }
  if (bird[2]) {
    results.push(await upsert(
      'Bird Opening — Sicilian%',
      'Bird Opening — Sicilian-style (MCO-15)',
      'Modern Chess Openings · Bird Opening',
      'Chapter intro: vs 1.f4 c5, keep normal Bird development (Nf3/e3) and restrain the queenside; do not force the centre too early.',
      'Restrain ...b5 with a4 ideas, then choose between e4 and a queenside fianchetto.',
      bird[2]!,
    ))
  }

  const london = treesFromBlob(LONDON)
  results.push(await upsert(
    'London System repertoire%',
    'London System repertoire (MCO-15)',
    'Modern Chess Openings · Queen’s Pawn Games',
    'Before the moves: London System from MCO’s Queen’s Pawn family — Bf4 early, solid e3–c3 shell, and the queen dance vs ...Qb6/...c4. Branches show ...e6 and ...Bf5 plans.',
    'After the queen dance, finish development (Nbd2/Be2/O-O) before forcing the centre.',
    london[0]!,
  ))
  if (london[1]) {
    results.push(await upsert(
      "London System vs King%",
      "London System vs King's Indian (MCO-15)",
      'Modern Chess Openings · London System',
      'Chapter intro: when Black fianchettos against the London, keep Bf4 useful and meet ...e5 calmly without surrendering the dark squares.',
      'Meet ...e5 by trading or keeping the bishop on the long diagonal — don’t panic the structure.',
      london[1]!,
    ))
  }

  const caro = treesFromBlob(CARO)
  results.push(await upsert(
    'Caro-Kann Defense repertoire%',
    'Caro-Kann Defense repertoire (MCO-15)',
    'Modern Chess Openings · Semi-Open Games',
    'Before the moves: Capablanca-solid Caro-Kann from MCO — ...c6 and ...d5. Get the light-squared bishop out in the Classical, or chip the Advance with ...c5. Side lines are on the board.',
    'In the Classical, finish ...Ngf6 and castle before looking for ...c5; in the Advance, time ...c5 before White freezes the queenside.',
    caro[0]!,
  ))
  if (caro[1]) {
    results.push(await upsert(
      'Caro-Kann Defense — Advance%',
      'Caro-Kann Defense — Advance Variation (MCO-15)',
      'Modern Chess Openings · Caro-Kann',
      'Chapter intro: Advance Caro (3.e5) — develop ...Bf5 and break with ...c5 before White freezes the queenside.',
      'Fight the d4/e5 clamp with piece pressure; don’t rush pawn grabs that strand your king.',
      caro[1]!,
    ))
  }

  const french = treesFromBlob(FRENCH)
  results.push(await upsert(
    'French Defense repertoire%',
    'French Defense repertoire (MCO-15)',
    'Modern Chess Openings · Semi-Open Games',
    'Before the moves: French Defense from MCO — counter 1.e4 with ...e6/...d5. Know Classical, Advance, Tarrasch, and Winawer forks before you commit — they live as branches.',
    'Hit d4 with ...c5; in the Classical, prepare ...f6 only after development is ready.',
    french[0]!,
  ))
  if (french[1]) {
    results.push(await upsert(
      'French Defense — Advance%',
      'French Defense — Advance Variation (MCO-15)',
      'Modern Chess Openings · French Defense',
      'Chapter intro: Advance French — hit d4 with ...c5/...Qb6/...Nf5 and do not let White’s space advantage freeze you.',
      'Pressure d4 constantly; meet a3 clamps with ...c4/...Na5 or timely exchanges.',
      french[1]!,
    ))
  }

  const ruy = treesFromBlob(RUY)
  results.push(await upsert(
    'Ruy Lopez repertoire%',
    'Ruy Lopez repertoire (MCO-15)',
    'Modern Chess Openings · Open Games',
    'Before the moves: Ruy Lopez from MCO — 1.e4 e5 2.Nf3 Nc6 3.Bb5. The Closed Spanish is the main shell; Berlin and Open Spanish live as real branches on the board.',
    'In the Closed Spanish, finish ...Na5/...c5 only after castling; know the Berlin endgame before you grab on e4.',
    ruy[0]!,
  ))
  if (ruy[1]) {
    results.push(await upsert(
      'Ruy Lopez — Berlin%',
      'Ruy Lopez — Berlin sketch (MCO-15)',
      'Modern Chess Openings · Ruy Lopez',
      'Chapter intro: Berlin Defense — solid endgame path after the queen trade. Notes explain the plan; every ply is on the board.',
      'Play the Berlin endgame for structure and activity — don’t chase tactics that ruin the pawn shell.',
      ruy[1]!,
    ))
  }

  // Re-apply already-standard Italian / Nimzo / QG / Sicilian / KID / Slav / English from add-mco-openings.
  const { spawnSync } = await import('node:child_process')
  const rerun = spawnSync('./node_modules/.bin/tsx', ['scripts/add-mco-openings.ts'], {
    cwd: process.cwd(),
    env: process.env,
    encoding: 'utf8',
  })
  if (rerun.status !== 0) {
    console.error(rerun.stderr || rerun.stdout)
    throw new Error('add-mco-openings failed')
  }

  console.log(JSON.stringify({ upgraded: results, mcoOpeningsRerun: 'ok' }, null, 2))
  if (rerun.stdout) console.log(rerun.stdout)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
