/**
 * Book → board ingest contract.
 * Every study chapter should resolve to BookUnits: prose + diagrams + annotated lines.
 * Puzzles and slides derive from the same units — never replace the book with a highlight reel.
 */

export type BookDiagram = {
  /** Label in the source (e.g. "Diagram 1"). */
  label: string
  /** Relative path inside the EPUB/PDF extract (e.g. images/00002.jpeg). */
  imagePath: string | null
  /** Verified or curated FEN for the diagram, when known. */
  fen: string | null
  /** fenFromImage confidence 0–100 when fen came from vision. */
  fenConfidence?: number
}

export type BookLineStep = {
  san: string
  /** Author idea for this ply — never a silent move dump. */
  comment?: string
}

export type BookUnit = {
  /** Stable id: book:section:slug */
  id: string
  book: 'reassess' | 'tournament' | 'mco' | 'games'
  title: string
  subtitle: string
  /** Full section prose from the book (cleaned HTML → text). */
  prose: string
  /** One-sentence keep. */
  takeaway: string
  /** Diagrams in this unit (images → FEN when verified). */
  diagrams: BookDiagram[]
  /** Primary board start (usually first diagram FEN or curated). */
  fen: string
  rootComment: string
  steps: BookLineStep[]
  branches?: BookLineStep[][]
  /** EPUB/PDF source anchors for re-extract. */
  source?: {
    href?: string
    headingId?: string
    pageStart?: number
    pageEnd?: number
  }
}

export type BookUnitAudit = {
  id: string
  title: string
  proseChars: number
  diagramCount: number
  diagramsWithFen: number
  plies: number
  commentedPlies: number
  flags: string[]
}

export function auditBookUnit(unit: BookUnit): BookUnitAudit {
  const flags: string[] = []
  const commentedPlies = unit.steps.filter((s) => Boolean(s.comment?.trim())).length
  if (unit.prose.trim().length < 400) flags.push('SHORT_PROSE')
  if (unit.steps.length < 8 && !/mate|punish|king safety/i.test(unit.title)) flags.push('THIN_LINE')
  if (unit.steps.length && commentedPlies < unit.steps.length) flags.push('MISSING_PLY_NOTES')
  if (!unit.diagrams.length) flags.push('NO_DIAGRAM')
  const imaged = unit.diagrams.filter((d) => d.imagePath)
  if (imaged.length && !imaged.some((d) => d.fen)) flags.push('DIAGRAM_NEEDS_FEN')
  return {
    id: unit.id,
    title: unit.title,
    proseChars: unit.prose.trim().length,
    diagramCount: unit.diagrams.length,
    diagramsWithFen: unit.diagrams.filter((d) => Boolean(d.fen)).length,
    plies: unit.steps.length,
    commentedPlies,
    flags,
  }
}
