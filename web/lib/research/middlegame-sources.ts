export type PlanSourceSnippet = {
  title: string
  url: string
  text: string
}

const UA = { Accept: 'application/json', 'User-Agent': 'AtelierChess/0.1 (study coach)' }

async function timedFetch(url: string, ms = 4500) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    return await fetch(url, { headers: UA, signal: controller.signal, cache: 'no-store' })
  } finally {
    clearTimeout(timer)
  }
}

function openingQueryParts(opening?: string, eco?: string | null) {
  const clean = (opening || '').replace(/·.*/, '').replace(/\s+/g, ' ').trim()
  const family = clean.split(/[,:]/)[0]?.trim() || ''
  const queries = [family, clean, eco || ''].map((item) => item.trim()).filter(Boolean)
  return [...new Set(queries)].slice(0, 2)
}

/** ChessVox free openings API — includes white/black plans for common openings. */
async function chessVoxOpening(query: string): Promise<PlanSourceSnippet[]> {
  try {
    const response = await timedFetch(`https://chessvox.com/api/v1/openings?q=${encodeURIComponent(query)}`)
    if (!response.ok) return []
    const body = await response.json() as {
      results?: Array<{
        eco?: string
        name?: string
        description?: string
        ideas?: { white?: string; black?: string }
        variations?: string[]
        guide?: string
      }>
      credit?: { url?: string }
    }
    return (body.results ?? []).slice(0, 2).map((result) => {
      const white = result.ideas?.white ? `White: ${result.ideas.white}` : ''
      const black = result.ideas?.black ? `Black: ${result.ideas.black}` : ''
      const variations = (result.variations ?? []).slice(0, 2).join(' · ')
      const text = [result.description, white, black, variations ? `Lines: ${variations}` : '']
        .filter(Boolean)
        .join(' ')
        .slice(0, 900)
      return {
        title: result.name || `ChessVox · ${query}`,
        url: result.guide || body.credit?.url || 'https://chessvox.com/developers',
        text,
      }
    }).filter((item) => item.text.length > 40)
  } catch {
    return []
  }
}

async function mediawikiExtract(host: 'en.wikipedia.org' | 'en.wikibooks.org', title: string): Promise<PlanSourceSnippet | null> {
  const url = new URL(`https://${host}/w/api.php`)
  url.searchParams.set('action', 'query')
  url.searchParams.set('prop', 'extracts')
  url.searchParams.set('exintro', host === 'en.wikipedia.org' ? '1' : '0')
  url.searchParams.set('explaintext', '1')
  url.searchParams.set('exchars', '900')
  url.searchParams.set('redirects', '1')
  url.searchParams.set('format', 'json')
  url.searchParams.set('origin', '*')
  url.searchParams.set('titles', title)

  try {
    const response = await timedFetch(url.toString())
    if (!response.ok) return null
    const body = await response.json() as {
      query?: { pages?: Record<string, { title?: string; extract?: string; missing?: boolean }> }
    }
    const page = Object.values(body.query?.pages ?? {})[0]
    if (!page || page.missing || !page.extract?.trim()) return null
    const path = encodeURIComponent((page.title || title).replace(/ /g, '_'))
    return {
      title: page.title || title,
      url: `https://${host}/wiki/${path}`,
      text: page.extract.trim().slice(0, 900),
    }
  } catch {
    return null
  }
}

function wikibooksTitles(opening?: string) {
  const clean = (opening || '').replace(/·.*/, '').replace(/\s+/g, ' ').trim()
  const titles = ['Chess Opening Theory', 'Chess/The Middlegame']
  if (/vienna/i.test(clean)) titles.unshift('Chess Opening Theory/1. e4/1...e5/2. Nc3')
  if (/italian|giuoco/i.test(clean)) titles.unshift('Chess Opening Theory/1. e4/1...e5/2. Nf3/2...Nc6/3. Bc4')
  if (/ruy|spanish/i.test(clean)) titles.unshift('Chess Opening Theory/1. e4/1...e5/2. Nf3/2...Nc6/3. Bb5')
  if (/sicilian/i.test(clean)) titles.unshift('Chess Opening Theory/1. e4/1...c5')
  if (/french/i.test(clean)) titles.unshift('Chess Opening Theory/1. e4/1...e6')
  if (/caro/i.test(clean)) titles.unshift('Chess Opening Theory/1. e4/1...c6')
  if (/queen.?s gambit|qg/i.test(clean)) titles.unshift('Chess Opening Theory/1. d4/1...d5/2. c4')
  if (/king.?s indian|kid/i.test(clean)) titles.unshift('Chess Opening Theory/1. d4/1...Nf6/2. c4/2...g6')
  if (/london/i.test(clean)) titles.unshift('Chess Opening Theory/1. d4/1...d5/2. Nf3/2...Nf6/3. Bf4')
  return [...new Set(titles)].slice(0, 2)
}

function wikipediaTitles(opening?: string) {
  const titles = ['Chess middlegame']
  const clean = (opening || '').replace(/·.*/, '').replace(/\s+/g, ' ').trim()
  const family = clean.split(/[,:]/)[0]?.trim()
  if (family) titles.unshift(`${family} (chess)`)
  return [...new Set(titles)].slice(0, 2)
}

function dedupe(snippets: PlanSourceSnippet[]) {
  const seen = new Set<string>()
  return snippets.filter((item) => {
    const key = item.url || item.title
    if (seen.has(key) || !item.text.trim()) return false
    seen.add(key)
    return true
  })
}

/**
 * Ground middlegame plans in real chess writing:
 * ChessVox opening plans (free API), Wikibooks Opening Theory, then Wikipedia.
 */
export async function fetchMiddlegameSources(input: {
  opening?: string
  eco?: string | null
}): Promise<PlanSourceSnippet[]> {
  const queries = openingQueryParts(input.opening, input.eco)
  const [voxBatches, wikiBooks, wikipedia] = await Promise.all([
    Promise.all(queries.map((query) => chessVoxOpening(query))),
    Promise.all(wikibooksTitles(input.opening).map((title) => mediawikiExtract('en.wikibooks.org', title))),
    Promise.all(wikipediaTitles(input.opening).map((title) => mediawikiExtract('en.wikipedia.org', title))),
  ])

  return dedupe([
    ...voxBatches.flat(),
    ...wikiBooks.filter((item): item is PlanSourceSnippet => Boolean(item)),
    ...wikipedia.filter((item): item is PlanSourceSnippet => Boolean(item)),
  ]).slice(0, 4)
}
