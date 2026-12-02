# Brain — local book sources

Place the study-book files here for import scripts (`pnpm --filter web import:brain`, OCR/extract helpers).

## Expected files (keep local — not committed)

| File | Book |
|------|------|
| `kupdfnet_modern-chess-openings-15th-edition_261129_110037.pdf` | Modern Chess Openings, 15th ed. |
| `dokumen.pub_how-to-reassess-your-chess-fourth-edition-4nbsped-1890085138-9781890085131.epub` | How to Reassess Your Chess, 4th ed. |
| `kupdf_net_training_for_the_tournament.pdf` | Training for the Tournament Player |

These are **copyrighted commercial books**. Binaries stay on your machine (gitignored). Curriculum in the app is authored teaching content derived for study — not a dump of the PDFs/EPUBs.

## Import

From `web/`:

```bash
npx tsx scripts/local-db.ts   # leave running
npx tsx scripts/import-brain.ts
npx tsx scripts/seed-curated-essentials.ts
npx tsx scripts/add-mco-openings.ts
npx tsx scripts/add-essential-openings.ts
npx tsx scripts/add-mco-chapter-games.ts
```
