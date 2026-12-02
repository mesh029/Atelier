import type { LessonSummary } from '@atelier/chess'

export type MaterialLink = {
  id: string
  title: string
  subtitle?: string
}

function normalize(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/** Match a chapter/puzzle title to a study lesson for clickable material links. */
export function lessonLinksForTitle(lessons: LessonSummary[], title: string, limit = 4): MaterialLink[] {
  const needle = normalize(title)
  if (!needle || !lessons.length) return []
  const scored = lessons.map((lesson) => {
    const hay = normalize(`${lesson.title} ${lesson.subtitle || ''}`)
    let score = 0
    if (hay === needle) score = 100
    else if (hay.includes(needle) || needle.includes(hay)) score = 80
    else {
      const parts = needle.split(' ').filter((part) => part.length > 3)
      score = parts.reduce((sum, part) => sum + (hay.includes(part) ? 12 : 0), 0)
    }
    return { lesson, score }
  })
  return scored
    .filter((row) => row.score >= 24)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ lesson }) => ({
      id: lesson.id,
      title: lesson.title,
      subtitle: lesson.subtitle || undefined,
    }))
}

export function primaryLessonIdForTitle(lessons: LessonSummary[], title: string) {
  return lessonLinksForTitle(lessons, title, 1)[0]?.id ?? null
}
