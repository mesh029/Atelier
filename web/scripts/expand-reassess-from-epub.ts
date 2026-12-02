/**
 * Expand Reassess curated chapters with full EPUB section prose + diagram image index.
 * Writes:
 *   lib/books/generated/reassess-prose-cache.json
 *   .cache/reassess-epub/{text,images}/
 *
 * Optional: --fen to run Groq fenFromImage on first diagram per matched chapter (needs GROQ_API_KEY).
 *
 * Usage:
 *   node --import tsx scripts/expand-reassess-from-epub.ts
 *   node --import tsx scripts/expand-reassess-from-epub.ts --fen
 */
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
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

async function main() {
  loadEnv()
  const wantFen = process.argv.includes('--fen')
  const { REASSESS_EXAMPLES } = await import('../lib/books/reassess-examples')
  const { loadReassessEpubSections, matchSectionToTitle, enrichExampleFromSection, exampleToBookUnit } = await import('../lib/books/reassess-enrich')
  const { auditBookUnit } = await import('../lib/books/book-unit')

  const epubCandidates = [
    process.env.REASSESS_EPUB_PATH,
    path.join(process.cwd(), '..', 'Brain', 'dokumen.pub_how-to-reassess-your-chess-fourth-edition-4nbsped-1890085138-9781890085131.epub'),
    path.join(process.cwd(), 'Brain', 'dokumen.pub_how-to-reassess-your-chess-fourth-edition-4nbsped-1890085138-9781890085131.epub'),
  ].filter(Boolean) as string[]
  const epubPath = epubCandidates.find((p) => existsSync(p))
  if (!epubPath) {
    console.error('Reassess EPUB not found under Brain/')
    process.exit(1)
  }

  const cacheDir = path.join(process.cwd(), '.cache', 'reassess-epub')
  const sections = await loadReassessEpubSections({ epubPath, cacheDir })
  console.log(`EPUB sections: ${sections.length} · images cache: ${cacheDir}`)

  const cache: Record<string, {
    title: string
    prose: string
    href: string
    diagrams: { label: string; imagePath: string | null; fen: string | null; fenConfidence?: number }[]
  }> = {}

  let fenHits = 0
  for (const example of REASSESS_EXAMPLES) {
    const section = matchSectionToTitle(sections, example.title)
      || matchSectionToTitle(sections, example.matchTitles[0] || '')
    if (!section) {
      console.log(`MISS  ${example.title}`)
      continue
    }
    const enriched = enrichExampleFromSection(example, section)
    const diagrams = section.diagrams.map((d) => ({ ...d }))

    if (wantFen && diagrams[0]?.imagePath && process.env.GROQ_API_KEY) {
      try {
        const { fenFromImage } = await import('../lib/research/explain')
        const imgPath = path.join(cacheDir, diagrams[0].imagePath)
        const bytes = readFileSync(imgPath)
        const mime = imgPath.endsWith('.png') ? 'image/png' : 'image/jpeg'
        const result = await fenFromImage(bytes, mime)
        if (result.fen) {
          diagrams[0] = { ...diagrams[0], fen: result.fen, fenConfidence: result.confidence }
          fenHits += 1
          const curated = example.fen.split(' ').slice(0, 4).join(' ')
          const got = result.fen.split(' ').slice(0, 4).join(' ')
          console.log(`FEN   ${example.title.slice(0, 40)} conf=${result.confidence} match=${curated === got ? 'YES' : 'diff'}`)
        }
      } catch (error) {
        console.log(`FEN?  ${example.title.slice(0, 40)} ${(error as Error).message}`)
      }
    }

    // First diagram gets curated FEN when vision missing.
    if (diagrams[0] && !diagrams[0].fen) diagrams[0].fen = example.fen

    cache[example.title] = {
      title: example.title,
      prose: enriched.copy,
      href: section.href,
      diagrams,
    }
    const unit = exampleToBookUnit(enriched, { ...section, diagrams })
    const audit = auditBookUnit(unit)
    console.log(`${audit.flags.length ? 'FLAG' : 'ok  '} prose=${String(audit.proseChars).padStart(4)} d=${audit.diagramCount} | ${example.title.slice(0, 48)} ${audit.flags.join(',')}`)
  }

  const outDir = path.join(process.cwd(), 'lib/books/generated')
  mkdirSync(outDir, { recursive: true })
  const outFile = path.join(outDir, 'reassess-prose-cache.json')
  writeFileSync(outFile, JSON.stringify(cache, null, 2))
  console.log(`Wrote ${outFile} (${Object.keys(cache).length} chapters, fenHits=${fenHits})`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
