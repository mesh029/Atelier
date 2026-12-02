/**
 * Training for the Tournament Player (Dvoretsky & Yusupov).
 * Author wording kept close; moves live on the board with idea-first notes.
 */
import {
  createTree,
  mainlineSans,
  playSan,
  rekeyTree,
  updateNode,
  type StudyTree,
} from '@atelier/chess'
import { KARPOV_YUSUPOV_1983_STEPS } from '@/lib/books/tournament-analysing-karpov'
import { TIMMAN_YUSUPOV_1986_STEPS } from '@/lib/books/tournament-analysing-timman'
import { ZUKERTORT_BLACKBURNE_1883_STEPS } from '@/lib/books/tournament-technique-zukertort'
import { CURATED_TOURNAMENT } from '@/lib/books/curated-essentials'

export type TournamentStep = { san: string; comment?: string }

export type TournamentExample = {
  matchTitles: string[]
  title: string
  subtitle: string
  copy: string
  takeaway: string
  fen: string
  rootComment: string
  steps: TournamentStep[]
  branches?: TournamentStep[][]
}

function applyLine(tree: StudyTree, startId: string, steps: TournamentStep[]) {
  let next = tree
  let nodeId = startId
  for (const step of steps) {
    const played = playSan(next, nodeId, step.san)
    if (!played) throw new Error(`Illegal move ${step.san} in ${tree.title} (after ${mainlineSans(next).join(' ')})`)
    next = played.tree
    if (step.comment) next = updateNode(next, played.nodeId, { comment: step.comment })
    nodeId = played.nodeId
  }
  return next
}

