import type { AnnotationColor, AnnotationSymbol, Square } from '@atelier/chess'

export type PlanVariation = {
  id: string
  label: string
  note: string
  line: string[]
  arrows: { from: Square; to: Square; color: AnnotationColor }[]
  marks: { square: Square; color: AnnotationColor; symbol: AnnotationSymbol }[]
}

export type MiddlegamePlan = {
  san: string
  title: string
  why: string
  plan: string
  /** Plain-English coach note for students — what to notice after the moves are highlighted. */
  plain: string
  detail: string
  themes: string[]
  line: string[]
  arrows: { from: Square; to: Square; color: AnnotationColor }[]
  marks: { square: Square; color: AnnotationColor; symbol: AnnotationSymbol }[]
  variations: PlanVariation[]
  source?: { title: string; url: string }
}

export function planKey(plan: MiddlegamePlan) {
  return `${plan.san}:${plan.title}:${plan.line.join(',')}`
}

export function planPlainWords(plan: MiddlegamePlan, variationId?: string | null) {
  const variation = variationId ? plan.variations.find((item) => item.id === variationId) : null
  return (variation?.note || plan.plain || plan.why || plan.plan || '').trim()
}

export function activePlanLine(plan: MiddlegamePlan, variationId?: string | null) {
  const plain = planPlainWords(plan, variationId)
  if (!variationId) return { line: plan.line, arrows: plan.arrows, marks: plan.marks, note: plain }
  const variation = plan.variations.find((item) => item.id === variationId)
  if (!variation) return { line: plan.line, arrows: plan.arrows, marks: plan.marks, note: plain }
  return { line: variation.line, arrows: variation.arrows, marks: variation.marks, note: variation.note || plain }
}
