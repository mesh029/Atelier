# Environment reference (safe to commit)

Use this as the checklist when deploying. Real values live in `web/.env` (local, gitignored) or your host’s secret store.

| Variable | Required | Notes |
|----------|----------|--------|
| `DATABASE_URL` | yes | Postgres URL. Aiven: include `?sslmode=require`. |
| `BETTER_AUTH_URL` | yes | Public site origin, e.g. `https://your-app.vercel.app` |
| `BETTER_AUTH_SECRET` | yes | Long random string (not the DB password) |
| `GROQ_API_KEY` | for AI | Coach / quizzes / TTS |
| `GROQ_TEXT_MODEL` | optional | Default in `.env.example` |
| `GROQ_VISION_MODEL` | optional | Book OCR helpers |
| `GROQ_TTS_MODEL` | optional | Study voice |
| `GROQ_TTS_VOICE` | optional | Study voice |

## Aiven host (no password)

```
pg-8c94b7b-aririmeshack-443e.a.aivencloud.com:27014/defaultdb
```

Password stays in Aiven console → Services → your PG → Connection information. Put the full URL only in `.env` or the platform’s env UI.

## Seed a fresh remote DB

```bash
cd web
cp .env.example .env   # then paste DATABASE_URL
npx tsx scripts/bootstrap-db.ts
npx tsx scripts/seed-all.ts
```

## Deploy build

```bash
# from repo root
pnpm install
pnpm --filter web build
pnpm --filter web start
```

Or Docker: `docker build -t atelier-web -f web/Dockerfile .` then run with `-e DATABASE_URL=...`.
