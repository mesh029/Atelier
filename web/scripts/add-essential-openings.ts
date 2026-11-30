/**
 * Essential openings a high-level player ought to know (beyond our existing MCO set).
 * Sources: World Champion repertoire surveys; Candidates/Catalan-Grünfeld-Petroff usage;
 * 2000+ Lichess scoring (Réti/Catalan). Standard: idea-first notes, branches on board, every ply commented.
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

const SCOTCH = `[Event "Scotch Game repertoire"]
[Opening "Scotch Game"]

1. e4 { Claim the centre. } 1... e5 { Mirror. } 2. Nf3 { Develop with a threat. } 2... Nc6 { Defend. } 3. d4 { Scotch — open the centre at once. } 3... exd4 { Accept. } 4. Nxd4 { Recapture. } 4... Nf6 { Develop and hit e4. } ( 4... Bc5 { Classical Scotch — hit the knight. } 5. Be3 { Support d4. } 5... Qf6 { Pressure the centre. } 6. c3 { Solidify. } 6... Nge7 { Toward the centre. } 7. Bc4 { Develop with eyes on f7. } 7... O-O { Castle. } ) 5. Nxc6 { Trade toward the structure. } 5... bxc6 { Recapture toward the centre. } 6. e5 { Gain space and kick the knight. } 6... Qe7 { Pin ideas / pressure e5. } 7. Qe2 { Support the wedge. } 7... Nd5 { Central outpost. } 8. c4 { Ask the knight. } 8... Ba6 { Pin themes on the long diagonal. } 9. b3 { Soften the pin. } 9... O-O-O { Opposite-side race — classic Scotch middlegame. } *

[Event "Scotch Game — Classical"]
[Opening "Scotch Game"]

1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nc6 { Defend. } 3. d4 { Scotch. } 3... exd4 { Take. } 4. Nxd4 { Recapture. } 4... Bc5 { Hit the knight. } 5. Nb3 { Gain a tempo. } 5... Bb6 { Keep the diagonal. } 6. Nc3 { Develop. } 6... Nf6 { Hit e4. } 7. Qe2 { Support e4 quietly. } 7... O-O { Castle. } 8. Be3 { Challenge the bishop. } 8... d6 { Solid centre. } 9. O-O-O { Long castle — open-game race. } *
`

const PETROFF = `[Event "Petroff Defense repertoire"]
[Opening "Petroff Defense"]

1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nf6 { Petroff — counterattack e4 instead of defending with ...Nc6. } 3. Nxe5 { Take. } ( 3. d4 { Modern / Symmetrical try. } 3... Nxe4 { Take. } 4. Bd3 { Develop. } 4... d5 { Stake the centre. } 5. Nxe5 { Recapture ideas. } 5... Nd7 { Challenge the knight. } 6. Nxd7 { Trade. } 6... Bxd7 { Develop. } 7. O-O { Castle. } 7... Bd6 { Solid Petroff shell. } ) 3... d6 { Kick the knight. } 4. Nf3 { Retreat. } 4... Nxe4 { Recover the pawn. } 5. d4 { Claim space. } 5... d5 { Classical centre. } 6. Bd3 { Develop and eye the kingside. } 6... Bd6 { Develop. } 7. O-O { Castle. } 7... O-O { Mirror. } 8. c4 { Chip the centre. } 8... c6 { Solidify. } 9. cxd5 { Open. } 9... cxd5 { Recapture — balanced Petroff middlegame; play for tiny edges. } *

[Event "Petroff Defense — Classical sketch"]
[Opening "Petroff Defense"]

1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nf6 { Petroff. } 3. Nxe5 { Take. } 3... d6 { Kick. } 4. Nf3 { Back. } 4... Nxe4 { Equalise the material. } 5. Qe2 { Pin ideas — older Classical try. } 5... Qe7 { Break the pin. } 6. d3 { Kick the knight. } 6... Nf6 { Retreat. } 7. Bg5 { Pin. } 7... Qxe2+ { Queen trade. } 8. Bxe2 { Recapture. } 8... Be7 { Develop. } 9. Nc3 { Quiet endgame shell — know it so you aren’t surprised. } *
`

const CATALAN = `[Event "Catalan Opening repertoire"]
[Opening "Catalan Opening"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Toward QGD / Nimzo / Catalan. } 3. g3 { Catalan — fianchetto the light bishop for long-term pressure. } 3... d5 { Stake the centre. } 4. Bg2 { Long diagonal. } 4... Be7 { Develop. } 5. Nf3 { Develop. } 5... O-O { Castle. } 6. O-O { Castle. } 6... dxc4 { Open Catalan — take and hold for a moment. } ( 6... c6 { Closed Catalan shell. } 7. Qc2 { Pressure c4 ideas. } 7... Nbd7 { Support. } 8. Nbd2 { Recapture plan. } 8... b6 { Free the bishop. } 9. e4 { Central space. } ) 7. Qc2 { Recover c4 while keeping the Catalan bishop. } 7... a6 { Prepare ...b5. } 8. a4 { Restrain ...b5. } 8... Nc6 { Pressure d4. } 9. Qxc4 { Recapture. } 9... Qd5 { Offer a queen trade / central presence. } 10. Qd3 { Keep queens on if desired — Catalan pressure remains on the long diagonal. } *

[Event "Catalan Opening — Closed sketch"]
[Opening "Catalan Opening"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare. } 3. g3 { Catalan. } 3... d5 { Centre. } 4. Bg2 { Diagonal. } 4... Be7 { Develop. } 5. Nf3 { Develop. } 5... O-O { Castle. } 6. O-O { Castle. } 6... Nbd7 { Support ...c6/...c5. } 7. Qc2 { Flexible queen. } 7... c6 { Closed shell. } 8. Nbd2 { Toward e4. } 8... b6 { Free Bb7. } 9. e4 { Claim space — typical Closed Catalan plan. } *
`

const GRUNFELD = `[Event "Grünfeld Defense repertoire"]
[Opening "Grünfeld Defense"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... g6 { Fianchetto path. } 3. Nc3 { Develop. } 3... d5 { Grünfeld — strike the centre before White clamps with e4. } 4. cxd5 { Exchange. } 4... Nxd5 { Recapture. } 5. e4 { Big centre. } 5... Nxc3 { Trade. } 6. bxc3 { Recapture. } 6... Bg7 { Complete the fianchetto — pressure the centre. } 7. Nf3 { Develop. } 7... c5 { Chip the centre at once. } 8. Rb1 { Soften ...Qa5 ideas / support b-file. } 8... O-O { Castle. } 9. Be2 { Quiet development. } 9... cxd4 { Open. } 10. cxd4 { Recapture — Exchange Grünfeld: White’s centre vs Black’s piece pressure. } *

[Event "Grünfeld Defense — Russian sketch"]
[Opening "Grünfeld Defense"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... g6 { Fianchetto. } 3. Nc3 { Develop. } 3... d5 { Grünfeld. } 4. Nf3 { Develop first. } 4... Bg7 { Fianchetto. } 5. Qb3 { Russian System — pressure d5. } 5... dxc4 { Take. } 6. Qxc4 { Recapture. } 6... O-O { Castle. } 7. e4 { Big centre. } 7... a6 { Prepare ...b5. } 8. Be2 { Develop. } 8... b5 { Expand. } 9. Qb3 { Retreat. } 9... c5 { Chip — dynamic Grünfeld counterplay. } *
`

const QID = `[Event "Queen's Indian Defense repertoire"]
[Opening "Queen's Indian Defense"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare Indians. } 3. Nf3 { Anti-Nimzo move order. } 3... b6 { Queen’s Indian — fianchetto the light bishop. } 4. g3 { Catalan-style shell vs the QID. } ( 4. a3 { Petrosian — stop ...Bb4+. } 4... Bb7 { Diagonal. } 5. Nc3 { Develop. } 5... d5 { Central stake. } 6. cxd5 { Open. } 6... Nxd5 { Recapture. } 7. e3 { Solid. } 7... Be7 { Develop. } 8. Bb5+ { Check ideas. } 8... c6 { Block. } ) 4... Ba6 { Hit c4 before ...Bb7. } 5. b3 { Support c4. } 5... Bb4+ { Tempo. } 6. Bd2 { Block. } 6... Be7 { Regroup. } 7. Bg2 { Long diagonal. } 7... c6 { Solid. } 8. O-O { Castle. } 8... d5 { Classical QID centre — flexible and positional. } *

[Event "Queen's Indian — Classical sketch"]
[Opening "Queen's Indian Defense"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare. } 3. Nf3 { Anti-Nimzo. } 3... b6 { QID. } 4. e3 { Classical quiet shell. } 4... Bb7 { Diagonal. } 5. Bd3 { Develop. } 5... d5 { Centre. } 6. O-O { Castle. } 6... Bd6 { Toward the kingside. } 7. b3 { Support. } 7... O-O { Castle. } 8. Bb2 { Long diagonal. } 8... Nbd7 { Natural development — play for ...c5 or ...Ne4. } *
`

const SEMI_SLAV = `[Event "Semi-Slav Defense repertoire"]
[Opening "Semi-Slav Defense"]

1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Gambit. } 2... c6 { Slav move. } 3. Nf3 { Develop. } 3... Nf6 { Develop. } 4. Nc3 { Develop. } 4... e6 { Semi-Slav — support d5; bishop stays in for now. } 5. e3 { Meran / classical path. } ( 5. Bg5 { Botvinnik / Moscow complex. } 5... dxc4 { Sharp try. } 6. e4 { Big centre. } 6... b5 { Hold the pawn. } 7. e5 { Kick. } 7... h6 { Ask the bishop. } 8. Bh4 { Keep the pin. } 8... g5 { Botvinnik chaos — know the ideas before you enter. } ) 5... Nbd7 { Support ...dxc4 / ...Bd6. } 6. Bd3 { Develop. } 6... dxc4 { Meran start. } 7. Bxc4 { Recapture. } 7... b5 { Expand. } 8. Bd3 { Nest. } 8... a6 { Prepare ...c5. } 9. e4 { Space. } 9... c5 { Thematic Meran break. } *

[Event "Semi-Slav — Meran sketch"]
[Opening "Semi-Slav Defense"]

1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Ask. } 2... c6 { Slav. } 3. Nf3 { Develop. } 3... Nf6 { Develop. } 4. Nc3 { Develop. } 4... e6 { Semi-Slav. } 5. e3 { Quiet. } 5... Nbd7 { Support. } 6. Bd3 { Develop. } 6... dxc4 { Take. } 7. Bxc4 { Recapture. } 7... b5 { Expand. } 8. Bd3 { Back. } 8... Bb7 { Diagonal. } 9. O-O { Castle. } 9... a6 { Prepare ...c5 — Meran middlegame plans. } *
`

const BENONI = `[Event "Benoni Defense repertoire"]
[Opening "Modern Benoni"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... c5 { Benoni — unbalance at once. } 3. d5 { Gain space. } 3... e6 { Chip the wedge. } 4. Nc3 { Develop. } 4... exd5 { Open. } 5. cxd5 { Recapture. } 5... d6 { Modern Benoni shell. } 6. e4 { Big centre. } 6... g6 { Fianchetto. } 7. Nf3 { Develop. } 7... Bg7 { Complete. } 8. Be2 { Quiet. } 8... O-O { Castle. } 9. O-O { Castle. } 9... Re8 { Pressure e4. } 10. Nd2 { Support e4 / free f3. } 10... Nbd7 { Toward ...Ne5 / ...a6-b5 — classic Benoni queenside play. } *

[Event "Benoni Defense — Classical sketch"]
[Opening "Benoni Defense"]

1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... c5 { Benoni. } 3. d5 { Space. } 3... e6 { Chip. } 4. Nc3 { Develop. } 4... exd5 { Take. } 5. cxd5 { Recapture. } 5... d6 { Shell. } 6. e4 { Centre. } 6... g6 { Fianchetto. } 7. f4 { Four Pawns flavour — aggressive. } 7... Bg7 { Develop. } 8. Nf3 { Develop. } 8... O-O { Castle. } 9. Be2 { Develop. } 9... Re8 { Hit e4 before White castles long plans. } *
`

const RETI = `[Event "Réti Opening repertoire"]
[Opening "Réti Opening"]

1. Nf3 { Réti — flexible flank start; keep all central options. } 1... d5 { Classical reply. } ( 1... Nf6 { Symmetrical flexibility. } 2. c4 { English / Réti hybrid. } 2... e6 { Toward QGD / Catalan. } 3. g3 { Fianchetto. } 3... d5 { Centre. } 4. Bg2 { Diagonal. } 4... Be7 { Develop. } 5. O-O { Castle. } ) 2. c4 { Chip the centre from the flank. } 2... e6 { Solid. } ( 2... d4 { Close and grab space. } 3. b4 { Expand on the queenside. } 3... g6 { Fianchetto. } 4. Bb2 { Long diagonal. } 4... Bg7 { Complete. } 5. g3 { Double fianchetto ideas. } ) 3. g3 { Fianchetto. } 3... Nf6 { Develop. } 4. Bg2 { Diagonal. } 4... Be7 { Develop. } 5. O-O { Castle. } 5... O-O { Mirror. } 6. b3 { Queenside fianchetto. } 6... c5 { Chip. } 7. Bb2 { Long diagonal — Réti pressure without an early d4. } *

[Event "Réti Opening — vs ...d5"]
[Opening "Réti Opening"]

1. Nf3 { Réti. } 1... d5 { Centre. } 2. g3 { Quiet fianchetto first. } 2... Nf6 { Develop. } 3. Bg2 { Diagonal. } 3... c6 { Solid. } 4. O-O { Castle. } 4... Bf5 { Bishop out. } 5. d3 { Flexible. } 5... e6 { Solidify. } 6. Nbd2 { Toward e4. } 6... h6 { Nest. } 7. b3 { Prepare Bb2. } 7... Be7 { Develop. } 8. Bb2 { Diagonal — slow Réti squeeze. } *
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

  const jobs: Array<{
    match: string
    title: string
    subtitle: string
    copy: string
    takeaway: string
    tree: ReturnType<typeof parse>
  }> = []

  const pushBlob = (
    blob: string,
    rows: Array<{ match: string; title: string; subtitle: string; copy: string; takeaway: string }>,
  ) => {
    const trees = treesFromBlob(blob)
    rows.forEach((row, index) => {
      const tree = trees[index]
      if (tree) jobs.push({ ...row, tree })
    })
  }

  pushBlob(SCOTCH, [
    {
      match: 'Scotch Game repertoire%',
      title: 'Scotch Game repertoire (MCO-15)',
      subtitle: 'Modern Chess Openings · Open Games',
      copy: 'Before the moves: Scotch Game — 1.e4 e5 2.Nf3 Nc6 3.d4. Kasparov revived it at the top; open the centre early and know the 4...Nf6 and 4...Bc5 branches on the board.',
      takeaway: 'After 4.Nxd4, decide between the structural 4...Nf6 lines and the Classical 4...Bc5 — don’t mix the plans.',
    },
    {
      match: 'Scotch Game — Classical%',
      title: 'Scotch Game — Classical (MCO-15)',
      subtitle: 'Modern Chess Openings · Scotch Game',
      copy: 'Chapter intro: Classical Scotch with ...Bc5 — White often gains a tempo with Nb3 and may castle long. Notes explain the race; every try is on the board.',
      takeaway: 'When White castles long, race on the queenside; don’t drift into a slow plan after opening the centre.',
    },
  ])

  pushBlob(PETROFF, [
    {
      match: 'Petroff Defense repertoire%',
      title: 'Petroff Defense repertoire (MCO-15)',
      subtitle: 'Modern Chess Openings · Open Games',
      copy: 'Before the moves: Petroff (Russian) — 1.e4 e5 2.Nf3 Nf6. Elite solid reply used by Karpov and Kramnik. Main line after 3.Nxe5; the 3.d4 path lives as a branch.',
      takeaway: 'Equalise cleanly, then play for tiny structural edges — don’t invent sharp adventures without a reason.',
    },
    {
      match: 'Petroff Defense — Classical%',
      title: 'Petroff Defense — Classical sketch (MCO-15)',
      subtitle: 'Modern Chess Openings · Petroff Defense',
      copy: 'Chapter intro: Classical 5.Qe2 Petroff — often leads to an early queen trade. Know the quiet shell so surprise weapons don’t rattle you.',
      takeaway: 'After the queen trade, develop calmly; the “drawish” label still requires accurate piece placement.',
    },
  ])

  pushBlob(CATALAN, [
    {
      match: 'Catalan Opening repertoire%',
      title: 'Catalan Opening repertoire (MCO-15)',
      subtitle: 'Modern Chess Openings · Closed Games',
      copy: 'Before the moves: Catalan — fianchetto the light bishop and pressure the long diagonal. Open (...dxc4) and Closed (...c6) plans both matter at high level (Kramnik, Carlsen).',
      takeaway: 'In the Open Catalan, recover c4 without surrendering the bishop’s pressure; in the Closed, prepare e4 carefully.',
    },
    {
      match: 'Catalan Opening — Closed%',
      title: 'Catalan Opening — Closed sketch (MCO-15)',
      subtitle: 'Modern Chess Openings · Catalan Opening',
      copy: 'Chapter intro: Closed Catalan — Black keeps a solid ...c6 shell while White builds toward e4. Notes explain the squeeze; branches stay on the board.',
      takeaway: 'Time e4 when your pieces support it — a premature break hands Black easy equality.',
    },
  ])

  pushBlob(GRUNFELD, [
    {
      match: 'Grünfeld Defense repertoire%',
      title: 'Grünfeld Defense repertoire (MCO-15)',
      subtitle: 'Modern Chess Openings · Indian Defenses',
      copy: 'Before the moves: Grünfeld — allow White a big centre, then chip it with ...c5 and piece pressure. Exchange main line first; Russian System as a side chapter.',
      takeaway: 'Pressure the centre immediately after the Exchange; don’t let White consolidate e4–d4 for free.',
    },
    {
      match: 'Grünfeld Defense — Russian%',
      title: 'Grünfeld Defense — Russian sketch (MCO-15)',
      subtitle: 'Modern Chess Openings · Grünfeld Defense',
      copy: 'Chapter intro: Russian System (5.Qb3) — White pressures d5 early. Black’s ...b5/...c5 counterplay is the thematic answer.',
      takeaway: 'Meet Qb3 systems with timely queenside expansion; don’t cling to the c4 pawn forever.',
    },
  ])

  pushBlob(QID, [
    {
      match: "Queen's Indian Defense repertoire%",
      title: "Queen's Indian Defense repertoire (MCO-15)",
      subtitle: 'Modern Chess Openings · Indian Defenses',
      copy: 'Before the moves: Queen’s Indian — 3.Nf3 b6 after 1.d4 Nf6 2.c4 e6. Karpov’s flexible anti-Nimzo weapon. Fianchetto ideas and ...Ba6 branches live on the board.',
      takeaway: 'Keep the light-squared bishop useful; choose between ...Ba6 pressure and classical ...Bb7/...d5 setups.',
    },
    {
      match: "Queen's Indian — Classical%",
      title: "Queen's Indian — Classical sketch (MCO-15)",
      subtitle: 'Modern Chess Openings · Queen’s Indian',
      copy: 'Chapter intro: Classical quiet QID with e3/Bd3 — positional manoeuvring over early fireworks. Notes explain the plan; every ply is annotated.',
      takeaway: 'Play for ...c5 or ...Ne4 only after development is complete — don’t force the break.',
    },
  ])

  pushBlob(SEMI_SLAV, [
    {
      match: 'Semi-Slav Defense repertoire%',
      title: 'Semi-Slav Defense repertoire (MCO-15)',
      subtitle: 'Modern Chess Openings · Closed Games',
      copy: 'Before the moves: Semi-Slav — ...c6 and ...e6 supporting d5. Meran is the main shell here; Botvinnik/Moscow chaos lives as a real branch for awareness.',
      takeaway: 'In the Meran, time ...c5 after ...b5/...a6; don’t enter Botvinnik lines without knowing the forcing ideas.',
    },
    {
      match: 'Semi-Slav — Meran%',
      title: 'Semi-Slav — Meran sketch (MCO-15)',
      subtitle: 'Modern Chess Openings · Semi-Slav',
      copy: 'Chapter intro: Meran — ...dxc4, ...b5, and the ...c5 break. Top-level workhorse structure every strong player must recognise.',
      takeaway: 'Get ...c5 in before White clamps the queenside; watch the e4–e5 space grabs.',
    },
  ])

  pushBlob(BENONI, [
    {
      match: 'Benoni Defense repertoire%',
      title: 'Benoni Defense repertoire (MCO-15)',
      subtitle: 'Modern Chess Openings · Indian Defenses',
      copy: 'Before the moves: Modern Benoni — 1.d4 Nf6 2.c4 c5 3.d5 e6. Unbalanced structures strong players must handle from either side.',
      takeaway: 'Play for ...a6-b5 and piece pressure on e4; don’t sit passively under White’s space advantage.',
    },
    {
      match: 'Benoni Defense — Classical%',
      title: 'Benoni Defense — Classical sketch (MCO-15)',
      subtitle: 'Modern Chess Openings · Benoni Defense',
      copy: 'Chapter intro: sharper Benoni with an early f4 — know the ideas so aggressive White tries don’t catch you cold.',
      takeaway: 'Hit e4 with ...Re8/...Nbd7-e5 ideas before White’s pawn storm lands.',
    },
  ])

  pushBlob(RETI, [
    {
      match: 'Réti Opening repertoire%',
      title: 'Réti Opening repertoire (MCO-15)',
      subtitle: 'Modern Chess Openings · Flank Openings',
      copy: 'Before the moves: Réti — 1.Nf3. Flexible flank start that scores strongly in 2000+ online data. Chip with c4, fianchetto, and keep central options open.',
      takeaway: 'Don’t rush d4 unless the structure asks for it — Réti strength is flexible pressure.',
    },
    {
      match: 'Réti Opening — vs%',
      title: 'Réti Opening — vs ...d5 (MCO-15)',
      subtitle: 'Modern Chess Openings · Réti Opening',
      copy: 'Chapter intro: quiet Réti vs ...d5 with a double-fianchetto flavour — slow squeeze rather than early central clash.',
      takeaway: 'Manoeuvre toward e4/c4 breaks only when your bishops are biting.',
    },
  ])

  const results = []
  for (const job of jobs) {
    results.push(await upsert(job.match, job.title, job.subtitle, job.copy, job.takeaway, job.tree))
  }

  console.log(JSON.stringify({ added: results.length, results }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
