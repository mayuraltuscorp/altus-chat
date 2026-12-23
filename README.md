# Altus Chat — Unified Communications Platform

A WhatsApp/Meet/Teams/Calendar-inspired communications platform: messaging, voice/video calling, meetings and calendar, sharing one Supabase-backed database and NestJS API across Web (Next.js), Android and iOS (Expo/React Native).

> **Status: Phase 1 complete.** Monorepo, database schema, authentication (email/password + Google OAuth), and the base design system/dashboard shell are real and working end-to-end once you provide Supabase credentials. Messaging, calls, meetings, calendar sync and administration are scaffolded (schema + routes exist) but not yet implemented — see [PROJECT_STATUS.md](./PROJECT_STATUS.md) for the exact feature-by-feature state and the Phase 2–8 roadmap.

## Monorepo layout

```
apps/
  web/        Next.js App Router web client
  mobile/     Expo Router React Native app (Android + iOS)
  api/        NestJS REST + WebSocket backend
  admin/      Administration portal (Next.js)
  worker/     BullMQ background job processor
packages/
  ui/         Shared design-system components (web + admin)
  types/      Shared TypeScript domain types
  validation/ Shared zod schemas
  auth/       Shared Supabase auth client helpers
  database/   SQL migrations + seed scripts + service-role client
  api-client/ (reserved) typed REST client generated from OpenAPI
  realtime/   (reserved) shared Socket.IO client wrapper
  encryption/ (reserved) E2EE primitives for Phase 7
  config/     Shared Tailwind/TypeScript config
infrastructure/
  docker/     Docker Compose + Dockerfiles for local/prod
  turn/       coturn config (STUN/TURN, Phase 4+)
  livekit/    LiveKit server config (Phase 4+)
documentation/ Architecture notes
```

## Prerequisites

- Node.js 20+
- pnpm 9+ (`corepack enable` then `corepack prepare pnpm@9.12.0 --activate`)
- A [Supabase](https://supabase.com) project (free tier is enough to start)
- Docker (optional, for Redis/local full-stack boot)

## Getting started

1. **Install dependencies**
   ```bash
   pnpm install
   ```

2. **Create a Supabase project** at https://supabase.com, then copy `.env.example` to `.env` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `SUPABASE_DB_URL` — all from Project Settings → API / Database.
   - Enable **Email** and **Google** providers under Authentication → Providers (Google needs `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` from Google Cloud Console; add the Supabase callback URL shown in the Supabase dashboard to the Google OAuth client's redirect URIs).

3. **Run database migrations**
   ```bash
   pnpm db:migrate
   ```
   This applies every file in `packages/database/migrations/` in order and tracks what's applied in `schema_migrations`, so it's safe to re-run.

4. **(Optional) Seed demo users**
   ```bash
   pnpm db:seed
   ```

5. **Start the web app and API together**
   ```bash
   pnpm dev
   ```
   - Web: http://localhost:3000
   - API: http://localhost:4000 (Swagger docs at `/api/docs`)
   - Admin: http://localhost:3001

6. **Mobile app**
   ```bash
   cd apps/mobile
   cp .env.example .env   # set EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY
   pnpm dev
   ```
   Native modules (CallKit, push, biometrics) require an EAS development build, not Expo Go, starting in Phase 4. `expo start` works for Phase 1's auth screens today.

## Running with Docker

```bash
cd infrastructure/docker
docker compose up --build
```
Boots Redis, the API, the worker and the web app. Supabase remains cloud-hosted (or run via the separate Supabase CLI) — this stack never includes a Postgres container to avoid drifting from Supabase's managed auth/storage/RLS behavior.

## Architecture documentation

- [documentation/architecture.md](./documentation/architecture.md) — system architecture, data flow, and how each app/package fits together.
- [PROJECT_STATUS.md](./PROJECT_STATUS.md) — feature completion tracker, known issues, phase roadmap.
- [PERFORMANCE.md](./PERFORMANCE.md) — rendering strategy, caching layers, DB optimization notes, and benchmark targets.
- API reference: run the API and visit `/api/docs` for live OpenAPI/Swagger docs.

## Security notes

- Row Level Security is enabled on every table in `packages/database/migrations/`; the API server uses the Supabase **service role** key (server-only, never shipped to clients) for operations that must bypass RLS, such as account deletion.
- `SUPABASE_SERVICE_ROLE_KEY` must never reach the browser or mobile bundle. It is read only by `apps/api` and `apps/worker`.
- End-to-end encryption is **not yet implemented** (Phase 7). Until then, treat all message content as encrypted-in-transit/at-rest by Supabase, but readable by the service role and, per RLS, by conversation members — document this to end users before launch.

## License

Proprietary — internal project.
