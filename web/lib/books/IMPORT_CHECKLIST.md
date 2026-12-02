# Book / study import checklist

Use this every time we import or repair a book chapter (MCO, Reassess, sample games, Lichess studies). The goal is **full author content readable under the board**, not a thin move skeleton.

## Reassess / diagram reading standard (hard gate)

For every curated Silman-style chapter in `reassess-examples.ts`:

1. `copy` ≥ ~60 chars — what imbalance / what to look for  
2. `takeaway` ≥ ~20 chars — one reusable sentence  
3. `rootComment` — ply-0 teaching note  
4. **Every mainline `{ san, comment }` has a non-empty comment** (White *and* Black)  
5. Branch teaching plies also commented  
6. Wording: short, board-tied, no silent stretches, no “see the book”  
7. **Moves on the board, ideas in the notes** (hard rule)
   - Notes explain *why* / *what imbalance* / *what to feel* — not a typed-out variation.
   - Rejected tries and side lines become real `branches` (clickable on the board), each ply with a short why-note.
   - Bad: `Ng5 fails to …Qxg2+; Rf4 fails to …Qxd7` inside `copy`  
   - Good: prose “The obvious knight and rook hops both hang something” + board branches `Ng5` / `Rf4`
   - Bad: `2…Kh7 3.Qxg6+ 4.Qh6+ 5.Kf6` dumped into a comment  
   - Good: “If the king tries to stop Kh6, White still mates on the dark squares” + optional board branch

Validate with `assertAllReassessReadable` / `auditReassessExample` in `lib/books/reassess-reading-standard.ts` before writing the DB. Fail the import if mainline coverage &lt; 100%.

UI: story lives in the **right-hand study panel** next to the board. Left rail is Library only.

Voice: AI voice (Groq Orpheus / browser fallback) reads the note. Prefer spoken ideas over move dumps.

## 1. Capture the source completely

- Prefer the author’s own annotated PGN / EPUB diagram lines over OCR prose dumps.
- **Chapter intro first:** every chapter has author prose *before* move 1 (the setup / “before we start annotating” text). Capture it as:
  1. `lesson.copy` — shown in the study rail as **AUTHOR INTRO**,
  2. root-node `comment` (PGN `gameComment` / `{ … }` before the first move) — so ply 0 also has the voice on the board.
- Keep `{ author notes }` on **every instructional ply**, not only the “highlight” moves.
- Keep `[%cal]` / `[%csl]` only on key moments so the board stays readable.
- If the source has long prose between moves, convert it into short notes on the ply they belong to — do not leave a stretch of silent moves.
- Record stable identity fields: title, subtitle (book name), match patterns for upserts.

## 2. Prefer structured steps for curated chapters

For teaching chapters we own (Reassess diagrams, repaired openings):

- Use explicit `{ san, comment }` steps (see `reassess-examples.ts`) when possible.
- `treeFromMoveText` / PGN is fine for games, but **verify comments stuck to nodes** after parse.
- Add side branches as real tree alternatives from the decision ply (not prose-only).

## 3. Validate before writing the DB

Run a tree audit for each chapter:

1. Parse / build the tree.
2. Count mainline plies.
3. Count nodes with non-empty author `comment` (after stripping `[%cal]`/`[%csl]`).
4. Fail if:
   - mainline is stubby for a study chapter (rough guide: openings ≥ ~10 plies; strategy diagrams ≥ ~8 unless forced mate),
   - **comment coverage is sparse** (for annotated games: nearly every ply; for diagrams: comments on every key plan move),
   - illegal moves appear in the line.
5. Print a ply map: `NOTE` vs `----` per SAN so silent stretches are obvious.

Example check (Capablanca-style):

```ts
// for each node on mainline:
// text = comment without [%cal]/[%csl]
// flag missing SANs — should be [] for fully annotated games
```

## 4. Upsert carefully — delete stubs

- Match existing lessons with **multiple** title patterns (`matchTitles`), including short aliases.
- After upsert, scan for duplicates of the same teaching idea:
  - same / similar title,
  - tiny node count (stub),
  - keep the richest tree, delete the stub.
- Never leave a 2–4 node “Bishops vs. Knights”-style alias next to the real chapter.

Scripts:

- `npm run reassess:expand` — EPUB → prose cache + diagram image index (`lib/books/generated/reassess-prose-cache.json`)
- `npm run reassess:repair` — curated Silman chapters + stub purge (uses enriched prose)
- `npm run reassess:audit` — Reassess ply / DB coverage
- `npm run study:audit` — pathway audit (slides, puzzles, prose length)
- `web/scripts/repair-openings.ts` / `add-mco-openings.ts` — MCO repertoire PGNs
- Sample games live in `web/lib/samples/` and load via `catalog.ts` (no DB required)

Book → board contract (`lib/books/book-unit.ts`):

1. Extract EPUB/PDF sections with diagrams (`epub-units.ts`)
2. Keep curated FENs + annotated `steps` (never invent moves from prose)
3. Overlay full section prose onto `copy` / `rootComment`
4. Slides + puzzles derive from the enriched chapter
5. Optional: `reassess:expand --fen` verifies diagram images via Groq vision

## 5. UI display rules (do not strip author voice)

- Study side panel always shows **CHAPTER INTRO** from `lesson.copy` (persistent while you step — students must be able to re-read it).
- Move notes (`node.comment`) appear below the intro; do not hide the intro after ply 0.
- `sanitizeStudyComment` may trim junk labels, but must **not** aggressively clip author teaching notes (allow ~420 chars).
- At ply 0, if root comment only repeats `lesson.copy`, the intro panel is enough — don’t double-print it as the move note.

## 6. Post-import smoke test

1. Open the chapter in `/study/...`.
2. Step from move 1 to the end.
3. Confirm the author panel updates past the opening (no silent middle/end).
4. Confirm side lines still carry notes where defined.
5. Confirm no competing stub title appears in the book shelf.

## Lessons learned (do not repeat)

| Failure | Cause | Fix |
| --- | --- | --- |
| Capablanca silent after early moves | Source PGN only annotated ~6 key plies | Annotate full game; audit coverage before ship |
| Chapter intro missing after first moves | Intro only in collapsed UI / empty `copy` / empty root | Store `lesson.copy` + root/`gameComment`; rail AUTHOR INTRO |
| Reassess “3-move” chapters | Stub lesson alias + thin curated line | Delete stubs; expand lines; multi-title match |
| Notes “missing” though tree has them | Over-aggressive comment sanitizer / wrong lesson id | Raise clip limit; verify loaded lesson id |
| Import looks fine, shelf shows junk | Duplicate titles with tiny trees | Dedupe by title + node count after repair |

## Minimum bar for “fully captured”

- [ ] Legal mainline from the book’s diagram / game
- [ ] **Chapter intro** captured (`lesson.copy` ≥ ~80 chars + root comment)
- [ ] Author wording on instructional plies (game: essentially all plies)
- [ ] Root / chapter takeaway present
- [ ] Branches that the author actually discusses
- [ ] No stub duplicates in the shelf
- [ ] Automated ply-coverage + intro audit passes (`backfill-chapter-intros.ts` / audits)
- [ ] Manual step-through of opening → middlegame → end

Repair helpers:

- `web/scripts/backfill-chapter-intros.ts` — enrich thin `copy` and stamp root comments from intros
- `web/scripts/audit-reassess.ts` — Reassess ply coverage
