# Performance

Last updated: 2026-12-23. Phase 1 scope only — targets in section M of the spec apply fully starting Phase 2+ once messaging/calls exist to measure. This document will gain a benchmark-results section as each phase lands; no numbers are fabricated here.

## Rendering strategy (apps/web)

- **Server Components by default.** Every route under `app/(dashboard)/` is a Server Component; only interactive leaves (`sidebar.tsx`, `login-form.tsx`, `profile-form.tsx`, `theme-provider.tsx`) are `"use client"`. This keeps the client bundle small and avoids shipping Supabase row data through client JS unnecessarily.
- **SSR for authenticated shell.** `app/(dashboard)/layout.tsx` fetches the user + profile server-side so the sidebar never flashes an unauthenticated state.
- **Middleware-based session refresh**, not a client-side check — avoids a redundant round trip on every navigation.
- **CSR reserved for real-time surfaces** (chat, calls, typing indicators, live calendar) per the spec — none exist yet in Phase 1, but the provider tree (`app/providers.tsx`) already isolates TanStack Query so Phase 2 can add client-fetched, frequently-updating data without restructuring layouts.
- No client-side data fetching duplicates a server fetch in this phase — each dashboard page does exactly one Supabase query path.

## Caching

- **TanStack Query** is wired (`app/providers.tsx`) with `staleTime: 30_000` and `refetchOnWindowFocus: false` as the default — tightened or loosened per-query once Phase 2 introduces live data. One `QueryClient` per browser tab (created in `useState`), never a module-level singleton, so SSR can't leak one user's cached data into another's response.
- **Redis** is provisioned (`apps/worker`, `infrastructure/docker/docker-compose.yml`) but not yet used for application caching — reserved for presence, rate limiting and BullMQ in Phase 2+.
- No sensitive data is cached in any shared/public cache; Next.js route handlers here never set `Cache-Control: public` on authenticated responses.

## Database

- Every foreign key has a supporting index (see migration files). The one load-bearing composite index already in place is `idx_messages_conversation_created on messages (conversation_id, created_at desc)` — the pagination path every future message-list query will use.
- RLS policies use a `security definer stable` helper (`is_conversation_member`) instead of inlining the membership subquery in every policy, so Postgres only evaluates it once per row check rather than duplicating the query plan across policies.
- No `select *` in service code; `apps/api`'s `UsersService.getProfile` and all `apps/web` queries select named columns.
- Partial unique indexes (not full composite primary keys) back `meeting_participants` and `event_attendees` so a nullable `user_id` (guests) doesn't force an artificial sentinel UUID into a primary key.

## Known bottlenecks / not yet measured
- No load testing has been run (Phase 8). Nothing in this document should be read as a verified benchmark — it is the design intent only.
- `apps/api`'s `SupabaseJwtGuard` re-verifies the JWT signature on every request with no in-memory JWKS/secret cache beyond `process.env` lookup; fine at Phase 1 traffic, worth profiling once request volume is real.
- `apps/web` dashboard pages run 1–2 Supabase queries sequentially via `Promise.all` where there are multiple — no N+1 patterns exist yet because there is no list-of-lists data yet (e.g. messages per conversation).

## Improvement backlog (tracked, not yet needed)
- Add CDN/edge caching for static marketing pages if/when they're added (none exist yet — Phase 1 has no public SSG pages).
- Virtualized message list (Phase 2): planned, not applicable until messages exist.
- Image optimization pipeline (thumbnails, WebP/AVIF) for `files`/`message_attachments`: planned for Phase 3.
