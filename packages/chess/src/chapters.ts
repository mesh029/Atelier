import { validateFen } from './fen'

export type PageText = { pageNumber: number; text: string }

export type ChapterDraft = {
  title: string
  startPage: number
  endPage: number
  order: number
}

const HEADING = /^(?:chapter|lesson|part)\s+([0-9]+|[ivxlcdm]+)\b[.:)\-\s]*(.*)$/i
const OPENING_HEADING = /^(?:[A-Z0-9][A-Z0-9'’\-\s]{2,60}(?:OPENING|DEFENSE|ATTACK|SYSTEM|GAMBIT|GAME|VARIATION)|(?:bird'?s?|london|italian|ruy lopez|sicilian|french|caro[- ]kann|english|queen'?s? gambit|king'?s? indian|colle|torre|trompowski)\b.*)$/i
const SILMAN_HEADING = /^(?:imbalances\b|superior minor piece\b|pawn structure\b|space\s*[—\-]|material\s*[—\-]|control of a (?:key file|hole)\b|lead in development\b|initiative\s*[—\-]|king safety\s*[—\-]|statics vs\.? dynamics\b|planning\s*[—\-]|talk to the board\b|knights\b|bishops\b).{0,80}$/i

function looksLikeHeading(line: string) {
  if (line.length < 4 || line.length > 90) return false
  if (HEADING.test(line) || OPENING_HEADING.test(line) || SILMAN_HEADING.test(line)) return true
  if (/^part\s+(one|two|three|four|five|[ivx]+)\b/i.test(line)) return true
  return false
}

function titleFromHeading(line: string, following?: string) {
  const match = HEADING.exec(line)
  if (match) {
    const inline = match[2]?.trim()
    if (inline) return inline
    // Prefer the next line as the chapter title even if it also looks like an opening heading.
    if (following?.trim()) return following.replace(/\s+/g, ' ').trim().slice(0, 120)
    return `Chapter ${match[1]}`
  }
  return line.replace(/\s+/g, ' ').trim().slice(0, 120)
}

export function proposeChapters(pages: PageText[]): ChapterDraft[] {
  const headings: { pageNumber: number; title: string }[] = []
  for (const page of pages) {
    const lines = page.text.split('\n').map((line) => line.trim()).filter(Boolean)
    for (let index = 0; index < Math.min(lines.length, 12); index += 1) {
      const line = lines[index]
      if (!looksLikeHeading(line)) continue
      const title = titleFromHeading(line, lines[index + 1])
      if (headings.some((item) => item.pageNumber === page.pageNumber && item.title === title)) continue
      headings.push({ pageNumber: page.pageNumber, title })
      break
    }
  }
  if (headings.length === 0) {
    const last = pages[pages.length - 1]?.pageNumber ?? 1
    return [{ title: 'Full book', startPage: pages[0]?.pageNumber ?? 1, endPage: last, order: 0 }]
  }
  return headings.map((heading, index) => ({
    title: heading.title,
    startPage: heading.pageNumber,
    endPage: (headings[index + 1]?.pageNumber ?? (pages[pages.length - 1]?.pageNumber ?? heading.pageNumber) + 1) - 1,
    order: index,
  }))
}

const FEN_PATTERN = /\b([rnbqkpRNBQKP1-8]+\/){7}[rnbqkpRNBQKP1-8]+\s+[wb]\s+(?:-|K?Q?k?q?)\s+(?:-|[a-h][36])\s+\d+\s+\d+\b/g

export function findFen(text: string): string | null {
  for (const match of text.matchAll(FEN_PATTERN)) {
    const valid = validateFen(match[0])
    if (valid) return valid
  }
  return null
}

export function pageNeedsOcr(text: string): boolean {
  const letters = text.replace(/\s+/g, '')
  return letters.length < 40
}
