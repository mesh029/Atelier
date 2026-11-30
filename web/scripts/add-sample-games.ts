/**
 * Illustrative sample/model games for essential openings.
 * Titles include "Sample game" so they land in the Games lane (not book chapters).
 * Standard: idea-first notes on every ply; plans survive the opening.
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

/** Each blob is one fully annotated illustrative game. */
const GAMES: Array<{
  match: string
  title: string
  subtitle: string
  copy: string
  takeaway: string
  pgn: string
}> = [
  {
    match: 'Sample game — Scotch%',
    title: 'Sample game — Scotch illustration',
    subtitle: 'MODEL GAME · Scotch Game',
    copy: 'Sample game: Scotch Game illustration — White opens the centre with 3.d4 and races into an opposite-side middlegame. Watch how the open e-file and queenside majority ideas appear after the early trades.',
    takeaway: 'In the Scotch, open lines favour the side that finishes development first — castle with a plan, not by habit.',
    pgn: `[Event "Sample game — Scotch illustration"]
[Opening "Scotch Game"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Scotch illustration. White opens the centre early; Black must choose between ...Nf6 structures and ...Bc5 classical setups. }
1. e4 { Claim the centre. } 1... e5 { Mirror. } 2. Nf3 { Develop with a threat. } 2... Nc6 { Defend e5. } 3. d4 { Scotch — open the centre now. } 3... exd4 { Accept the challenge. } 4. Nxd4 { Recapture toward the middle. } 4... Nf6 { Hit e4 and develop. } 5. Nxc6 { Change the structure. } 5... bxc6 { Recapture toward the centre. } 6. e5 { Gain space and kick the knight. } 6... Qe7 { Pin ideas against e5. } 7. Qe2 { Support the wedge. } 7... Nd5 { Central outpost. } 8. c4 { Ask the knight a question. } 8... Nb6 { Retreat with ...Ba6 ideas. } 9. Nc3 { Develop. } 9... Ba6 { Pin themes on the a6–f1 diagonal. } 10. b3 { Soften the pin. } 10... O-O-O { Opposite-side race — the Scotch middlegame begins. } 11. Bb2 { Long diagonal. } 11... Re8 { Pressure e5. } 12. O-O-O { White joins the race. } 12... g6 { Prepare ...Bg7. } 13. f4 { Support e5 and grab kingside space. } 13... Bg7 { Pressure the long diagonal. } 14. Qf2 { Untangle and eye the queenside. } 14... d6 { Chip the wedge. } 15. exd6 { Open the e-file. } 15... Qxe2 { Trade queens into a dynamic endgame. } 16. Bxe2 { Recapture. } 16... cxd6 { Structure settled — White’s queenside majority vs Black’s central mass. } *`,
  },
  {
    match: 'Sample game — Petroff%',
    title: 'Sample game — Petroff illustration',
    subtitle: 'MODEL GAME · Petroff Defense',
    copy: 'Sample game: Petroff illustration — Black equalises by counterattacking e4, then plays for a tiny structural edge in a symmetrical shell. This is the “elite solid” feeling Karpov and Kramnik trusted.',
    takeaway: 'In the Petroff, don’t invent drama — finish development, then squeeze the smallest weakness.',
    pgn: `[Event "Sample game — Petroff illustration"]
[Opening "Petroff Defense"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Petroff illustration. Black hits e4 at once and steers toward a classical equalising structure. }
1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nf6 { Petroff — counterattack. } 3. Nxe5 { Take. } 3... d6 { Kick the knight. } 4. Nf3 { Retreat. } 4... Nxe4 { Recover the pawn. } 5. d4 { Claim space. } 5... d5 { Classical centre. } 6. Bd3 { Develop and aim kingside. } 6... Bd6 { Develop. } 7. O-O { Castle. } 7... O-O { Mirror. } 8. c4 { Chip. } 8... c6 { Solidify. } 9. cxd5 { Open. } 9... cxd5 { Recapture. } 10. Nc3 { Develop. } 10... Nxc3 { Trade toward a fixed structure. } 11. bxc3 { Recapture. } 11... Bg4 { Pin. } 12. Rb1 { Soften b7. } 12... Qc7 { Flexible queen. } 13. h3 { Ask the bishop. } 13... Bh5 { Keep the pin. } 14. Rb5 { Pressure d5 / queenside. } 14... Nd7 { Defend and prepare ...Nb6. } 15. c4 { Chip again. } 15... dxc4 { Open. } 16. Bxc4 { Recapture — tiny initiative for White; Black remains solid. } *`,
  },
  {
    match: 'Sample game — Catalan%',
    title: 'Sample game — Catalan illustration',
    subtitle: 'MODEL GAME · Catalan Opening',
    copy: 'Sample game: Catalan illustration — White’s fianchetto bishop pressures the long diagonal while Black grabs on c4. Watch how recovering the pawn without blunting the bishop is the whole story.',
    takeaway: 'In the Open Catalan, regain c4 on your terms — the bishop on g2 is the long-term asset.',
    pgn: `[Event "Sample game — Catalan illustration"]
[Opening "Catalan Opening"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Catalan illustration. Fianchetto pressure meets the Open Catalan pawn grab. }
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Toward Catalan / QGD. } 3. g3 { Catalan. } 3... d5 { Centre. } 4. Bg2 { Long diagonal. } 4... Be7 { Develop. } 5. Nf3 { Develop. } 5... O-O { Castle. } 6. O-O { Castle. } 6... dxc4 { Open Catalan. } 7. Qc2 { Recover c4 and keep the bishop. } 7... a6 { Prepare ...b5. } 8. a4 { Restrain. } 8... Nc6 { Pressure d4. } 9. Qxc4 { Recapture. } 9... Qd5 { Centralise / offer trade. } 10. Nbd2 { Develop without rushing the trade. } 10... Rd8 { Pressure d4. } 11. e3 { Solidify. } 11... Qh5 { Swing to the kingside. } 12. b3 { Support. } 12... e5 { Chip the centre. } 13. Bb2 { Diagonal online. } 13... exd4 { Open. } 14. Nxd4 { Recapture. } 14... Nxd4 { Trade. } 15. Bxd4 { Recapture — Catalan bishop pair vs Black’s open files. } 15... c5 { Chip again. } 16. Bb2 { Keep the diagonal biting. } *`,
  },
  {
    match: 'Sample game — Grünfeld%',
    title: 'Sample game — Grünfeld illustration',
    subtitle: 'MODEL GAME · Grünfeld Defense',
    copy: 'Sample game: Grünfeld illustration — Black allows a big White centre, then chips it with ...c5 and piece pressure. The Exchange structure is the high-level battleground Fischer and Kasparov lived in.',
    takeaway: 'After the Exchange Grünfeld, hit the centre immediately — delay lets White consolidate e4–d4.',
    pgn: `[Event "Sample game — Grünfeld illustration"]
[Opening "Grünfeld Defense"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Exchange Grünfeld illustration. White builds a broad centre; Black undermines it. }
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... g6 { Fianchetto path. } 3. Nc3 { Develop. } 3... d5 { Grünfeld strike. } 4. cxd5 { Exchange. } 4... Nxd5 { Recapture. } 5. e4 { Big centre. } 5... Nxc3 { Trade. } 6. bxc3 { Recapture. } 6... Bg7 { Pressure the centre. } 7. Nf3 { Develop. } 7... c5 { Chip at once. } 8. Rb1 { Soften ...Qa5 / support the b-file. } 8... O-O { Castle. } 9. Be2 { Quiet development. } 9... cxd4 { Open. } 10. cxd4 { Recapture. } 10... Qa5+ { Check and activate. } 11. Bd2 { Block. } 11... Qxa2 { Grab — dynamic compensation themes. } 12. O-O { King safe; hunt the queen later. } 12... Bg4 { Pin. } 13. Bg5 { Counter-pin ideas / pressure. } 13... h6 { Ask. } 14. Bh4 { Keep pressure. } 14... g5 { Kick. } 15. Bg3 { Diagonal still useful. } 15... Nc6 { Pressure d4 — the Grünfeld fight for the centre continues. } *`,
  },
  {
    match: "Sample game — Queen's Indian%",
    title: "Sample game — Queen's Indian illustration",
    subtitle: 'MODEL GAME · Queen’s Indian Defense',
    copy: 'Sample game: Queen’s Indian illustration — Black fianchettos the light bishop and keeps a flexible centre. Karpov-style play: small improvements, then a timely ...c5 or ...d5.',
    takeaway: 'In the QID, don’t rush the break — place the bishop usefully, then choose ...c5 or ...d5 when ready.',
    pgn: `[Event "Sample game — Queen's Indian illustration"]
[Opening "Queen's Indian Defense"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Queen’s Indian illustration. Flexible development first; the central break comes later. }
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare Indians. } 3. Nf3 { Anti-Nimzo. } 3... b6 { Queen’s Indian. } 4. g3 { Fianchetto shell. } 4... Ba6 { Hit c4. } 5. b3 { Support. } 5... Bb4+ { Tempo. } 6. Bd2 { Block. } 6... Be7 { Regroup. } 7. Bg2 { Diagonal. } 7... c6 { Solid. } 8. O-O { Castle. } 8... d5 { Classical stake. } 9. Qc2 { Flexible queen. } 9... Nbd7 { Support. } 10. Rd1 { Pressure the d-file. } 10... O-O { Castle. } 11. a4 { Soften ...b5 ideas. } 11... Qc7 { Flexible. } 12. Bf4 { Develop with tempo ideas. } 12... Bd6 { Offer a trade. } 13. Bxd6 { Trade. } 13... Qxd6 { Recapture. } 14. Nbd2 { Toward e4. } 14... Rac8 { Prepare ...c5. } 15. e4 { Central space. } 15... dxe4 { Open. } 16. Nxe4 { Recapture — QID middlegame with clear plans for both sides. } *`,
  },
  {
    match: 'Sample game — Semi-Slav%',
    title: 'Sample game — Semi-Slav Meran illustration',
    subtitle: 'MODEL GAME · Semi-Slav Defense',
    copy: 'Sample game: Semi-Slav Meran illustration — ...dxc4, ...b5, and the thematic ...c5 break. This structure is a top-level workhorse; know the timing of the break.',
    takeaway: 'In the Meran, get ...c5 in before White clamps the queenside — tempo on the break matters.',
    pgn: `[Event "Sample game — Semi-Slav Meran illustration"]
[Opening "Semi-Slav Defense"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Meran illustration. Black expands on the queenside then breaks with ...c5. }
1. d4 { Queen’s pawn. } 1... d5 { Centre. } 2. c4 { Ask. } 2... c6 { Slav move. } 3. Nf3 { Develop. } 3... Nf6 { Develop. } 4. Nc3 { Develop. } 4... e6 { Semi-Slav. } 5. e3 { Meran path. } 5... Nbd7 { Support. } 6. Bd3 { Develop. } 6... dxc4 { Take. } 7. Bxc4 { Recapture. } 7... b5 { Expand. } 8. Bd3 { Nest. } 8... a6 { Prepare ...c5. } 9. e4 { Space. } 9... c5 { Thematic break. } 10. e5 { Kick. } 10... cxd4 { Open. } 11. Nxb5 { Tactical try. } 11... axb5 { Take. } 12. exf6 { Capture. } 12... gxf6 { Recapture. } 13. O-O { Castle into the mess. } 13... Qb6 { Pressure. } 14. Qe2 { Centralise. } 14... b4 { Gain space. } 15. Rd1 { Pressure d4. } 15... Bc5 { Develop with bite — Meran dynamism on display. } *`,
  },
  {
    match: 'Sample game — Benoni%',
    title: 'Sample game — Benoni illustration',
    subtitle: 'MODEL GAME · Benoni Defense',
    copy: 'Sample game: Modern Benoni illustration — unbalanced pawn structure, White’s space vs Black’s queenside play and pressure on e4. Strong players must handle this from either side.',
    takeaway: 'As Black, don’t sit under the space disadvantage — prepare ...a6-b5 and piece hits on e4.',
    pgn: `[Event "Sample game — Benoni illustration"]
[Opening "Modern Benoni"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Modern Benoni illustration. Space for White; counterplay for Black. }
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... c5 { Benoni. } 3. d5 { Gain space. } 3... e6 { Chip. } 4. Nc3 { Develop. } 4... exd5 { Open. } 5. cxd5 { Recapture. } 5... d6 { Shell. } 6. e4 { Big centre. } 6... g6 { Fianchetto. } 7. Nf3 { Develop. } 7... Bg7 { Complete. } 8. Be2 { Quiet. } 8... O-O { Castle. } 9. O-O { Castle. } 9... Re8 { Pressure e4. } 10. Nd2 { Support e4. } 10... Nbd7 { Toward e5. } 11. a4 { Restrain ...b5. } 11... Ne5 { Outpost. } 12. Ra3 { Lift / defend. } 12... a6 { Prepare ...b5 anyway. } 13. f4 { Kick the knight. } 13... Ned7 { Retreat. } 14. Kh1 { Soften tactics. } 14... Rb8 { Support ...b5. } 15. a5 { Clamp. } 15... b5 { Break anyway — classic Benoni queenside play. } *`,
  },
  {
    match: 'Sample game — Réti%',
    title: 'Sample game — Réti illustration',
    subtitle: 'MODEL GAME · Réti Opening',
    copy: 'Sample game: Réti illustration — White chips from the flank with c4 and double-fianchetto pressure instead of an early d4. The squeeze is the point.',
    takeaway: 'In the Réti, keep central options open — pressure first, commit the d-pawn only when the structure asks for it.',
    pgn: `[Event "Sample game — Réti illustration"]
[Opening "Réti Opening"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Réti illustration. Flank pressure and flexible central breaks. }
1. Nf3 { Réti start. } 1... d5 { Classical reply. } 2. c4 { Chip from the flank. } 2... e6 { Solid. } 3. g3 { Fianchetto. } 3... Nf6 { Develop. } 4. Bg2 { Diagonal. } 4... Be7 { Develop. } 5. O-O { Castle. } 5... O-O { Mirror. } 6. b3 { Queenside fianchetto. } 6... c5 { Chip. } 7. Bb2 { Long diagonal. } 7... Nc6 { Pressure. } 8. e3 { Solidify. } 8... b6 { Free Bb7. } 9. Nc3 { Develop. } 9... Bb7 { Diagonal. } 10. cxd5 { Open. } 10... Nxd5 { Recapture. } 11. Nxd5 { Trade. } 11... Qxd5 { Centralise. } 12. d4 { Now the central break — timed after development. } 12... Rfd8 { Pressure. } 13. Ne5 { Outpost. } 13... Qd6 { Keep contact. } 14. Nxc6 { Trade. } 14... Bxc6 { Recapture. } 15. Bxc6 { Trade bishops. } 15... Qxc6 { Recapture — Réti pressure converted into a clean structure fight. } *`,
  },
  {
    match: 'Sample game — Sicilian Najdorf%',
    title: 'Sample game — Sicilian Najdorf illustration',
    subtitle: 'MODEL GAME · Sicilian Defense',
    copy: 'Sample game: Najdorf English Attack illustration — opposite-side castling race. The Sicilian every strong player must recognise from both sides.',
    takeaway: 'In the English Attack, race honestly — slow moves on the wrong wing lose the initiative.',
    pgn: `[Event "Sample game — Sicilian Najdorf illustration"]
[Opening "Sicilian Defense: Najdorf"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Najdorf English Attack illustration. Opposite-side race after Be3/Qd2. }
1. e4 { Centre. } 1... c5 { Sicilian. } 2. Nf3 { Develop. } 2... d6 { Najdorf gateway. } 3. d4 { Open. } 3... cxd4 { Take. } 4. Nxd4 { Recapture. } 4... Nf6 { Develop. } 5. Nc3 { Develop. } 5... a6 { Najdorf — restrain Nb5. } 6. Be3 { English Attack. } 6... e5 { Stake space. } 7. Nb3 { Retreat. } 7... Be6 { Develop. } 8. f3 { Clamp and prepare Qd2. } 8... Be7 { Develop. } 9. Qd2 { Toward long castle. } 9... O-O { Castle short. } 10. O-O-O { Race on. } 10... Nbd7 { Support ...b5. } 11. g4 { Kingside storm. } 11... b5 { Queenside storm. } 12. g5 { Kick. } 12... b4 { Counter-kick. } 13. Ne2 { Retreat. } 13... Ne8 { Regroup. } 14. f4 { Open lines. } 14... a5 { Continue the race. } 15. f5 { Clamp the bishop. } 15... a4 { Push. } 16. Nbd4 { Jump back — both attacks are real. } *`,
  },
  {
    match: 'Sample game — Nimzo%',
    title: 'Sample game — Nimzo-Indian illustration',
    subtitle: 'MODEL GAME · Nimzo-Indian Defense',
    copy: 'Sample game: Nimzo-Indian illustration — the pin on c3, the fight for e4, and the moment Black trades on c3 for structure and activity.',
    takeaway: 'Trade on c3 only when the structure and activity compensate for White’s bishop pair.',
    pgn: `[Event "Sample game — Nimzo-Indian illustration"]
[Opening "Nimzo-Indian Defense"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Nimzo illustration. Pin, castle, chip — then decide on the bishop trade. }
1. d4 { Queen’s pawn. } 1... Nf6 { Flexible. } 2. c4 { Space. } 2... e6 { Prepare Nimzo. } 3. Nc3 { Develop. } 3... Bb4 { Pin and restrain e4. } 4. e3 { Rubinstein. } 4... O-O { Castle. } 5. Bd3 { Aim kingside. } 5... c5 { Chip. } 6. Nf3 { Develop. } 6... d5 { Central challenge. } 7. O-O { Castle. } 7... dxc4 { Release. } 8. Bxc4 { Recapture. } 8... Nc6 { Pressure d4. } 9. a3 { Ask the bishop. } 9... Bxc3 { Trade for structure. } 10. bxc3 { Recapture. } 10... Qc7 { Flexible queen. } 11. Bd3 { Re-aim. } 11... e5 { Strike while the centre is fluid. } 12. Qc2 { Support e4 ideas. } 12... Re8 { Pressure. } 13. e4 { Claim space. } 13... cxd4 { Open. } 14. cxd4 { Recapture. } 14... Bg4 { Pin. } 15. Bb2 { Diagonal. } 15... Rac8 { Nimzo middlegame — activity vs bishop pair. } *`,
  },
  {
    match: 'Sample game — Ruy Lopez%',
    title: 'Sample game — Ruy Lopez Closed illustration',
    subtitle: 'MODEL GAME · Ruy Lopez',
    copy: 'Sample game: Closed Ruy Lopez illustration — the slow Spanish build with c3, h3, and the ...Na5/...c5 plan. The backbone of 1.e4 e5 at high level.',
    takeaway: 'In the Closed Spanish, finish the manoeuvre (...Na5, ...c5) only after castling — patience is the skill.',
    pgn: `[Event "Sample game — Ruy Lopez Closed illustration"]
[Opening "Ruy Lopez"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Closed Ruy illustration. Slow build, then the thematic queenside break. }
1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nc6 { Defend. } 3. Bb5 { Ruy Lopez. } 3... a6 { Morphy. } 4. Ba4 { Keep the bishop. } 4... Nf6 { Develop. } 5. O-O { Castle. } 5... Be7 { Closed Spanish. } 6. Re1 { Support e4. } 6... b5 { Expand. } 7. Bb3 { Nest. } 7... d6 { Solid. } 8. c3 { Prepare d4 and a nest. } 8... O-O { Castle. } 9. h3 { Soften ...Bg4. } 9... Na5 { Kick the bishop. } 10. Bc2 { Keep the Spanish bishop. } 10... c5 { Chip. } 11. d4 { Central break. } 11... Qc7 { Flexible. } 12. Nbd2 { Knight walk begins. } 12... Nc6 { Regroup. } 13. d5 { Close and gain space. } 13... Nd8 { Reroute. } 14. a4 { Chip the queenside. } 14... Rb8 { Support. } 15. b4 { Space — classic Spanish squeeze ideas. } *`,
  },
  {
    match: 'Sample game — Italian%',
    title: 'Sample game — Italian Pianissimo illustration',
    subtitle: 'MODEL GAME · Italian Game',
    copy: 'Sample game: Italian Pianissimo illustration — quiet clamp with d3, then the knight walk Nd2–f1–g3. Plans over fireworks.',
    takeaway: 'In the Pianissimo, reroute pieces before opening the centre — the slow squeeze is the point.',
    pgn: `[Event "Sample game — Italian Pianissimo illustration"]
[Opening "Italian Game"]
[White "Model White"]
[Black "Model Black"]

{ Sample game: Pianissimo illustration. Clamp, castle, walk the knight. }
1. e4 { Centre. } 1... e5 { Mirror. } 2. Nf3 { Threat. } 2... Nc6 { Defend. } 3. Bc4 { Italian. } 3... Bc5 { Giuoco. } 4. d3 { Pianissimo clamp. } 4... Nf6 { Develop. } 5. O-O { Castle. } 5... d6 { Support. } 6. c3 { Nest and later d4. } 6... a6 { Nest for the bishop. } 7. Bb3 { Keep the diagonal. } 7... Ba7 { Tucked. } 8. Nbd2 { Start the walk. } 8... O-O { Castle. } 9. Re1 { Support e4. } 9... h6 { Soften hops. } 10. Nf1 { Continue. } 10... Be6 { Contest the diagonal. } 11. Ng3 { Classic post. } 11... Bxb3 { Trade. } 12. axb3 { Recapture toward the centre. } 12... Re8 { Support. } 13. h3 { Soften ...Ng4. } 13... Nh7 { Toward ...f5 ideas. } 14. Be3 { Challenge the bishop. } 14... Bxe3 { Trade. } 15. Rxe3 { Recapture — quiet Italian middlegame ready for a central break. } *`,
  },
]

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

  async function upsert(job: (typeof GAMES)[number]) {
    let tree = parse(job.pgn)
    const intro = job.copy.trim()
    if (intro && !(tree.nodes[tree.rootId]?.comment || '').trim()) {
      tree = updateNode(tree, tree.rootId, { comment: intro.slice(0, 1400) })
    }
    const [found] = await db.select().from(lessons).where(and(eq(lessons.userId, GUEST_USER_ID), ilike(lessons.title, job.match))).limit(1)
    if (found) {
      await db.update(lessons).set({
        title: job.title,
        subtitle: job.subtitle,
        copy: job.copy,
        takeaway: job.takeaway,
      }).where(eq(lessons.id, found.id))
      await saveLessonTree(GUEST_USER_ID, found.id, tree)
      return { id: found.id, title: job.title, nodes: Object.keys(tree.nodes).length, mainline: mainlineSans(tree).join(' ') }
    }
    const id = await createLessonFromTree({
      userId: GUEST_USER_ID,
      title: job.title,
      subtitle: job.subtitle,
      copy: job.copy,
      takeaway: job.takeaway,
      tree,
    })
    return { id, title: job.title, nodes: Object.keys(tree.nodes).length, mainline: mainlineSans(tree).join(' ') }
  }

  const results = []
  for (const job of GAMES) results.push(await upsert(job))
  console.log(JSON.stringify({ sampleGames: results.length, results }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
