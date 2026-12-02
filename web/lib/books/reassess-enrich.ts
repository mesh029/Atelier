/**
 * Enrich curated Reassess examples with full EPUB section prose + diagram image paths.
 * Curated FENs/steps stay authoritative; prose stops being a summary.
 */
import path from 'node:path'
import type { ReassessExample } from '@/lib/books/reassess-examples'
import {
  extractReassessSections,
  matchSectionToTitle,
  type EpubDiagramSection,
} from '@/lib/books/epub-units'
import type { BookUnit } from '@/lib/books/book-unit'

export { matchSectionToTitle, type EpubDiagramSection }

const DEFAULT_EPUB = path.join(
  process.cwd(),
  '..',
  'Brain',
  'dokumen.pub_how-to-reassess-your-chess-fourth-edition-4nbsped-1890085138-9781890085131.epub',
)

const DEFAULT_CACHE = path.join(process.cwd(), '.cache', 'reassess-epub')

let cachedSections: EpubDiagramSection[] | null = null

export async function loadReassessEpubSections(opts?: { epubPath?: string; cacheDir?: string }) {
  if (cachedSections) return cachedSections
  const epubPath = opts?.epubPath || process.env.REASSESS_EPUB_PATH || DEFAULT_EPUB
  const cacheDir = opts?.cacheDir || process.env.REASSESS_EPUB_CACHE || DEFAULT_CACHE
  cachedSections = await extractReassessSections(epubPath, cacheDir)
  return cachedSections
}

export function enrichExampleFromSection(example: ReassessExample, section: EpubDiagramSection): ReassessExample {
  const prose = section.prose.trim()
  if (prose.length < example.copy.trim().length) return example
  // Keep takeaway; replace thin copy/root with book prose (UI already truncates display).
  const rootComment = prose.slice(0, 1200)
  return {
    ...example,
    copy: prose.slice(0, 6000),
    rootComment: rootComment.length > example.rootComment.length ? rootComment : example.rootComment,
  }
}

export async function enrichReassessExamples(examples: ReassessExample[]): Promise<ReassessExample[]> {
  try {
    const sections = await loadReassessEpubSections()
    return examples.map((example) => {
      const section = matchSectionToTitle(sections, example.title)
        || matchSectionToTitle(sections, example.matchTitles[0] || '')
      if (!section) return example
      return enrichExampleFromSection(example, section)
    })
  } catch {
    return examples
  }
}

export function exampleToBookUnit(example: ReassessExample, section?: EpubDiagramSection | null): BookUnit {
  const diagrams = section?.diagrams?.length
    ? section.diagrams.map((d, i) => ({
      ...d,
      fen: i === 0 ? example.fen : d.fen,
    }))
    : [{ label: 'Curated', imagePath: null, fen: example.fen }]
  return {
    id: `reassess:${example.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}`,
    book: 'reassess',
    title: example.title,
    subtitle: example.subtitle,
    prose: example.copy,
    takeaway: example.takeaway,
    diagrams,
    fen: example.fen,
    rootComment: example.rootComment,
    steps: example.steps,
    branches: example.branches,
    source: section ? { href: section.href, headingId: section.headingId || undefined } : undefined,
  }
}
