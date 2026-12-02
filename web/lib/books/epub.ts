import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

const exec = promisify(execFile)

export type EpubChapter = {
  title: string
  order: number
  href: string
  text: string
}

function stripHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n')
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

function parseContainer(xml: string) {
  const match = /full-path="([^"]+)"/.exec(xml)
  return match?.[1] ?? 'content.opf'
}

function parseOpfSpine(opf: string, opfDir: string) {
  const manifest = new Map<string, string>()
  for (const match of opf.matchAll(/<item\b[^>]*\bid="([^"]+)"[^>]*\bhref="([^"]+)"[^>]*>/gi)) {
    manifest.set(match[1], path.posix.join(opfDir, match[2]).replace(/\\/g, '/'))
  }
  for (const match of opf.matchAll(/<item\b[^>]*\bhref="([^"]+)"[^>]*\bid="([^"]+)"[^>]*>/gi)) {
    if (!manifest.has(match[2])) manifest.set(match[2], path.posix.join(opfDir, match[1]).replace(/\\/g, '/'))
  }
  const spine: string[] = []
  for (const match of opf.matchAll(/<itemref\b[^>]*\bidref="([^"]+)"[^>]*>/gi)) {
    const href = manifest.get(match[1])
    if (href) spine.push(href)
  }
  return spine
}

function parseToc(ncx: string) {
  const entries: { title: string; href: string; order: number }[] = []
  for (const match of ncx.matchAll(/<navPoint[^>]*playOrder="(\d+)"[^>]*>\s*<navLabel>\s*<text>([\s\S]*?)<\/text>\s*<\/navLabel>\s*<content src="([^"#]+)(?:#[^"]*)?"/gi)) {
    entries.push({
      order: Number(match[1]),
      title: stripHtml(match[2]).slice(0, 160) || `Section ${match[1]}`,
      href: match[3].replace(/\\/g, '/'),
    })
  }
  return entries.sort((a, b) => a.order - b.order)
}

export async function extractEpubChapters(epubPath: string): Promise<{ title: string; chapters: EpubChapter[] }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'atelier-epub-'))
  try {
    await exec('unzip', ['-qq', '-o', epubPath, '-d', dir], { timeout: 60000 })
    const container = await readFile(/* turbopackIgnore: true */ path.join(dir, 'META-INF', 'container.xml'), 'utf8')
    const opfRel = parseContainer(container)
    const opfPath = path.join(/* turbopackIgnore: true */ dir, opfRel)
    const opf = await readFile(/* turbopackIgnore: true */ opfPath, 'utf8')
    const opfDir = path.posix.dirname(opfRel)
    const title = /<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i.exec(opf)?.[1]?.replace(/<[^>]+>/g, '').trim() || path.basename(epubPath)
    const spine = parseOpfSpine(opf, opfDir)

    let tocEntries: { title: string; href: string; order: number }[] = []
    try {
      const ncxHref = /href="([^"]+\.ncx)"/i.exec(opf)?.[1]
      if (ncxHref) {
        const ncx = await readFile(path.join(dir, path.posix.join(opfDir, ncxHref)), 'utf8')
        tocEntries = parseToc(ncx).map((entry) => ({
          ...entry,
          href: path.posix.join(opfDir, entry.href).replace(/\\/g, '/'),
        }))
      }
    } catch {
      tocEntries = []
    }

    const chapters: EpubChapter[] = []
    if (tocEntries.length) {
      for (const [index, entry] of tocEntries.entries()) {
        const filePath = path.join(dir, entry.href)
        let html = ''
        try {
          html = await readFile(filePath, 'utf8')
        } catch {
          continue
        }
        const text = stripHtml(html)
        if (text.length < 40) continue
        chapters.push({ title: entry.title, order: index, href: entry.href, text })
      }
    }

    if (!chapters.length) {
      for (const [index, href] of spine.entries()) {
        let html = ''
        try {
          html = await readFile(path.join(dir, href), 'utf8')
        } catch {
          continue
        }
        const text = stripHtml(html)
        if (text.length < 40) continue
        const heading = text.split('\n').map((line) => line.trim()).find(Boolean) || `Section ${index + 1}`
        chapters.push({ title: heading.slice(0, 120), order: index, href, text })
      }
    }

    return { title, chapters }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
