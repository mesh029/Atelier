import { ChessStudio } from '@/components/chess-studio'
import { EMPTY_CHESS_PROGRESS } from '@/lib/progress'
import { builtinById, builtinLessons, type PuzzleSpec, type StudyTree } from '@atelier/chess'
import { listLessons, loadLessonTree } from '@/lib/books/store'
import { readProgress } from '@/lib/progress-store'
import { mergeLessonLists, sampleById } from '@/lib/samples/catalog'
import { requireUser } from '@/lib/current-user'

export default async function StudyPage({ params }: { params: Promise<{ lesson?: string[] }> }) {
  const route = await params
  const requested = route.lesson?.[0] || 'corzo-capablanca'

  // Never let a DB/auth blip become an opaque React #441 during client navigations.
  const appUser = await requireUser().catch(() => ({ id: 'local-guest', name: 'Guest', email: 'guest@local.atelier' }))
  const player = { name: appUser.name, email: appUser.email }

  const saved = await listLessons(appUser.id).catch(() => [])
  const lessons = mergeLessonLists(
    builtinLessons.map((lesson) => lesson.summary),
    saved.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      subtitle: lesson.subtitle || 'YOUR LIBRARY',
      copy: lesson.copy,
      takeaway: lesson.takeaway,
      origin: 'saved' as const,
    })),
  )

  const sample = sampleById(requested)
  const builtin = builtinById(requested)
  let tree: StudyTree = sample?.tree ?? builtin?.tree ?? sampleById('corzo-capablanca')!.tree
  let lessonId = sample?.summary.id ?? builtin?.summary.id ?? 'corzo-capablanca'
  let owned = false
  let puzzle: PuzzleSpec | null = builtin?.puzzle ?? null
  let defaultMode: 'book' | 'learn' = sample?.defaultMode ?? 'learn'
  let studyMeta = sample
    ? {
        event: sample.event,
        opening: sample.opening,
        chapterUrl: sample.chapterUrl,
        white: sample.white,
        black: sample.black,
      }
    : null

  if (!sample && !builtin) {
    const loaded = await loadLessonTree(appUser.id, requested).catch(() => null)
    if (loaded) {
      tree = loaded.tree
      lessonId = loaded.lesson.id
      owned = true
      puzzle = null
      defaultMode = 'book'
      studyMeta = {
        event: loaded.lesson.subtitle || undefined,
        opening: (
          /^(Bird Opening|London System|Italian Game|Sicilian Defense|French Defense|Ruy Lopez|Scandinavian Defense|Queen'?s Gambit|King'?s Indian|English Opening)/i.exec(loaded.lesson.title)?.[1]
          || loaded.lesson.title.replace(/\s*[—(].*$/, '').replace(/\s+repertoire.*$/i, '').trim()
          || loaded.lesson.subtitle
          || undefined
        ),
        chapterUrl: undefined,
        white: undefined,
        black: undefined,
      }
    }
  }

  const progress = await readProgress(appUser.id).catch(() => EMPTY_CHESS_PROGRESS)

  return (
    <ChessStudio
      key={lessonId}
      player={player}
      initialProgress={progress}
      lessons={lessons}
      lessonId={lessonId}
      owned={owned}
      initialTree={tree}
      initialPuzzle={puzzle}
      initialMode={defaultMode}
      studyMeta={studyMeta}
    />
  )
}
