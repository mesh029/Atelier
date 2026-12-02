import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  createTree,
  mainlineSans,
  playSan,
  rekeyTree,
  treeFromMoveText,
  updateNode,
  type StudyTree,
} from '@atelier/chess'
import { CURATED_REASSESS } from '@/lib/books/curated-essentials'
import { cleanChapterIntro } from '@/lib/study/reader-copy'
import { looksLikeMoveDump } from '@/lib/books/reassess-reading-standard'

export type ReassessStep = { san: string; comment?: string }

export type ReassessExample = {
  /** SQL ILIKE patterns used to find/replace existing lessons (first match wins). */
  matchTitles: string[]
  title: string
  subtitle: string
  copy: string
  takeaway: string
  fen: string
  rootComment: string
  /** Preferred: explicit annotated mainline (guarantees comments stick). */
  steps: ReassessStep[]
  /** Optional side branches from the root (first move alternatives). */
  branches?: ReassessStep[][]
  /** Legacy move-text fallback (still supported). */
  moves?: string
}

/** Strip Silman prose parentheses so treeFromMoveText keeps real variations only. */
export function cleanSilmanMoves(raw: string) {
  let text = raw
    .replace(/[…‥]/g, '...')
    .replace(/(\d+)\s*\.\s*\.\.\./g, '$1...')
    .replace(/[”“]/g, '"')
  text = text.replace(/\(([^)]*)\)/g, (_full, inner: string) => {
    const trimmed = String(inner).trim()
    if (/^\d+\./.test(trimmed)) return `(${trimmed})`
    if (/^[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8]/.test(trimmed)) return `(${trimmed})`
    if (/^[NBRQK][a-h1-8x=+#]*$/.test(trimmed.split(/\s+/)[0] || '')) return `(${trimmed})`
    if (/^[O0]-[O0]/.test(trimmed)) return `(${trimmed})`
    return ' '
  })
  text = text.replace(/,?\s*1-0\.?|,?\s*0-1\.?|,?\s*1\/2-1\/2\.?/gi, ' ')
  return text.replace(/\s+/g, ' ').trim()
}

function applyLine(tree: StudyTree, startId: string, steps: ReassessStep[]) {
  let next = tree
  let nodeId = startId
  for (const step of steps) {
    const played = playSan(next, nodeId, step.san)
    if (!played) throw new Error(`Illegal Silman move ${step.san} in ${tree.title} (after ${mainlineSans(next).join(' ')})`)
    next = played.tree
    if (step.comment) next = updateNode(next, played.nodeId, { comment: step.comment })
    nodeId = played.nodeId
  }
  return next
}

export function treeFromReassessExample(example: ReassessExample): StudyTree {
  let tree = createTree(example.title, example.subtitle, example.fen)
  tree = updateNode(tree, tree.rootId, { comment: example.rootComment.slice(0, 2800) })

  if (example.steps.length) {
    tree = applyLine(tree, tree.rootId, example.steps)
    for (const branch of example.branches ?? []) {
      if (!branch.length) continue
      tree = applyLine(tree, tree.rootId, branch)
    }
    return rekeyTree(tree)
  }

  const cleaned = example.moves ? cleanSilmanMoves(example.moves) : ''
  const parsed = cleaned ? treeFromMoveText(cleaned, example.title, example.fen) : null
  tree = rekeyTree(parsed ?? tree)
  tree = updateNode(tree, tree.rootId, {
    comment: [example.rootComment, tree.nodes[tree.rootId]?.comment].filter(Boolean).join('\n').slice(0, 2800),
  })
  return tree
}

/**
 * Curated diagram FENs + annotated lines from How to Reassess Your Chess (4th ed.).
 * Every chapter uses explicit steps so author notes show on each ply in the study rail.
 */
export const REASSESS_EXAMPLES: ReassessExample[] = [
  {
    matchTitles: [
      'Superior Minor Piece — Bishops vs. Knights%',
      'Bishops vs. Knights%',
      'Superior Minor Piece — Bishops%',
    ],
    title: 'Superior Minor Piece — Bishops vs. Knights',
    subtitle: 'How to Reassess Your Chess · Diagram 1',
    copy: 'Silman’s Diagram 1: White’s bishop owns two penetrating diagonals; Black’s knight is a slacker. Combine that with space, the weak queenside pawns, and king-attack ideas along the long dark diagonal.',
    takeaway: 'Name the superior minor piece first — the rest of the plan hangs on that imbalance.',
    fen: 'r1q2rk1/p1p2n1p/P1Pp2p1/3P1p2/3B1P2/3Q2P1/7P/R4RK1 w - - 0 1',
    rootComment:
      'Diagram 1 — White to move. Compare White’s bishop eyeing two penetrating diagonals with Black’s slacker knight. One plan invades the seventh on the open file; the other aims the bishop-and-queen battery at the king. Try both on the board.',
    steps: [
      { san: 'Rab1', comment: 'Plan A — swing the rook to the open b-file and crash onto the seventh.' },
      { san: 'Qd8', comment: 'Black shuffles — no answer yet to the bishop’s long diagonals.' },
      { san: 'Rb7', comment: 'On the seventh. a7 and c7 are suddenly under fire.' },
      { san: 'Ne5', comment: 'The knight finally wakes up — still too late to match White’s bishop.' },
      { san: 'Bxe5', comment: 'Trade when it keeps your other pieces in charge.' },
      { san: 'dxe5', comment: 'Black opens the centre, but White’s queen is ready to take the squares.' },
      { san: 'Qd4', comment: 'Queen in the middle — e5 and the dark squares around Black’s king are next.' },
      { san: 'Qe8', comment: 'A defensive hop. The imbalance hasn’t gone away.' },
      { san: 'Qxe5', comment: 'Cash in: the superior minor piece turned into a won pawn and open lines.' },
      { san: 'Qxe5', comment: 'Queens come off — White’s rooks still own the board.' },
      { san: 'fxe5', comment: 'A new open file appears for White’s second rook.' },
      { san: 'Rf7', comment: 'Black tries to contest the seventh. White doubles instead.' },
      { san: 'Rfb1', comment: 'Both rooks on the b-file — Black has no real counterplay.' },
      { san: 'Re7', comment: 'Still defending. The squeeze continues.' },
      { san: 'Rb8', comment: 'Back-rank and seventh-rank pressure at once.' },
      { san: 'Kf7', comment: 'The king steps up — too late to save the queenside.' },
      { san: 'R1b7', comment: 'Converted: White’s pieces dominate because the bishop was better from move one.' },
    ],
    branches: [
      [
        { san: 'Bc3', comment: 'Plan B — Silman’s mating idea: put the bishop on the long diagonal.' },
        { san: 'Nd8' },
        { san: 'Qd4', comment: 'Qd4 + Bc3 eyes h8. Black’s knight cannot contest the diagonal.' },
        { san: 'Ne6' },
        { san: 'dxe6' },
        { san: 'Qe8' },
        { san: 'Qh8#', comment: 'Mate — the superior bishop + queen battery decides.' },
      ],
    ],
  },
  {
    matchTitles: [
      'Superior Minor Piece — Knight outpost%',
      'Superior Minor Piece — Knight%',
      'Knight outpost%',
    ],
    title: 'Superior Minor Piece — Knight outpost (Diagram 2)',
    subtitle: 'How to Reassess Your Chess · Diagram 2',
    copy: 'Diagram 2: Black’s bishop is caged; White’s knight on the hole rules the board. With space everywhere, invade the seventh until material drops.',
    takeaway: 'A monster knight on a hole beats a tall-pawn bishop every time.',
    fen: 'r1q3k1/p1p1br1p/P1PpN1pP/3P1pP1/5P2/3Q4/8/R4RK1 w - - 0 1',
    rootComment:
      'Diagram 2 — White to move. Black’s bishop is caged and useless; White’s knight is the ruler of the known universe. Swing a rook to the open file and crash onto the seventh against the weak pawns.',
    steps: [
      { san: 'Rab1', comment: 'Rook toward the seventh — the e6-knight already owns the outpost.' },
      { san: 'Qd8', comment: 'Black shuffles. The caged bishop still does nothing.' },
      { san: 'Rb7', comment: 'Invasion. a7 and c7 cannot be defended comfortably.' },
      { san: 'Rf8', comment: 'Black tries to reinforce — still no answer to the outpost.' },
      { san: 'Rfb1', comment: 'Both rooks join the queenside attack.' },
      { san: 'Qc8', comment: 'Queen steps aside. The pressure keeps climbing.' },
      { san: 'Rxa7', comment: 'First fruit of the outpost + rook lift.' },
      { san: 'Rxa7', comment: 'Black trades one pair of rooks — White still owns the file.' },
      { san: 'Rb8', comment: 'The caged bishop never enters the fight.' },
      { san: 'Qxb8', comment: 'Forced. The knight on e6 is about to cash in.' },
      { san: 'Nxc7', comment: 'Knight outpost converts to material.' },
      { san: 'Qb2', comment: 'A last try for counterplay on the second rank.' },
      { san: 'Ne8', comment: 'Keep the knight dominant. The superior minor piece decided the game.' },
    ],
  },
  {
    matchTitles: [
      'Pawn Structure — Weak Pawns, Passed Pawns%',
      'Pawn Structure — Weak Pawns%',
      'Weak Pawns, Passed Pawns%',
    ],
    title: 'Pawn Structure — Weak Pawns, Passed Pawns, etc.',
    subtitle: 'How to Reassess Your Chess · Diagram 3',
    copy: 'Diagram 3: Black is a pawn up with two passers — yet can resign. White’s b-pawn is further advanced and fully supported.',
    takeaway: 'A protected, advanced passer beats raw pawn count.',
    fen: '3rr1k1/3q1pbp/pP4p1/8/3p1B1P/5QP1/5PK1/1RR5 w - - 0 1',
    rootComment:
      'Diagram 3 — White to move. Black is a pawn up with two passers — yet can resign. White’s passer is further advanced and every piece works with it: 1.b7.',
    steps: [
      { san: 'b7', comment: 'Threatens b8=Q and forces the rook dance.' },
      { san: 'Rb8', comment: 'Only way to stop the promotion for a moment.' },
      { san: 'Bxb8', comment: 'Clear the path — the passer is the hero.' },
      { san: 'Rxb8', comment: 'Black recovers the piece; the passer is still alive.' },
      { san: 'Qc6', comment: 'Pin and invade. Black’s extra pawns never move.' },
      { san: 'Qd8', comment: 'Queen drops back — still no plan against b7–b8.' },
      { san: 'Qc8', comment: 'Force exchanges into a won ending.' },
      { san: 'Be5', comment: 'Black blocks one line; White simply trades.' },
      { san: 'Qxd8+', comment: 'Queens off — the passer decides the rook ending.' },
      { san: 'Rxd8', comment: 'Forced. The advanced passer theme is ready to finish.' },
      { san: 'Rc8', comment: 'Trade into a won passer ending — raw pawn count never mattered.' },
    ],
    branches: [
      [
        { san: 'b7', comment: 'Same start — passer first.' },
        { san: 'Rb8', comment: 'Black blocks the square.' },
        { san: 'Bxb8', comment: 'Clearance.' },
        { san: 'Rxb8', comment: 'Material even for a second.' },
        { san: 'Qc6', comment: 'Pin the rook / invade.' },
        { san: 'Qxc6+', comment: 'Side line — queen trade does not save Black.' },
        { san: 'Rxc6', comment: 'White keeps the passer story.' },
        { san: 'Be5', comment: 'Black hopes the bishop holds.' },
        { san: 'Rc8+', comment: 'Check and force the king back.' },
        { san: 'Kg7', comment: 'King steps up.' },
        { san: 'f4', comment: 'Gain space and hit the bishop.' },
        { san: 'Bd6', comment: 'Bishop retreats.' },
        { san: 'Rxb8', comment: 'Collect the rook.' },
        { san: 'Bxb8', comment: 'Bishop takes back.' },
        { san: 'Ra1', comment: 'Stop the d-pawn, then Rxa6-a8.' },
        { san: 'd3', comment: 'Black pushes — too late.' },
        { san: 'Kf3', comment: 'King walks over; the passer still wins.' },
      ],
    ],
  },
  {
    matchTitles: ['Pawn Structure — Isolani on e6%', 'Isolani on e6%', 'Pawn Structure — Isolani%'],
    title: 'Pawn Structure — Isolani on e6 (Diagram 4)',
    subtitle: 'How to Reassess Your Chess · Diagram 4',
    copy: 'Diagram 4: Black’s weak isolated e6-pawn is the target. Bring every piece into the assault — chess is a team game.',
    takeaway: 'Pile on a fixed weak pawn until it collapses.',
    fen: '2q1r1k1/1p2r2p/p1nbp1p1/2p5/2P1RP2/1P3NP1/P3R1BP/4Q1K1 w - - 0 1',
    rootComment:
      'Diagram 4 — White to move. Queen and rooks already eye the weak isolani. Bring more attackers onto that pawn, then pry the king open when Black is overloaded.',
    steps: [
      { san: 'Bh3', comment: 'Fourth attacker joins the e6 team.' },
      { san: 'Nd8', comment: 'Black overprotects e6 — still under fire.' },
      { san: 'Ng5', comment: 'Fifth attacker — the isolani is doomed.' },
      { san: 'Bb8', comment: 'Bishop tucks away; it cannot save e6.' },
      { san: 'f5', comment: 'Open the king while the pawn hangs.' },
      { san: 'gxf5', comment: 'Black takes — the structure around the king cracks.' },
      { san: 'Bxf5', comment: 'Recapture with tempo on the weak complex.' },
      { san: 'exf5', comment: 'The isolani finally falls.' },
      { san: 'Rxe7', comment: 'Trade into the seventh.' },
      { san: 'Rxe7', comment: 'Black matches one rook.' },
      { san: 'Rxe7', comment: 'The weak-pawn assault breaks through.' },
      { san: 'Nc6', comment: 'Knight returns — too late to hold the back rank.' },
      { san: 'Re8+', comment: 'Check on the open file.' },
      { san: 'Qxe8', comment: 'Forced trade.' },
      { san: 'Qxe8+', comment: 'Queen enters with check.' },
      { san: 'Kg7', comment: 'Pile on until the position collapses — the isolani was the door.' },
    ],
  },
  {
    matchTitles: ['Space — The Annexation of Territory%', 'Annexation of Territory%', 'Space — The Annexation%'],
    title: 'Space — The Annexation of Territory',
    subtitle: 'How to Reassess Your Chess · Diagram 5',
    copy: 'Diagram 5: Black is so cramped he’s gasping for air. Break open a file or the kingside clamp, then invade the seventh.',
    takeaway: 'Extra space wins when you break into the cramped side — then invade.',
    fen: '2r1qrk1/1b1nbppp/pp1ppn2/8/2PPP1P1/1BN1BN1P/PP2QP2/R1R3K1 w - - 0 1',
    rootComment:
      'Diagram 5 — White to move. A nightmare for Black: no wiggle room. Break on the queenside or pry the kingside, then use the open lines.',
    steps: [
      { san: 'c5', comment: 'Annex queenside space and open a file into the cramped camp.' },
      { san: 'bxc5', comment: 'Black takes — the file is about to open.' },
      { san: 'dxc5', comment: 'Recapture and keep the space wedge.' },
      { san: 'Ne5', comment: 'Black jumps to a central square for air.' },
      { san: 'Nxe5', comment: 'Trade the active jumper.' },
      { san: 'dxe5', comment: 'Black’s centre opens — White still has more room.' },
      { san: 'Rd1', comment: 'Claim the newly opened file.' },
      { san: 'Qc6', comment: 'Queen steps up — still short of squares.' },
      { san: 'Rd7', comment: 'Seventh-rank invasion — space turns into concrete pressure.' },
      { san: 'Rfd8', comment: 'Black contests the file.' },
      { san: 'Rad1', comment: 'Double. The cramped side cannot match the heavy pieces.' },
      { san: 'Rxd7', comment: 'Trade one pair.' },
      { san: 'Rxd7', comment: 'White keeps the seventh.' },
      { san: 'Kh8', comment: 'King tucks — no real escape from the squeeze.' },
      { san: 'Rxe7', comment: 'The cramped side collapses once the break lands.' },
    ],
    branches: [
      [
        { san: 'g5', comment: 'Kingside annexation instead.' },
        { san: 'Nh5', comment: 'Knight goes to the rim.' },
        { san: 'Ne1', comment: 'Reroute toward f4.' },
        { san: 'g6', comment: 'Black softens the kingside.' },
        { san: 'Ng2', comment: 'Continue the walk.' },
        { san: 'Kg7', comment: 'King steps up.' },
        { san: 'Nf4', comment: 'Hit the rim knight / dark squares.' },
        { san: 'Nxf4', comment: 'Black trades.' },
        { san: 'Bxf4', comment: 'Soften the dark squares around Black’s king.' },
      ],
    ],
  },
  {
    matchTitles: ['Material — The Philosophy of Greed%', 'Philosophy of Greed%', 'Material — The Philosophy%'],
    title: 'Material — The Philosophy of Greed',
    subtitle: 'How to Reassess Your Chess · Diagram 6',
    copy: 'Diagram 6: Black looks active, but the c-pawn is still home. Grabbing the hanging pawn also creates a lasting hole — then consolidate and make Black prove compensation.',
    takeaway: 'Grab a clean pawn when it also creates a lasting hole — then make Black prove compensation.',
    fen: 'r2q1rk1/ppb2ppp/4pn2/8/2PP4/4P1P1/PP1NQPBP/R4RK1 w - - 0 1',
    rootComment:
      'Diagram 6 — White to move. If Black’s c-pawn were one square further he would be fine. Because it is not, White can grab a clean pawn, create a lasting hole, and force Black to justify the deficit.',
    steps: [
      { san: 'Bxb7', comment: 'Greed with a point: extra pawn + hole on c6 + endgame odds.' },
      { san: 'Kh8', comment: 'King tucks — Black has no immediate tactic back.' },
      { san: 'Bg2', comment: 'Reset the bishop; the pawn is yours.' },
      { san: 'Rb8', comment: 'Black eyes the b-file for compensation.' },
      { san: 'b3', comment: 'Solidify. Don’t give the pawn back for free.' },
      { san: 'Ng4', comment: 'Knight probes — White stays calm.' },
      { san: 'h3', comment: 'Kick the knight.' },
      { san: 'Nf6', comment: 'Knight returns.' },
      { san: 'Rac1', comment: 'Develop with an eye on the c-file / hole.' },
      { san: 'Qe7', comment: 'Black connects — still a pawn down.' },
      { san: 'c5', comment: 'Use the extra material to grab more space.' },
      { san: 'Rbd8', comment: 'Rooks centralise; White is happy to trade.' },
      { san: 'Nc4', comment: 'Centralise and sit on the advantage.' },
    ],
  },
  {
    matchTitles: [
      'Control of a Key File%',
      'Doubled on the Open File%',
      'Control of a Key File — Doubled%',
    ],
    title: 'Control of a Key File — Doubled on the Open File',
    subtitle: 'How to Reassess Your Chess · Diagram 7',
    copy: 'Diagram 7: White is doubled on the only open file. First stop Black from contesting it — then the attack rides the open lines.',
    takeaway: 'Own the only open file — and stop the opponent from contesting it.',
    fen: '3r1rk1/pp1q1ppp/8/4P3/4B3/8/PPPQ1PPP/3RR1K1 w - - 0 1',
    rootComment:
      'Diagram 7 — White to move. Doubled on the e-file, more space, light-square bishop mastery. Black wants to challenge the file; one bishop move ends that dream.',
    steps: [
      { san: 'Bc6', comment: 'Seal the open file forever — Black can no longer contest it with a rook.' },
      { san: 'Qg4', comment: 'Black’s queen tries to harass.' },
      { san: 'Re4', comment: 'Meet the queen while keeping the file.' },
      { san: 'Qg6', comment: 'Queen slides — still no challenge to e-file control.' },
      { san: 'Qe2', comment: 'Support the file and prepare a swing.' },
      { san: 'bxc6', comment: 'Black finally takes the bishop — too late.' },
      { san: 'Rg4', comment: 'Swing the rook; Black’s queen is harassed on the open board.' },
      { san: 'Qh6', comment: 'Queen flees to the edge.' },
      { san: 'Rxg7+', comment: 'File ownership converts to a kingside break-in.' },
      { san: 'Kxg7', comment: 'Forced.' },
      { san: 'Qe4', comment: 'Central check / entry.' },
      { san: 'Kh8', comment: 'King runs to the corner.' },
      { san: 'Rd7', comment: 'Seventh rank — Black is playing for two results: lose or draw.' },
    ],
  },
  {
    matchTitles: [
      'Control of a Hole/Weak Square%',
      'Homes for Horses%',
      'Control of a Hole%',
    ],
    title: 'Control of a Hole/Weak Square — Homes for Horses',
    subtitle: 'How to Reassess Your Chess · Diagram 8',
    copy: 'Diagram 8: Black’s bishop lives in the dirt; White’s knight walks toward a dream outpost, then pries the position open on the kingside.',
    takeaway: 'Find the dream square for the knight, walk it there, then open a second front.',
    fen: 'r2q1rk1/1b2bppp/p2p1n2/1ppPp3/4P3/2P2N2/PP2BPPP/R1BQNRK1 w - - 0 1',
    rootComment:
      'Diagram 8 — White to move. The battle is the minors: Black’s bishop is stuck; White’s knight heads for the hole on e6, then opens a second front.',
    steps: [
      { san: 'Nd3', comment: 'First step toward the mansion on e6.' },
      { san: 'Re8', comment: 'Black overprotects — still no dream square of his own.' },
      { san: 'Nf4', comment: 'Next stop: e6.' },
      { san: 'Bf8', comment: 'Bishop tucks further into the dirt.' },
      { san: 'Ne6', comment: 'Dream square achieved — Black’s bishop remains useless.' },
      { san: 'Qc8', comment: 'Queen steps aside.' },
      { san: 'g4', comment: 'Now annex kingside space too.' },
      { san: 'Nd7', comment: 'Knight tries to challenge — White keeps pushing.' },
      { san: 'g5', comment: 'Clamp and open lines.' },
      { san: 'f6', comment: 'Black softens his own king.' },
      { san: 'h4', comment: 'Support the storm.' },
      { san: 'fxg5', comment: 'File opens.' },
      { san: 'hxg5', comment: 'Outpost plus pawn storm finishes the cramped side.' },
    ],
  },
  {
    matchTitles: [
      'Lead in Development%',
      'You’re Outnumbered%',
      'Lead in Development — You’re Outnumbered%',
    ],
    title: 'Lead in Development — You’re Outnumbered!',
    subtitle: 'How to Reassess Your Chess · Diagram 9',
    copy: 'Diagram 9 (Morra-style): White offers material to rip open central lines against the uncastled king. Taking on e5 walks into the mating net.',
    takeaway: 'A lead in development demands open lines — punish the uncastled king now.',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    rootComment:
      'Diagram 9 idea — White offers material to open the centre while Black’s king is still on e8. Taking on e5 does what White wants; …Ng4 keeps it closed.',
    steps: [
      { san: 'e4', comment: 'Claim the centre — the development race starts now.' },
      { san: 'c5', comment: 'Sicilian — Black invites a sharp fight.' },
      { san: 'd4', comment: 'Open the centre while ahead in development.' },
      { san: 'cxd4', comment: 'Black takes.' },
      { san: 'c3', comment: 'Morra idea — offer a pawn for lines.' },
      { san: 'dxc3', comment: 'Black accepts.' },
      { san: 'Nxc3', comment: 'Develop with tempo toward the centre.' },
      { san: 'Nc6', comment: 'Natural developing move.' },
      { san: 'Nf3', comment: 'Another piece out — Black’s king still sits on e8.' },
      { san: 'd6', comment: 'Solid, but slow.' },
      { san: 'Bc4', comment: 'Aim at f7 while the king is central.' },
      { san: 'Nf6', comment: 'Develop — White is ready to rip.' },
      { san: 'e5', comment: 'Rip the centre open against the king on e8.' },
      { san: 'dxe5', comment: 'Taking opens the d-file — exactly what White wanted.' },
      { san: 'Qxd8+', comment: 'Force the king into the open.' },
      { san: 'Nxd8', comment: 'Forced.' },
      { san: 'Nb5', comment: 'Hit c7 / keep the attack alive.' },
      { san: 'Kd7', comment: 'King walks — no castle anymore.' },
      { san: 'Nxe5+', comment: 'Check with every piece joining.' },
      { san: 'Ke8', comment: 'Back to e8 — still unsafe.' },
      { san: 'Nc7#', comment: 'Mate — development and open lines decided.' },
    ],
    branches: [
      [
        { san: 'e4', comment: 'Same start.' },
        { san: 'c5', comment: 'Sicilian.' },
        { san: 'd4', comment: 'Open.' },
        { san: 'cxd4', comment: 'Take.' },
        { san: 'c3', comment: 'Offer.' },
        { san: 'dxc3', comment: 'Accept.' },
        { san: 'Nxc3', comment: 'Develop.' },
        { san: 'Nc6', comment: 'Develop.' },
        { san: 'Nf3', comment: 'Develop.' },
        { san: 'd6', comment: 'Solid.' },
        { san: 'Bc4', comment: 'Aim at f7.' },
        { san: 'Nf6', comment: 'Develop.' },
        { san: 'e5', comment: 'Rip attempt.' },
        { san: 'Ng4', comment: 'Refusal — don’t let White rip the position open.' },
      ],
    ],
  },
  {
    matchTitles: ['Initiative — Calling the Shots%', 'Calling the Shots%', 'Initiative — Calling%'],
    title: 'Initiative — Calling the Shots',
    subtitle: 'How to Reassess Your Chess · Diagram 10',
    copy: 'Diagram 10: White is angling for a knight invasion on the kingside. Don’t answer with pure defence — find a move that stops the threat and hits something of White’s at the same time. The passive king shuffle is on the board so you can feel why it fails.',
    takeaway: 'The initiative means pushing your agenda — defend and counterpunch in one move.',
    fen: 'r4rk1/1b2q1p1/p2b1n1p/1ppPn3/2N1P2N/2P1B2P/PP2BPP1/R2Q1RK1 b - - 0 1',
    rootComment:
      'Diagram 10 — Black to move. White eyes a kingside knight hop and a central outpost. A passive king move hands White the initiative; the active queen move stops the threat and attacks a hanging pawn.',
    steps: [
      { san: 'Qf7', comment: 'One move that both stops the invasion and hits a hanging pawn — defend while pushing your own agenda.' },
      { san: 'Nf3', comment: 'White retreats the rim knight.' },
      { san: 'Nxc4', comment: 'Collect the hanging piece / pressure.' },
      { san: 'Bxc4', comment: 'White recaptures.' },
      { san: 'Qe7', comment: 'Queen recentralises with ideas.' },
      { san: 'a4', comment: 'White tries queenside play.' },
      { san: 'bxa4', comment: 'Open the b-file for Black.' },
      { san: 'Rxa4', comment: 'White takes back.' },
      { san: 'Nxe4', comment: 'Now Black is the one calling the shots.' },
      { san: 'Qe2', comment: 'White defends.' },
      { san: 'Nf6', comment: 'Knight returns with interest.' },
      { san: 'Bd3', comment: 'Bishop eyes the kingside.' },
      { san: 'Nxd5', comment: 'Another pawn — initiative cashed in.' },
    ],
    branches: [
      [
        { san: 'Kh7', comment: 'Purely defensive — White keeps the initiative.' },
        { san: 'Bxc5', comment: 'White takes free material / tempo.' },
        { san: 'Bxc5', comment: 'Black recaptures.' },
        { san: 'Ne3', comment: 'Knight toward d5 / f5.' },
        { san: 'Nfd7', comment: 'Passive regroup.' },
        { san: 'Nef5', comment: 'White clamps the kingside.' },
        { san: 'g6', comment: 'Softens the king.' },
        { san: 'Nxh6', comment: 'Sacrifice to rip the cover.' },
        { san: 'Kxh6', comment: 'Forced.' },
        { san: 'Qd2+', comment: 'Check with tempo.' },
        { san: 'Kg7', comment: 'King steps.' },
        { san: 'Qf4', comment: 'Enter the dark squares.' },
        { san: 'Rh8', comment: 'Black tries to hold h-file.' },
        { san: 'Qxe5+', comment: 'Central smash.' },
        { san: 'Nxe5', comment: 'Forced.' },
        { san: 'Nf5+', comment: 'Passive defence lets White dictate.' },
      ],
    ],
  },
  {
    matchTitles: [
      'King Safety — Punish the Central King%',
      'King Safety — Central King%',
      'Punish the Central King%',
      'King Safety%',
    ],
    title: 'King Safety — Punish the Central King',
    subtitle: 'How to Reassess Your Chess · Diagram 11',
    copy: 'Diagram 11: White sacrificed a pawn for development and a safe king. Black’s king is still in the centre — rip the cover and start a forced hunt.',
    takeaway: 'An uncastled king is an imbalance — punish it before it escapes.',
    fen: 'r1bqk2r/ppp2ppp/2n1pn2/4N3/2BP4/8/PPP1QPPP/RNB1K2R w KQkq - 0 1',
    rootComment:
      'Diagram 11 — White to move. Lead in development, safe king vs king in the centre. Sacrifice on f7 starts a forced mate — short because the punishment is forced.',
    steps: [
      { san: 'Nxf7', comment: 'Punish the uncastled king immediately.' },
      { san: 'Kxf7', comment: 'Forced — the king is pulled into the open.' },
      { san: 'Qxe6+', comment: 'Check with every open line.' },
      { san: 'Kg6', comment: 'King runs up the board.' },
      { san: 'Bd3+', comment: 'Bishop joins the hunt.' },
      { san: 'Kh5', comment: 'Only square — mate is next.' },
      { san: 'Qh3#', comment: 'Mate — development and king safety decided before Black could castle.' },
    ],
  },
  {
    matchTitles: [
      'Statics vs. Dynamics — Isolated Queen Pawn%',
      'Statics vs. Dynamics — The Isolated%',
      'Isolated Queen Pawn%',
      'Statics vs. Dynamics%',
    ],
    title: 'Statics vs. Dynamics — The Isolated Queen Pawn',
    subtitle: 'How to Reassess Your Chess · Diagram 12',
    copy: 'Diagram 12: Black sees the isolani as a static weakness. White sees central space and a kingside attack — play the dynamic story out.',
    takeaway: 'Same pawn, two stories — know whether you’re playing the static or dynamic side.',
    fen: 'r1bq1rk1/pp2ppbp/2n2np1/8/2BP4/2N1BN2/PP3PPP/R2Q1RK1 w - - 0 1',
    rootComment:
      'Diagram 12 — White to move. Isolated d-pawn: static target for Black, dynamic space and attacking fuel for White.',
    steps: [
      { san: 'Qe2', comment: 'Dynamic use of the isolani — connect pieces and eye the kingside.' },
      { san: 'Bg4', comment: 'Black pins — fighting the dynamic story.' },
      { san: 'Rad1', comment: 'Rook behind the isolani — classic dynamic setup.' },
      { san: 'Bxf3', comment: 'Black takes to damage the structure.' },
      { san: 'gxf3', comment: 'Ugly structure, open g-file for the attack.' },
      { san: 'Nh5', comment: 'Black eyes f4 / softens White’s kingside.' },
      { san: 'Kh1', comment: 'King off the file; prepare Rg1.' },
      { san: 'e6', comment: 'Black clamps d5 — the static plan.' },
      { san: 'Rg1', comment: 'Use the open g-file.' },
      { san: 'Qh4', comment: 'Black’s queen enters.' },
      { san: 'Rg4', comment: 'Kick / lift with tempo.' },
      { san: 'Qh3', comment: 'Queen stays active.' },
      { san: 'Ne4', comment: 'Central jump — isolani side plays for activity.' },
      { san: 'f5', comment: 'The isolani side plays for activity, not a pretty pawn chain.' },
    ],
  },
  {
    matchTitles: [
      'Planning — Creating Your Own Future%',
      'Creating Your Own Future%',
      'Planning — Creating%',
    ],
    title: 'Planning — Creating Your Own Future',
    subtitle: 'How to Reassess Your Chess · Diagram 13',
    copy: 'Diagram 13: List the imbalances first, then start the trade of White’s worst piece for one of Black’s best — and the plan continues on the board.',
    takeaway: 'Name the imbalances; the key exchange often plays itself.',
    fen: '2rqr1k1/1b3ppp/p2b1n2/1ppP4/4Pn2/1BP2N2/P2NQPPP/R1B2RK1 w - - 0 1',
    rootComment:
      'Diagram 13 — White to move. Queenside space, weak pawns on the c- and d-files, Black’s only play on the kingside, inactive queenside bishop. Offer the dream trade of your worst piece for one of Black’s best.',
    steps: [
      { san: 'Ba3', comment: 'Trade the inactive bishop for Black’s useful dark-square piece.' },
      { san: 'Rc7', comment: 'Black overprotects — White continues the plan.' },
      { san: 'Nc4', comment: 'Knight hits d6 / supports the trade.' },
      { san: 'Qe7', comment: 'Queen defends.' },
      { san: 'Nxd6', comment: 'Execute the trade.' },
      { san: 'Qxd6', comment: 'Black recaptures.' },
      { san: 'c4', comment: 'Open the queenside — the imbalances asked for this.' },
      { san: 'bxc4', comment: 'Black takes.' },
      { san: 'Bxc4', comment: 'Bishop finds a great diagonal.' },
      { san: 'Rec8', comment: 'Black doubles on the c-file.' },
      { san: 'Rfd1', comment: 'Support d5 and the centre.' },
      { san: 'Qb6', comment: 'Queen pressures b2 / eyes the queenside.' },
      { san: 'Rac1', comment: 'Contest the file.' },
      { san: 'a5', comment: 'Black gains space — White is still better placed.' },
      { san: 'Bb3', comment: 'Pressure d5 and the c-file; no mystic planning system required.' },
    ],
  },
  {
    matchTitles: [
      'Planning — Follow the Imbalances%',
      'Follow the Imbalances%',
      'Planning — Follow%',
    ],
    title: 'Planning — Follow the Imbalances',
    subtitle: 'How to Reassess Your Chess · Diagram 14',
    copy: 'Diagram 14: After the trades, chase the e4-knight, pressure weak pawns, and squeeze. Taste doesn’t override the board.',
    takeaway: 'Even attacking geniuses follow the imbalances when the board demands a quiet squeeze.',
    fen: '2r3k1/2q2pp1/p2p3p/1ppP4/4n3/1BP2N2/PPQ2PPP/2R3K1 w - - 0 1',
    rootComment:
      'Diagram 14 — White to move. Structural problems remain. Chase the e4-knight and improve the queen toward the weak pawns.',
    steps: [
      { san: 'Nd2', comment: 'Chase the advanced knight — imbalances first.' },
      { san: 'Nxd2', comment: 'Black trades.' },
      { san: 'Qxd2', comment: 'Queen recentralises.' },
      { san: 'c4', comment: 'Black tries to break.' },
      { san: 'Bxc4', comment: 'Take — open lines toward weak pawns.' },
      { san: 'bxc4', comment: 'Black recaptures.' },
      { san: 'Qe2', comment: 'Eye c4 / e-file.' },
      { san: 'Qa5', comment: 'Black’s queen activates.' },
      { san: 'Qe4', comment: 'Centralise and eye the loose pawns.' },
      { san: 'Qxa2', comment: 'Black grabs a pawn — White keeps the squeeze.' },
      { san: 'Qe8+', comment: 'Check to loosen the king.' },
      { san: 'Kh7', comment: 'Forced.' },
      { san: 'Qe4+', comment: 'Repeat / improve.' },
      { san: 'g6', comment: 'Softens the kingside.' },
      { san: 'Qe7', comment: 'Hit d6 and the seventh.' },
      { san: 'Kg8', comment: 'King back.' },
      { san: 'Re1', comment: 'Last heavy piece joins.' },
      { san: 'Qa5', comment: 'Queen retreats.' },
      { san: 'Qxd6', comment: 'Structural problems finally cash in.' },
    ],
  },
  {
    matchTitles: [
      'Planning — Dark-Square King Walk%',
      'Dark-Square King Walk%',
      'Short%Timman%',
      'N. Short%Tilburg%',
    ],
    title: 'Planning — Dark-Square King Walk',
    subtitle: 'How to Reassess Your Chess · Diagram 15',
    copy:
      'Silman · Diagram 15 (N. Short – J. Timman, Tilburg 1991). White owns the open file and a queen parked on a weakened kingside dark square. Black can hardly move. Ask the imbalance: which of my pieces can still enter on those dark squares? The obvious knight and rook tries both hang something — try them on the board. That leaves one traveler for the dark-square highway: the king.',
    takeaway: 'Imbalances are the doorway to planning — even a king can be the piece that finishes the job.',
    fen: '4rrk1/1bpR1p2/1pq1pQp1/p3P2p/P1PR3P/5NK1/2P2PP1/8 w - - 4 33',
    rootComment:
      'White to move. You own the d-file and the dark squares around Black’s king. Beginner training says keep the king home until the endgame — Short shows why that rule bends when the board is safe and the imbalance asks for one more attacker.',
    steps: [
      {
        san: 'Kf4',
        comment:
          'Shocking — and logical. If a bishop could walk onto this dark square to force mate, you would not hesitate. The king can use the same highway because Black has no checks.',
      },
      {
        san: 'Bc8',
        comment:
          'Black shuffles. The rooks stay spectators; the bind on the open file and dark squares does not loosen.',
      },
      {
        san: 'Kg5',
        comment:
          'The king arrives. Threat: step to h6. If Black’s king tries to stop that, White still crashes through on the same dark squares.',
      },
      {
        san: 'Kh7',
        comment: 'Black’s king steps aside — still no useful check against White’s dark-square highway.',
      },
      {
        san: 'Qxg6+',
        comment: 'Crash through on the weakened dark squares — the queen joins the king’s march.',
      },
      {
        san: 'Kh8',
        comment: 'Forced — taking the queen loses faster; the bind never loosened.',
      },
      {
        san: 'Qxh5+',
        comment: 'Keep the dark-square squeeze; every check improves the pieces that own the imbalance.',
      },
      {
        san: 'Kg8',
        comment: 'Black shuffles — still no counterplay on the open file.',
      },
      {
        san: 'Kh6',
        comment: 'King walks in for the mate net — Silman’s point: the imbalance asked for one more attacker, and the king was that piece.',
      },
    ],
    branches: [
      [
        {
          san: 'Ng5',
          comment: 'Looks like a dark-square leap toward f7 — until you notice what hangs.',
        },
        {
          san: 'Qxg2',
          comment: 'Black’s queen checks through. The “obvious” knight hop fails because the kingside is not sealed.',
        },
      ],
      [
        {
          san: 'Rf4',
          comment: 'Rook wants a dark square and pressure on f7 — but it leaves a heavy piece hanging.',
        },
        {
          san: 'Qxd7',
          comment: 'Black simply takes the hanging rook. Another dark-square idea that ignored a hanging piece.',
        },
      ],
    ],
  },
  {
    matchTitles: [
      'Imbalances — Mr. Orange vs Material%',
      'Mr. Orange%',
      'Metallic%Pink%Orange%',
      'Fantasyland%',
    ],
    title: 'Imbalances — Mr. Orange vs Material & Threats',
    subtitle: 'How to Reassess Your Chess · Diagrams 16–17',
    copy:
      'Silman’s three-player parable (Fantasyland 2009): Mr. Metallic dreams of thinking like an engine; Mr. Pink lives by “material and threats”; Mr. Orange reads imbalances. White (Metallic+Pink) grab a pawn in a Center Counter; Black (Orange) takes a lead in development, the d4-hole, and pressure on the backward d-pawn. Watch who actually understands the position.',
    takeaway:
      'A chess engine can be useful — or a crutch. Imbalances give you the language to lecture the board; material-and-threats alone leave you lost at sea.',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    rootComment:
      'Mr. Metallic & Mr. Pink (White) vs Mr. Orange (Black). Metallic: any reasonable move leaves us 0.12–0.18 ahead — go for 0.18. Pink: 1.e4 hangs nothing and frees Bishop and Queen — “we’ll shred the sucker!” Orange will meet aggression with …d5 and read the imbalances, not the numbers.',
    steps: [
      {
        san: 'e4',
        comment:
          'Pink: no hang, frees light-squared bishop and queen. Orange: they gained central space, freed bishop and queen, and took d5 — good move; answer with violence.',
      },
      {
        san: 'd5',
        comment: 'Orange throws …d5 back at them. Metallic: “inferior — now we’re 0.37 up!” Pink: e-pawn hangs — take and develop with tempo on the queen.',
      },
      {
        san: 'exd5',
        comment: 'Orange: best reply. Develop and take back on d5 with the knight — especially if they don’t know the line.',
      },
      {
        san: 'Nf6',
        comment:
          'Develop first instead of recapturing with the queen (which would walk into a tempo). Metallic smells material; Pink wants to grab more space; Orange is happy to invite a pawn grab if the imbalances favor him.',
      },
      {
        san: 'c4',
        comment: 'Pink’s pawn-grab idea — clamp the centre and keep the extra pawn dream alive.',
      },
      {
        san: 'c6',
        comment: 'Metallic celebrates free material. Pink already imagines a greedy capture. Orange is ready to give the pawn for development and long-term holes.',
      },
      {
        san: 'dxc6',
        comment:
          'Orange is surprised they take — and pleased. Next: lead in development, a hole on d4, and pressure on the backward d-pawn.',
      },
      {
        san: 'Nxc6',
        comment:
          'Diagram 16. Metallic still trusts the number; Pink wants to develop, castle, and “win the endgame.” Orange already owns the imbalance story.',
      },
      {
        san: 'Nc3',
        comment:
          'Orange wants more control of d4, a developed dark-squared bishop, and castling. The next pawn push addresses all three — even if it softens a square White is too slow to use.',
      },
      {
        san: 'e5',
        comment: 'Metallic still likes the eval. Pink fears a further pawn advance against the knight, so he clamps the centre and dreams of quiet development.',
      },
      {
        san: 'd3',
        comment:
          'Orange skips trades that would repair White’s hole on d4. The bishop comes out to hit the backward pawn and keep dynamic breaks in reserve.',
      },
      {
        san: 'Bf5',
        comment: 'Metallic still trusts the pawn. Pink rejects a queen raid that walks into a fork — back to “develop and castle.”',
      },
      {
        san: 'Nf3',
        comment:
          'Orange refuses the slow queenside castling plan. The white king is still in the centre — force the play before White gets tidy.',
      },
      {
        san: 'e4',
        comment:
          'Metallic wants a rim knight and a long computer line. Pink panics at the variations and just takes in the centre — “pawn up endgame, please.”',
      },
      {
        san: 'dxe4',
        comment: 'Orange can open either way. Opening favors the lead in development — take in the centre and keep forcing choices.',
      },
      {
        san: 'Nxe4',
        comment:
          'Metallic dumps a twenty-move engine fantasy. Pink understands none of it and just develops to castle. Numbers without understanding.',
      },
      {
        san: 'Be2',
        comment: 'Orange must play with energy before White castles — develop with threats, not with quiet moves.',
      },
      {
        san: 'Bb4',
        comment:
          'Diagram 17. Metallic rejects a queen excursion that loses time. Pink finally agrees: simple development, break the pin.',
      },
      {
        san: 'Bd2',
        comment:
          'Orange takes on the pin-breaker and leaves White tangled. The three-way battle ends here — Black’s initiative is the point of the parable.',
      },
      {
        san: 'Nxd2',
        comment:
          'Silman’s moral: Metallic confuses engine output with understanding; Pink has only attack/defend ABCs; Orange — even calculating less — saw the position’s secrets through imbalances. Talk to the board and it will talk to you.',
      },
    ],
  },
  ...CURATED_REASSESS,
]

type ProseCacheEntry = {
  title: string
  prose: string
  href?: string
  diagrams?: { label: string; imagePath: string | null; fen: string | null }[]
}

function loadProseCache(): Record<string, ProseCacheEntry> {
  try {
    const file = path.join(process.cwd(), 'lib/books/generated/reassess-prose-cache.json')
    const raw = readFileSync(file, 'utf8')
    return JSON.parse(raw) as Record<string, ProseCacheEntry>
  } catch {
    return {}
  }
}

/** Apply EPUB prose cache onto curated examples (FENs/steps stay curated). */
export function withReassessBookProse(examples: ReassessExample[] = REASSESS_EXAMPLES): ReassessExample[] {
  const cache = loadProseCache()
  if (!Object.keys(cache).length) return examples
  return examples.map((example) => {
    const hit = cache[example.title]
    if (!hit?.prose || hit.prose.length <= example.copy.length) return example
    // Book prose stays; strip inline move dumps so ideas live in notes / board branches.
    let prose = cleanChapterIntro(hit.prose).slice(0, 6000)
    // Second pass: drop sentences that still look like variation dumps.
    if (looksLikeMoveDump(prose)) {
      prose = prose
        .split(/(?<=[.!?])\s+/)
        .filter((sentence) => !looksLikeMoveDump(sentence))
        .join(' ')
        .trim()
    }
    if (prose.length < 80 || looksLikeMoveDump(prose)) return example
    let root = cleanChapterIntro(hit.prose.slice(0, 1400))
    if (looksLikeMoveDump(root)) {
      root = root
        .split(/(?<=[.!?])\s+/)
        .filter((sentence) => !looksLikeMoveDump(sentence))
        .join(' ')
        .trim()
    }
    return {
      ...example,
      copy: prose,
      rootComment: !looksLikeMoveDump(root) && root.length > example.rootComment.length
        ? root.slice(0, 1200)
        : example.rootComment,
    }
  })
}

/** Prefer this for repair/import/puzzles so study rail shows book prose. */
export function getReassessExamples() {
  return withReassessBookProse(REASSESS_EXAMPLES)
}

export function describeExample(tree: StudyTree) {
  return { nodes: Object.keys(tree.nodes).length, mainline: mainlineSans(tree).join(' ') }
}
