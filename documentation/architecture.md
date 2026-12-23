# Architecture

## High-level data flow

```
┌─────────────┐     ┌──────────────┐     ┌────────────────────┐
│  apps/web    │     │  apps/mobile │     │  apps/admin         │
│  (Next.js)   │     │  (Expo)      │     │  (Next.js)          │
└──────┬───────┘     └──────┬───────┘     └──────────┬──────────┘
       │ Supabase JS (anon key, RLS-enforced)         │
       ├─────────────────────┬─────────────────────────┤
       │                     │                         │
       ▼                     ▼                         ▼
┌─────────────────────────────────────────────────────────────┐
│                     Supabase (Postgres + Auth + Storage)      │
│  packages/database/migrations defines every table + RLS       │
└───────────────────────────┬────────────────────────────────┘
                             │ service-role key (server-only)
                             ▼
                      ┌─────────────┐        ┌─────────────┐
                      │ apps/api     │◄──────►│ apps/worker  │
                      │ (NestJS)     │  Redis │ (BullMQ)     │
                      └─────────────┘        └─────────────┘
```

- **Web, mobile and admin talk to Supabase directly** with the anon key for anything RLS can safely gate (reading your own profile, your own conversations, etc.) — this is why Phase 1's dashboard pages query Supabase from Server Components directly rather than round-tripping through `apps/api`.
- **`apps/api` exists for operations RLS cannot express**: cross-cutting actions requiring the service role (account deletion cascades, admin-only reads across users, future E2EE key management), and for the future Socket.IO gateway (Phase 2) and WebRTC/LiveKit token issuance (Phase 4).
- **`apps/worker` exists for anything that must not block a request**: reminder dispatch, push notification fan-out, file virus scanning, calendar sync — all via BullMQ queues backed by the same Redis instance the API uses for presence/rate-limiting in later phases.

## Why Supabase Auth issues the only session token

The API server does not mint its own JWTs. Supabase Auth issues an access token (HS256, signed with `SUPABASE_JWT_SECRET`) to web/mobile on login; `apps/api`'s `SupabaseJwtGuard` verifies that same token. This avoids a second token system to keep in sync, and means revoking a Supabase session (or a device logout) is immediately effective against the API too.

## Why RLS is the primary authorization layer

Every table in `packages/database/migrations/` has RLS enabled before any client can read it. This means a bug in `apps/web` or `apps/mobile` client code can leak at most what RLS already allows that user to see — it cannot escalate to another user's private data purely through a client-side mistake. `apps/api` additionally enforces its own checks for operations RLS can't model (e.g., "only admins may suspend a user").

## Package boundaries

- `packages/types`, `packages/validation` — pure, no I/O, shared by every app including the API (validation schemas are the single source of truth for both client-side form validation and future API-side DTOs).
- `packages/auth` — Supabase client factory functions only (browser/server), no business logic.
- `packages/database` — migrations + a service-role client factory. This is the only package allowed to construct a service-role Supabase client; `apps/api`/`apps/worker` import it rather than calling `createClient` themselves, so the dangerous key only has one code path into the codebase.
- `packages/ui` — presentational components only (no data fetching), shared between `apps/web` and `apps/admin`. Not shared with `apps/mobile`, which uses React Native primitives directly — a NativeWind-based shared design system is a future improvement, not assumed here.
- `packages/api-client`, `packages/realtime`, `packages/encryption` — directories exist per the required structure but are intentionally empty until the phase that needs them (Phase 2 realtime, Phase 7 encryption, and an OpenAPI-generated client once `apps/api` has enough endpoints to justify generation over hand-written fetches).

## Multi-device and cross-platform sync

Because `apps/web`, `apps/mobile` and `apps/admin` all read the same Supabase Postgres database under RLS, there is no separate "sync" step in Phase 1 — a profile edit from the web dashboard is visible on mobile on next fetch. Real-time push (so it updates *without* a refresh) is Phase 2's Socket.IO/Supabase Realtime work.
