import { treeFromPgn, updateNode, type BuiltinLesson, type LessonSummary, type StudyTree } from '@atelier/chess'
import { corzoCapablancaMeta, corzoCapablancaPgn } from '@/lib/samples/capablanca'

export type SampleLesson = BuiltinLesson & {
  defaultMode: 'book' | 'learn'
  event?: string
  opening?: string
  chapterUrl?: string
  white?: string
  black?: string
}

let cached: SampleLesson | null = null

export function capablancaLesson(): SampleLesson {
  if (cached) return cached
  let tree = treeFromPgn(corzoCapablancaPgn)
  // Ensure the author's chapter intro lives on the start position, not only in lesson metadata.
  const intro = corzoCapablancaMeta.copy.trim()
  if (intro && !tree.nodes[tree.rootId]?.comment?.trim()) {
    tree = updateNode(tree, tree.rootId, { comment: intro })
  } else if (intro && tree.nodes[tree.rootId]?.comment && !tree.nodes[tree.rootId]!.comment.includes(intro.slice(0, 48))) {
    tree = updateNode(tree, tree.rootId, {
      comment: `${intro}\n${tree.nodes[tree.rootId]!.comment}`.slice(0, 1400),
    })
  }
  cached = {
    summary: {
      id: corzoCapablancaMeta.id,
      title: corzoCapablancaMeta.title,
      subtitle: corzoCapablancaMeta.subtitle,
      copy: corzoCapablancaMeta.copy,
      takeaway: corzoCapablancaMeta.takeaway,
      origin: 'builtin',
    },
    tree,
    puzzle: null,
    defaultMode: 'book',
    event: 'Havana Match, Game 8 (1901)',
    opening: 'Vienna Gambit · Hamppe-Allgaier / Thorold',
    chapterUrl: 'https://lichess.org/study/TzIRgYvO/mxPU6tqy',
    white: corzoCapablancaMeta.white,
    black: corzoCapablancaMeta.black,
  }
  return cached
}

export function sampleCatalog(): SampleLesson[] {
  return [capablancaLesson()]
}

export function sampleById(id: string): SampleLesson | null {
  return sampleCatalog().find((lesson) => lesson.summary.id === id) ?? null
}

export function mergeLessonLists(builtin: LessonSummary[], saved: LessonSummary[]): LessonSummary[] {
  const samples = sampleCatalog().map((lesson) => lesson.summary)
  const ids = new Set(samples.map((lesson) => lesson.id))
  return [...samples, ...builtin.filter((lesson) => !ids.has(lesson.id)), ...saved]
}

export function resolveSampleTree(id: string): StudyTree | null {
  return sampleById(id)?.tree ?? null
}