export function treeFromTournamentExample(example: TournamentExample): StudyTree {
  let tree = createTree(example.title, example.subtitle, example.fen)
  tree = updateNode(tree, tree.rootId, { comment: example.rootComment.slice(0, 4000) })
  if (example.steps.length) {
    tree = applyLine(tree, tree.rootId, example.steps)
    for (const branch of example.branches ?? []) {
      if (!branch.length) continue
      tree = applyLine(tree, tree.rootId, branch)
    }
  }
  return rekeyTree(tree)
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/**
 * Ch.2 Yusupov — Analysing Your Own Games (method).
 * Three points: turning-points · reasons for mistakes · new possibilities (esp. opening).
 */
export const TOURNAMENT_EXAMPLES: TournamentExample[] = [
  {
    matchTitles: ['Analysing Your Own Games — The Method%', 'Analyzing Your Own Games — The Method%'],
    title: 'Analysing Your Own Games — The Method',
    subtitle: 'Training for the Tournament Player · Yusupov',
    copy: 'Yusupov: analysis of one’s own games is the main method by which a chessplayer can improve — impossible without a critical understanding of your own games. Still study openings, endgames, middlegames, and strong players’ games — but your own games are nearer: you played them and solved the problems put in your way. Pay attention to (1) turning-points, (2) reasons for mistakes, (3) new possibilities, especially in the opening. Conclusions you reach yourself imprint more permanently than those from other sources.',
    takeaway: 'Find the turning-point, name the weakness behind the error, then invent one concrete improvement — especially in the opening.',
    fen: START,
    rootComment: 'Yusupov’s method in three questions: Where did the assessment change? Why did I err? What new idea can I take home? Sometimes the opponent punishes our mistakes; often they remain unnoticed until analysis. Step this Open Spanish shell — the same family as the Karpov game — and practise spotting the critical moment before it arrives.',
    steps: [
      { san: 'e4', comment: 'Open game — the laboratory for many of Yusupov’s examples. Already ask: where might the assessment swing later?' },
      { san: 'e5', comment: 'Mirror. Our own games feel nearer than any others because we lived the problems and the assessments that guided us during play.' },
      { san: 'Nf3', comment: 'Develop with a threat — a tiny turning-point if Black answers poorly. Analysis can examine and define more precisely the assessments by which we were guided.' },
      { san: 'Nc6', comment: 'Natural defence. Establish where we went wrong and where we played inaccurately — even when the opponent failed to punish us.' },
      { san: 'Bb5', comment: 'Ruy Lopez — Open Spanish waters appear after …Nxe4. Recognising the critical turning-point is perhaps the most difficult aspect of chess.' },
      { san: 'a6', comment: 'Morphy — ask the bishop. Spassky told Yusupov that Fischer’s only slight relative weakness was not always sensing the critical turning-point.' },
      { san: 'Ba4', comment: 'Keep the Spanish bishop. You get rid of that kind of weakness by studying your own games critically.' },
      { san: 'Nf6', comment: 'Develop and eye e4. Second point of the method: search for the reasons for your mistakes — associate them with deficiencies in your game.' },
      { san: 'O-O', comment: 'Castle before the centre opens. A trainer helps — but the benefit comes when you yourself sense those reasons acutely and no longer wish to put up with them.' },
      { san: 'Nxe4', comment: 'Open Spanish — the fork in the road Yusupov knows intimately. Objective awareness of one’s weaknesses is the first step in correcting them.' },
      { san: 'd4', comment: 'Open the centre — a critical moment: think hard, solve the problem; the outcome can depend on a single move. Don’t drift.' },
      { san: 'b5', comment: 'Kick the bishop. Third point: look for new possibilities and moves you paid no attention to because you were fascinated by other ideas.' },
      { san: 'Bb3', comment: 'Nest. After analysis you get a better feeling for the type of position and master typical strategic and tactical methods.' },
      { san: 'd5', comment: 'Stake the centre — classical Open Spanish structure. Independent conclusions imprint permanently.' },
      { san: 'dxe5', comment: 'Recapture toward space. Final point: give considerable thought to the opening phase — improve your play, outline new plans, invent novelties.' },
      { san: 'Be6', comment: 'Develop — already ask Yusupov’s three questions. Next chapter: the full Karpov game that illustrates every point.' },
    ],
    branches: [
      [
        { san: 'e4', comment: 'Same start.' },
        { san: 'e5', comment: 'Mirror.' },
        { san: 'Nf3', comment: 'Threat.' },
        { san: 'Nc6', comment: 'Defend.' },
        { san: 'Bb5', comment: 'Ruy.' },
        { san: 'a6', comment: 'Morphy.' },
        { san: 'Ba4', comment: 'Keep.' },
        { san: 'Nf6', comment: 'Develop.' },
        { san: 'O-O', comment: 'Castle.' },
        { san: 'Be7', comment: 'Closed Spanish instead — different critical moments; still analyse your own game the same way.' },
      ],
    ],
  },
  {
    matchTitles: ['Analysing Your Own Games — Karpov%', 'Analyzing Your Own Games — Karpov%'],
    title: 'Analysing Your Own Games — Karpov vs Yusupov, 1983',
    subtitle: 'Training for the Tournament Player · Yusupov',
    copy: 'Yusupov’s essential chapter game: Karpov–Yusupov, USSR Championship 1983 (Open Spanish). He felt outplayed without understanding how or why — so he analysed until the turning-points were clear. Read the setup first; every concrete move lives on the board with his notes. After the line ends, keep reading his post-game discoveries and the moment the strategic battle was lost.',
    takeaway: 'Name Black’s knight-transfer plan, see how White prevents it move by move, mark the late knight jump as the tactical blunder — then read the post-game analysis slides for the improvements Yusupov found later.',
    fen: START,
    rootComment: 'Karpov–Yusupov, Moscow 1983. Yusupov: “I have not often felt that I have been outplayed… the most annoying thing was that I had very little appreciation of how this happened or why.” Unlock the board and step every ply — the author notes appear after each move. Ask his three questions: turning-point, reason, new possibility.',
    steps: KARPOV_YUSUPOV_1983_STEPS,
  },
  {
    matchTitles: ['Analysing Your Own Games — Timman%', 'Analyzing Your Own Games — Timman%'],
    title: 'Analysing Your Own Games — Timman vs Yusupov, 1986',
    subtitle: 'Training for the Tournament Player · Yusupov · Ch.2',
    copy: 'Continuation of Analysing Your Own Games. Timman–Yusupov, 6th game, Candidates match, Tilburg 1986 — scores level; to some extent this game decided the match. Another game with a single idea: bishop on c3 with pawns on b2 and b4. Every move carries Yusupov’s notes; after the board, keep reading.',
    takeaway: 'Hold one positional idea under fire — composure and persistence in defence can tilt wild complications when the opponent cannot stand the tension.',
    fen: START,
    rootComment: 'Timman–Yusupov, Tilburg 1986 (Candidates, game 6). Pay attention to the same features as in the Karpov game: turning-points, reasons, new possibilities, and the central theme. Author notes update after each move.',
    steps: TIMMAN_YUSUPOV_1986_STEPS,
  },
  {
    matchTitles: ['Analysing Your Own Games — Exercises%', 'Analyzing Your Own Games — Exercises%'],
    title: 'Analysing Your Own Games — Exercises',
    subtitle: 'Training for the Tournament Player · Yusupov · Ch.2',
    copy: 'Yusupov closes the chapter with three positions from contemporary practice. They are not studies — solutions may not be strictly unique. Regard the task as a challenge: substantial positions demanding imagination, inventiveness, and precise calculation. In two of three, very strong grandmasters made mistakes. When you analyse your own games, constantly search for — and occasionally find — such oversights. Solutions are at the back of the book; here the board opens a calculation laboratory so you practise the same muscles.',
    takeaway: 'Treat exercise positions as a challenge — the same search for oversights you must bring to your own games.',
    fen: START,
    rootComment: 'Exercise laboratory. Step a sharp Open Spanish fragment and calculate candidate moves out loud before each Next — the habit Yusupov wants when you face diagrams 4, 5, and 6 in the book.',
    steps: [
      { san: 'e4', comment: 'Warm-up laboratory — same Open Spanish family as the Karpov game. Before each move, name two candidate moves.' },
      { san: 'e5', comment: 'Mirror. Imagination first, then precise calculation.' },
      { san: 'Nf3', comment: 'Threat. In the book exercises, grandmasters missed the key idea — your chance to do better.' },
      { san: 'Nc6', comment: 'Defend.' },
      { san: 'Bb5', comment: 'Spanish — critical moments hide in quiet positions too.' },
      { san: 'a6', comment: 'Ask.' },
      { san: 'Ba4', comment: 'Keep.' },
      { san: 'Nf6', comment: 'Develop.' },
      { san: 'O-O', comment: 'Castle.' },
      { san: 'Nxe4', comment: 'Open — already a turning-point if White drifts.' },
      { san: 'd4', comment: 'Calculate before you take — the exercise habit.' },
      { san: 'b5', comment: 'Kick.' },
      { san: 'Bb3', comment: 'Nest.' },
      { san: 'd5', comment: 'Stake.' },
      { san: 'dxe5', comment: 'Space.' },
      { san: 'Be6', comment: 'Develop — return to the book diagrams with this calculation habit warm.' },
    ],
  },
  {
    matchTitles: ["Analysing Your Own Games — The Annotator%", "Analyzing Your Own Games — The Annotator%"],
    title: "Analysing Your Own Games — The Annotator's Doubts",
    subtitle: 'Training for the Tournament Player · Dvoretsky · Ch.2',
    copy: 'Mark Dvoretsky closes Chapter Two: The Annotator’s Doubts. Annotations can emphasise the wrong points without changing a single variation — the angle from which a game is viewed is terribly important. By stressing certain points you can “prove” a game was interesting or uninteresting, full of errors or virtually error-free. If you wish a complete picture, examine and re-examine the annotators’ conclusions, and pay particular attention to recommendations made almost imperceptibly “in passing.” The board walks Dvoretsky–Agzamov (Alma-Ata 1976), the game he uses to show how emphasis shifts.',
    takeaway: 'Re-examine annotators’ conclusions — emphasis can change the story without changing a variation.',
    fen: START,
    rootComment: 'Dvoretsky–Agzamov, Semi-Final, All-Union Student Games, Alma-Ata 1976. Watch how the notes argue — and keep asking what emphasis might be missing.',
    steps: [
      { san: 'c4', comment: 'English / transposition path into a French-like structure after e4–e5.' },
      { san: 'Nf6', comment: 'Flexible development.' },
      { san: 'Nc3', comment: 'Develop.' },
      { san: 'e6', comment: 'Prepare …d5.' },
      { san: 'e4', comment: 'Claim space.' },
      { san: 'd5', comment: 'Strike the centre.' },
      { san: 'e5', comment: 'Advance. As is well-known, after 4.cxd5 exd5 5.e5 Black gets excellent counterplay by sacrificing a pawn with 5…Ne4! (Qa4+ Nc6 Qxe4 Qd4! etc.). After the game move the analogous sacrifice is less effective — when, in comparison with the previous variation, it is harder for Black to activate the light-squared bishop. Dvoretsky–Petrosian, Yerevan 1975, showed White’s pull in related lines.' },
      { san: 'd4', comment: 'French structure with c4 already played.' },
      { san: 'exf6', comment: 'Take toward development.' },
      { san: 'dxc3', comment: 'Damage the structure.' },
      { san: 'bxc3', comment: 'Also played: 6.fxg7 cxd2+ 7.Bxd2 or Qxd2.' },
      { san: 'Qxf6', comment: 'Recapture — queen active early.' },
      { san: 'd4', comment: 'Centre.' },
      { san: 'c5', comment: 'Chip. After 8…cxd4 9.Bg5! Qf5 10.cxd4 Bb4+ 11.Bd2 Black can apparently equalise with accurate defence, but has no chance of more — so Agzamov chooses a more complicated continuation.' },
      { san: 'Nf3', comment: 'Develop.' },
      { san: 'h6', comment: 'Prevent Bg5 ideas.' },
      { san: 'Bd3', comment: 'Associated with a pawn sacrifice. The quiet 9.Be2 does not cause Black difficulties (…cxd4, …Bb4+, or …Bd6 and …e5 with equal chances). Here the annotator’s emphasis begins: quiet development vs ambitious gambit — which story will the notes tell?' },
      { san: 'cxd4', comment: 'Accept the invitation to complicate.' },
      { san: 'O-O', comment: 'Castle into the attack — the narrative of initiative vs material. Re-read any published notes to this game and ask: what almost imperceptible recommendations are made in passing?' },
      { san: 'dxc3', comment: 'Cash — and leave the chapter asking Yusupov’s next question: how should we study games so that emphasis stays honest? That is Chapter Three.' },
    ],
  },
  {
    matchTitles: ['Technique of Working — Methods%', 'The Technique of Working — Methods%'],
    title: 'Technique of Working — Methods',
    subtitle: 'Training for the Tournament Player · Yusupov · Ch.3',
    copy: 'Chapter Three, Part I (Yusupov): how games should be studied — classics or one’s own — and methods that enable maximum benefit. Without serious study of the classics it is not possible to become a proper chessplayer, just as a writer who has not read Shakespeare or an artist who has never seen Rembrandt. Even a cursory glance offers positional understanding: great players of the past understood general strategic principles and deployed pieces with great skill — typical positions, standard plans, standard methods. Concentrate on the strongest aspects of the player you study: Petrosian’s prophylaxis; Alekhine’s logical assessment, detailed planning, relentless energy. Three methods: (1) the guessing game — cover the moves and compare your intuition with the grandmaster’s (Nimzowitsch’s method); (2) pause at diagrams and lengthy notes and solve the problem yourself before reading on; (3) make positional sketches — diagram, short description, room for future examples on the same theme. The next lesson applies all three to Zukertort–Blackburne, London 1883.',
    takeaway: 'Guessing game · diagram pause · positional sketch — three habits for every classic and every own game.',
    fen: START,
    rootComment: 'Practise Method 1: after each move, pause and guess White’s or Black’s next idea before you press Next. This miniature uses the opening of Zukertort–Blackburne — the full combination waits in the next lesson.',
    steps: [
      { san: 'c4', comment: 'Guessing game begins — what would you play as Black? Cover the next move in your mind before stepping.' },
      { san: 'e6', comment: 'Compare with your guess. Sensible development, 1883 style.' },
      { san: 'e3', comment: 'What now for Black?' },
      { san: 'Nf6', comment: 'Develop — Method 2: if a note is long, stop and solve before reading further.' },
      { san: 'Nf3', comment: 'Continue.' },
      { san: 'b6', comment: 'Fianchetto plan — Method 3 seed: already sketch “queenside fianchetto vs English/Queen’s structures.”' },
      { san: 'Be2', comment: 'Quiet.' },
      { san: 'Bb7', comment: 'Horwitz bishop appears.' },
      { san: 'O-O', comment: 'Castle — pause and guess White’s next improving move.' },
      { san: 'd5', comment: 'Stake the centre — Method 1 in action.' },
      { san: 'b3', comment: 'Support a queenside fianchetto — sketch this structure.' },
      { san: 'Bd6', comment: 'Develop toward the kingside — compare with your guess.' },
      { san: 'Bb2', comment: 'Horwitz vs Horwitz — both bishops on the long diagonals.' },
      { san: 'O-O', comment: 'Castle — you are ready for the full London 1883 game and Zukertort’s combination.' },
    ],
  },
  {
    matchTitles: ['Technique of Working — Zukertort%', 'Zukertort%Blackburne%'],
    title: 'Technique of Working — Zukertort vs Blackburne, 1883',
    subtitle: 'Training for the Tournament Player · Yusupov · Ch.3',
    copy: 'Yusupov’s model classic for Chapter Three: Zukertort–Blackburne, London 1883 — one of the most beautiful games, with a remarkable combination. Apply the guessing game, pause at every long note, and make positional sketches (noticing the opponent’s possibilities; the superfluous piece; exchanging pieces; king-pawn caution). Concrete moves live on the board. After the line, Part II continues the superfluous-piece theme with Dolmatov’s notebook.',
    takeaway: 'Sketch the prophylaxis, the superfluous piece, the exchange decisions, and the king-side caution — then feel Zukertort’s attacking breakthrough on the board.',
    fen: START,
    rootComment: 'Zukertort–Blackburne, London 1883. Cover the next move, compare, then read Yusupov’s note. Build sketches as the chapter asks.',
    steps: ZUKERTORT_BLACKBURNE_1883_STEPS,
  },
  {
    matchTitles: ['Technique of Working — Superfluous%', "The 'Superfluous' Piece%"],
    title: "Technique of Working — The 'Superfluous' Piece",
    subtitle: 'Training for the Tournament Player · Dvoretsky · Ch.3',
    copy: 'Chapter Three, Part II (Dvoretsky): The ‘Superfluous’ Piece — and the positional sketches Yusupov began from Zukertort’s knight retreat. Sketches are associated with the chess nature of positions; assembling them enlarges your positional arsenal. Dvoretsky shows how Dolmatov’s notebook recorded such ideas, then examines psychological errors in defence and conversion — offering a draw when winning, playing for a win through inertia when equality was enough, emotional recaptures. Be as honest as Dolmatov when analysing your own play.',
    takeaway: 'Avoid unnecessary exchanges when you have space; notice psychological inertia when the assessment flips; write sketches so ideas imprint.',
    fen: START,
    rootComment: 'Lab for the superfluous-piece idea: keep knights on the board when you have space, drive the opponent’s piece from an outpost, then improve. Step and name the sketch title you would write on a sheet.',
    steps: [
      { san: 'c4', comment: 'English structures often show superfluous-piece themes — knights tripping over the same outpost.' },
      { san: 'e5', comment: 'Claim.' },
      { san: 'Nc3', comment: 'Develop.' },
      { san: 'Nf6', comment: 'Develop.' },
      { san: 'Nf3', comment: 'Develop.' },
      { san: 'Nc6', comment: 'Two knights — already ask which might become superfluous on the same square later.' },
      { san: 'g3', comment: 'Fianchetto.' },
      { san: 'd5', comment: 'Strike.' },
      { san: 'cxd5', comment: 'Open.' },
      { san: 'Nxd5', comment: 'Recapture — classic moment: White may avoid Nxd5 exchanges to keep pressure (echo of Nb1!).' },
      { san: 'Bg2', comment: 'Develop without rushing to trade the knight that could be driven instead.' },
      { san: 'Nb6', comment: 'Retreat — the outpost story continues.' },
      { san: 'O-O', comment: 'Castle.' },
      { san: 'Be7', comment: 'Develop.' },
      { san: 'd3', comment: 'Solidify — write your sketch: “Avoiding exchanges when ahead in space.”' },
      { san: 'O-O', comment: 'Complete — then re-read Dolmatov’s notebook honesty from the chapter slides.' },
    ],
  },
  {
    matchTitles: ["A Chessplayer's Strengths and Weaknesses%", 'A Chess Player\'s Strengths and Weaknesses%'],
    title: "A Chessplayer's Strengths and Weaknesses",
    subtitle: 'Training for the Tournament Player · Dvoretsky',
    copy: 'Before the board: Dvoretsky’s diagnosis chapter — the essential text for a plateaued player. Wins and losses come from a mix of objective laws and personal qualities. Many get “bogged down” only studying openings; the school’s task is a diagnosis of strengths and weaknesses, then a training programme. Endgame weakness (theory or technique) is a classic plateau trap — illustrated here on the board as a short line that simplifies into a technical ending where the plan, not the opening name, decides.',
    takeaway: 'Get a diagnosis: name one strength to weaponise and one weakness (often endgame technique) to train — openings alone will not unstick a plateau.',
    fen: START,
    rootComment: 'Dvoretsky: chess mastery has many components — strong in some, weak in others. Plateaued players often over-invest in openings while endgame technique leaks points. Play a short line that reaches a simplified ending; ask what plan the position demands.',
    steps: [
      { san: 'd4', comment: 'Queen’s pawn — many “opening-only” players feel safe here.' },
      { san: 'd5', comment: 'Classical reply.' },
      { san: 'c4', comment: 'Ask the centre.' },
      { san: 'e6', comment: 'Solid.' },
      { san: 'Nc3', comment: 'Develop.' },
      { san: 'Nf6', comment: 'Develop.' },
      { san: 'Bg5', comment: 'Pin.' },
      { san: 'Be7', comment: 'Break the pin.' },
      { san: 'e3', comment: 'Solidify.' },
      { san: 'O-O', comment: 'Castle.' },
      { san: 'Nf3', comment: 'Develop.' },
      { san: 'Nbd7', comment: 'Support.' },
      { san: 'Rc1', comment: 'Typical QGD shell.' },
      { san: 'c6', comment: 'Triangle.' },
      { san: 'Bd3', comment: 'Aim.' },
      { san: 'dxc4', comment: 'Release.' },
      { san: 'Bxc4', comment: 'Recapture.' },
      { san: 'Nd5', comment: 'Offer trades — toward an ending.' },
      { san: 'Bxe7', comment: 'Trade.' },
      { san: 'Qxe7', comment: 'Recapture.' },
      { san: 'O-O', comment: 'Castle.' },
      { san: 'Nxc3', comment: 'Simplify.' },
      { san: 'Rxc3', comment: 'Recapture.' },
      { san: 'e5', comment: 'Chip — opening the position before the ending.' },
      { san: 'dxe5', comment: 'Take.' },
      { san: 'Nxe5', comment: 'Recapture.' },
      { san: 'Nxe5', comment: 'Trade.' },
      { san: 'Qxe5', comment: 'Recapture — queens and heavy pieces remain; technique now decides.' },
      { san: 'Qd4', comment: 'Offer a queen trade into a pure technical phase — Dvoretsky’s point: can you play this as well as you play your pet opening?' },
      { san: 'Qxd4', comment: 'Accept.' },
      { san: 'exd4', comment: 'Recapture — now the “diagnosis” question: what is the plan with the isolani / file / bishop vs knight remnants?' },
    ],
    branches: [
      [
        { san: 'd4', comment: 'Same start.' },
        { san: 'Nf6', comment: 'Flexible — often leads to endless opening study.' },
        { san: 'c4', comment: 'Space.' },
        { san: 'g6', comment: 'KID/Grünfeld path — sharp theory.' },
        { san: 'Nc3', comment: 'Develop.' },
        { san: 'Bg7', comment: 'Fianchetto.' },
        { san: 'e4', comment: 'Big centre.' },
        { san: 'd6', comment: 'Support.' },
        { san: 'Nf3', comment: 'Classical.' },
        { san: 'O-O', comment: 'Castle — Dvoretsky would still ask: after the theory ends, where is your endgame technique?' },
      ],
    ],
  },
  ...CURATED_TOURNAMENT,
]

export function assertTournamentReadable(examples: TournamentExample[] = TOURNAMENT_EXAMPLES) {
  for (const example of examples) {
    const tree = treeFromTournamentExample(example)
    for (const step of example.steps) {
      if (!step.comment?.trim()) throw new Error(`Silent step ${step.san} in ${example.title}`)
    }
    if (mainlineSans(tree).length < 8) throw new Error(`Too thin: ${example.title}`)
  }
}
