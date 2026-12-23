-- ============================================================================
-- 008_audit_logs.sql
-- Immutable audit trail for security-sensitive actions.
-- ============================================================================
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  ip_address inet,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_actor on public.audit_logs (actor_id, created_at desc);
create index if not exists idx_audit_logs_resource on public.audit_logs (resource_type, resource_id);

alter table public.audit_logs enable row level security;

-- Audit logs are append-only and never readable through anon/authenticated
-- roles directly; only the service role (used by the API server) reads them.
create policy audit_logs_no_client_access on public.audit_logs for all using (false);
