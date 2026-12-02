/**
 * Extract diagram-anchored BookUnits from an EPUB (Reassess-style HTML).
 * Keeps prose + image paths; does not invent moves — curated FENs/lines stay authoritative.
 */
import { execFile } from 'node:child_process'
import { mkdir, readFile, readdir, rm, writeFile, copyFile, access } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import type { BookDiagram, BookUnit } from '@/lib/books/book-unit'

const exec = promisify(execFile)

export type EpubDiagramSection = {
  title: string
  headingId: string | null
  href: string
  prose: string
  diagrams: BookDiagram[]
}

function stripHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

function cleanBookProse(text: string) {
  return text
    .replace(/\bDiagram\s+\d+[A-Za-z]?\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s([,.;:!?])/g, '$1')
    .trim()
}

/** Split an HTML file into h2/h3 sections with nested diagram images. */
export function parseHtmlDiagramSections(html: string, href: string): EpubDiagramSection[] {
  const parts = html.split(/(?=<h[23]\b)/i)
  const out: EpubDiagramSection[] = []
  for (const part of parts) {
    const heading = /<h([23])\b[^>]*id="([^"]*)"[^>]*>([\s\S]*?)<\/h\1>/i.exec(part)
      || /<h([23])\b[^>]*>([\s\S]*?)<\/h\1>/i.exec(part)
    if (!heading) continue
    const title = stripHtml(heading[heading.length - 1] || '').replace(/\s+/g, ' ').trim()
    if (!title || title.length < 3) continue
    const headingId = heading.length >= 4 ? heading[2] : null
    const diagrams: BookDiagram[] = []
    for (const match of part.matchAll(/<p class="diagram-number[^"]*">\s*(Diagram\s+\d+[A-Za-z]?)\s*<\/p>[\s\S]*?<img[^>]+src="([^"]+)"/gi)) {
      const label = match[1]!.replace(/\s+/g, ' ').trim()
      const src = match[2]!.replace(/^\.\.\//, '').replace(/\\/g, '/')
      diagrams.push({ label, imagePath: src, fen: null })
    }
    // Also catch images without a diagram-number caption.
    if (!diagrams.length) {
      for (const match of part.matchAll(/<img[^>]+src="([^"]*images\/[^"]+)"/gi)) {
        diagrams.push({
          label: `Image ${diagrams.length + 1}`,
          imagePath: match[1]!.replace(/^\.\.\//, '').replace(/\\/g, '/'),
          fen: null,
        })
      }
    }
    const prose = cleanBookProse(stripHtml(part))
    if (prose.length < 80 && !diagrams.length) continue
    out.push({ title, headingId, href, prose, diagrams })
  }
  return out
}

export async function extractEpubToCache(epubPath: string, cacheDir: string) {
  await mkdir(cacheDir, { recursive: true })
  const marker = path.join(cacheDir, '.extracted')
  try {
    await access(marker)
    return cacheDir
  } catch {
    /* need extract */
  }
  const dir = await mkdtempSafe()
  try {
    await exec('unzip', ['-qq', '-o', epubPath, '-d', dir], { timeout: 120000 })
    // Copy text + images into cache
    for (const sub of ['text', 'images']) {
      const from = path.join(dir, sub)
      const to = path.join(cacheDir, sub)
      try {
        await mkdir(to, { recursive: true })
        const files = await readdir(from)
        await Promise.all(files.map((file) => copyFile(path.join(from, file), path.join(to, file))))
      } catch {
        /* optional */
      }
    }
    await writeFile(marker, new Date().toISOString(), 'utf8')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
  return cacheDir
}

async function mkdtempSafe() {
  const { mkdtemp } = await import('node:fs/promises')
  return mkdtemp(path.join(tmpdir(), 'atelier-epub-units-'))
}

export async function extractReassessSections(epubPath: string, cacheDir: string): Promise<EpubDiagramSection[]> {
  await extractEpubToCache(epubPath, cacheDir)
  const textDir = path.join(cacheDir, 'text')
  const files = (await readdir(textDir)).filter((f) => f.endsWith('.html')).sort()
  const sections: EpubDiagramSection[] = []
  for (const file of files) {
    const href = `text/${file}`
    const html = await readFile(path.join(textDir, file), 'utf8')
    sections.push(...parseHtmlDiagramSections(html, href))
  }
  return sections
}

/** Curated title aliases (normalized spaces) → EPUB heading fragments. */
const TITLE_ALIASES: Record<string, string[]> = {
  'superior minor piece knight outpost': ['superior minor piece', 'bishops vs. knights'],
  'pawn structure isolani on e6': ['pawn structure', 'weak pawns', 'passed pawns'],
  'control of a key file doubled on the open file': ['control of a key file', 'roads for rooks'],
  'king safety punish the central king': ['king safety', 'dragging down the enemy monarch'],
  'statics vs. dynamics the isolated queen pawn': ['statics vs. dynamics', 'short term and long term'],
  'planning dark square king walk': ['planning', 'creating your own future'],
  'planning follow the imbalances': ['planning', 'creating your own future'],
}

function normalizeTitle(text: string) {
  return text.toLowerCase().replace(/[—–-]/g, ' ').replace(/\s+/g, ' ').trim()
}

export function matchSectionToTitle(sections: EpubDiagramSection[], title: string) {
  const needle = normalizeTitle(title)
  const short = needle.split('(')[0]!.trim()
  const aliases = TITLE_ALIASES[short] || []

  const score = (hay: string) => {
    if (hay === short) return 100
    if (aliases.some((a) => hay.includes(a) || a.includes(hay))) return 90
    if (hay.includes(short) || short.includes(hay)) return 80
    const words = short.split(' ').filter((w) => w.length > 4)
    if (words.length && words.every((w) => hay.includes(w))) return 70
    const overlap = words.filter((w) => hay.includes(w)).length
    return overlap >= 2 ? 40 + overlap : 0
  }

  let best: EpubDiagramSection | null = null
  let bestScore = 0
  for (const section of sections) {
    const hay = normalizeTitle(section.title)
    const s = score(hay)
    if (s > bestScore) {
      best = section
      bestScore = s
    }
  }
  return bestScore >= 40 ? best : null
}

/** Build BookUnits from EPUB sections (prose + diagrams). Lines/FEN filled later by curated overlay. */
export function sectionsToBookUnits(
  sections: EpubDiagramSection[],
  book: BookUnit['book'] = 'reassess',
): BookUnit[] {
  return sections.map((section, index) => ({
    id: `${book}:epub:${index + 1}`,
    book,
    title: section.title,
    subtitle: book === 'reassess' ? 'How to Reassess Your Chess · 4th Edition' : book,
    prose: section.prose,
    takeaway: '',
    diagrams: section.diagrams,
    fen: section.diagrams.find((d) => d.fen)?.fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    rootComment: section.prose.slice(0, 500),
    steps: [],
    source: { href: section.href, headingId: section.headingId || undefined },
  }))
}
