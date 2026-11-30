import { mainlineSans, type StudyTree } from '@atelier/chess'
import type { ReassessExample, ReassessStep } from '@/lib/books/reassess-examples'
import { treeFromReassessExample } from '@/lib/books/reassess-examples'

/**
 * Reassess / curated-diagram import standard
 * -----------------------------------------
 * Goal: a student can press Next from ply 0 → end and always have
 * something accurate to read under the board (never a silent stretch).
 *
 * Required for every chapter:
 * 1. `copy` — one clear intro (what imbalance / what to look for)
 * 2. `takeaway` — one reusable sentence
 * 3. `rootComment` — ply-0 teaching note (may overlap copy; UI dedupes)
 * 4. **Every mainline step has a non-empty `comment`** (White and Black)
 * 5. Branch steps that teach a choice also carry comments on key plies
 * 6. Wording: short, concrete, board-tied — no jargon dumps, no “see text”
 * 7. **Moves on the board, ideas in the notes** — no typed-out variations in copy/comments
 *
 * Fail the import if mainline comment coverage < 100% or prose dumps move-lists.
 */

/** Detect “Ng5 fails to …Qxg2+; 2…Kh7 3.Qxg6+” style dumps that belong on the board. */
export function looksLikeMoveDump(text: string) {
  const t = text.replace(/\s+/g, ' ').trim()
  if (!t) return false
  // Full SAN-ish tokens (not bare square names like e6 alone).
  const moveToken = /(?:^|[^A-Za-z0-9])(?:[NBRQK][a-h1-8x=#+\-]{1,6}|[a-h]x[a-h][1-8]|[a-h][1-8]=[NBRQ]|O-O-O|O-O)(?=$|[^A-Za-z0-9])/g
  const tokens = t.match(moveToken) || []
  if (tokens.length >= 5) return true
  if (/\d+\s*\.\s*(?:\.\.\.)?[NBRQKa-hO]/.test(t) && tokens.length >= 3) return true
  if (/fails to\s*[…. ]{0,4}[NBRQK]?[a-hx]/.test(t)) return true
  // Explicit variation lists: "Ng5 …; Rf4 …" or "2…Kh7 3.Qxg6+"
  if (/[NBRQK][a-h1-8x+#]{1,5}\s*[….].{0,12}[NBRQK]?[a-hx].{0,20};\s*[NBRQK]/.test(t)) return true
  if (/\d+\s*…\s*[NBRQK]?[a-h].{0,20}\d+\s*\./.test(t)) return true
  return false
}

export function stepsMissingComments(steps: ReassessStep[]) {
  return steps
    .map((step, index) => ({ index, san: step.san, ok: Boolean(step.comment?.trim()) }))
    .filter((row) => !row.ok)
}

export function auditReassessExample(example: ReassessExample) {
  const missing = stepsMissingComments(example.steps)
  const tree = treeFromReassessExample(example)
  const mainline = mainlineSans(tree)
  const commented = mainline.filter((san, index) => {
    // root + each mainline node after play — verify via tree walk
    void san
    void index
    return true
  })
  const coverage = example.steps.length
    ? (example.steps.length - missing.length) / example.steps.length
    : 0

  const branchGaps = (example.branches ?? []).flatMap((branch, bi) =>
    stepsMissingComments(branch).map((gap) => ({ branch: bi, ...gap })),
  )

  const proseFields = [
    { where: 'copy', text: example.copy },
    { where: 'rootComment', text: example.rootComment },
    ...example.steps.map((step, index) => ({ where: `steps[${index}:${step.san}]`, text: step.comment || '' })),
  ]
  const moveDumps = proseFields.filter((row) => looksLikeMoveDump(row.text))

  return {
    title: example.title,
    mainlinePlies: mainline.length,
    stepCount: example.steps.length,
    missingMainline: missing,
    missingBranches: branchGaps,
    moveDumps,
    coverage,
    ok:
      missing.length === 0
      && example.copy.trim().length >= 60
      && example.takeaway.trim().length >= 20
      && moveDumps.length === 0,
    tree,
    commentedCount: commented.length,
  }
}

export function assertAllReassessReadable(examples: ReassessExample[]) {
  const failures = examples.map(auditReassessExample).filter((row) => !row.ok)
  if (!failures.length) return { ok: true as const, failures: [] }
  const detail = failures
    .map((row) => {
      const parts: string[] = []
      if (row.missingMainline.length) parts.push(`missing notes on [${row.missingMainline.map((m) => m.san).join(', ')}]`)
      if (row.moveDumps.length) parts.push(`move-dumps in ${row.moveDumps.map((d) => d.where).join(', ')}`)
      return `${row.title}: ${parts.join('; ')}`
    })
    .join('\n')
  throw new Error(`Reassess reading standard failed:\n${detail}`)
}

/** Ply map for humans: NOTE vs ---- */
export function plyCommentMap(tree: StudyTree) {
  const root = tree.nodes[tree.rootId]
  const rows: { san: string; flag: 'NOTE' | '----'; preview: string }[] = [
    { san: '(start)', flag: root?.comment?.trim() ? 'NOTE' : '----', preview: (root?.comment || '').slice(0, 72) },
  ]
  let id = tree.rootId
  while (true) {
    const node = tree.nodes[id]
    const childId = node?.childIds.find((cid) => tree.nodes[cid]?.isMainline) ?? node?.childIds[0]
    if (!childId) break
    const child = tree.nodes[childId]!
    const text = (child.comment || '').trim()
    rows.push({ san: child.san || '?', flag: text ? 'NOTE' : '----', preview: text.slice(0, 72) })
    id = childId
  }
  return rows
}
