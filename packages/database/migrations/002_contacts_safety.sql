-- ============================================================================
-- 002_contacts_safety.sql
-- Contacts, blocking, reporting.
-- ============================================================================
create table if not exists public.contacts (
  owner_id uuid not null references public.users(id) on delete cascade,
  contact_id uuid not null references public.users(id) on delete cascade,
  nickname text,
  created_at timestamptz not null default now(),
  primary key (owner_id, contact_id),
  check (owner_id <> contact_id)
);
create index if not exists idx_contacts_owner on public.contacts (owner_id);

create table if not exists public.blocked_users (
  owner_id uuid not null references public.users(id) on delete cascade,
  blocked_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, blocked_id),
  check (owner_id <> blocked_id)
);
create index if not exists idx_blocked_owner on public.blocked_users (owner_id);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(id) on delete cascade,
  target_user_id uuid references public.users(id) on delete cascade,
  target_message_id uuid,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists idx_reports_status on public.reports (status);

alter table public.contacts enable row level security;
alter table public.blocked_users enable row level security;
alter table public.reports enable row level security;

create policy contacts_owner_all on public.contacts for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy blocked_owner_all on public.blocked_users for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy reports_reporter_insert on public.reports for insert with check (auth.uid() = reporter_id);
create policy reports_reporter_select on public.reports for select using (auth.uid() = reporter_id);
