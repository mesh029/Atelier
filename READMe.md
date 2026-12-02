# Atelier / ChessStudio

Study chess from MCO, Reassess, and Tournament Player — slides, board lines, puzzles, and master games.

## Quick start

```bash
pnpm install
cp web/.env.example web/.env   # fill DATABASE_URL + secrets
pnpm db:bootstrap              # schema on local or Aiven
pnpm db:seed                   # full library seed
pnpm dev                       # http://localhost:3000
```

## Production build

```bash
pnpm build
pnpm start
```

Docker (from repo root):

```bash
docker build -t atelier-web -f web/Dockerfile .
docker run -p 3000:3000 \
  -e DATABASE_URL='postgres://…?sslmode=require&uselibpqcompat=true' \
  -e BETTER_AUTH_URL=https://your.domain \
  -e BETTER_AUTH_SECRET='…' \
  atelier-web
```

Env checklist: [web/deploy/ENV.md](web/deploy/ENV.md). Secrets stay in `web/.env` (gitignored) or your host’s secret store — never commit passwords.
