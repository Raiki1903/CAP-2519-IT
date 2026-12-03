# CAP-2519-IT: Asset Management System for DLSU CCS AdRIC

A web app for the DLSU CCS AdRIC research labs to register, tag, lend, return, repair, inspect, and retire assets.

**Release v1.0.0 (turnover build).**

## Stack

| Part | Folder | Technology |
|---|---|---|
| Web app | `web/` | React 18 + TypeScript, built with Vite |
| API | `server/` | Express 5 + TypeScript, one folder per workflow, five layers each |
| Database | `prisma/` | Prisma 7 with MySQL 8: `schema.prisma`, `migrations/`, `seed.ts` |
| Shared code | `shared/` | Enums, constants, and types used by the web app and the API |
| Tests | `tests/` | API tests (Vitest) on a local MySQL test database |

Tool versions are in [VERSIONS.md](VERSIONS.md). A plain SQL copy of the database structure is in [database/schema.sql](database/schema.sql).

## Quick start (local)

```
npm ci
npm run prisma:generate
```

Then copy `.env.example` to `.env` and fill in the values. Never commit `.env`.

```
npm run dev:all
```

This starts the web app on port 5173 and the API on port 4000, using the database named in `.env`. For the full setup and the deployment steps, see sections 5 and 6 of the Installation Manual. For a local database with demo data, see "A fresh local database with demo data" in [docs/guides/DATABASE-MIGRATIONS.md](docs/guides/DATABASE-MIGRATIONS.md).

## Read first

1. [AGENTS.md](AGENTS.md): the rules for anyone working in this repo, people and AI agents alike.
2. [docs/contracts/lifecycle.md](docs/contracts/lifecycle.md): the rules and the data model.
3. [docs/README.md](docs/README.md): a map of the documentation.

## Checks

Run all three before every pull request:

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript check. The count of old errors is in `AGENTS.md` and must not go up |
| `npm run build` | Production build. Must pass |
| `npm test` | API tests on the local test database. Setup is in [tests/README.md](tests/README.md) |
