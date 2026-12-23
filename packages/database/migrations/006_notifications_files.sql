-- ============================================================================
-- 006_notifications_files.sql
-- Notification center, push tokens, file metadata (storage abstraction).
-- ============================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  dedupe_key text,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user_unread on public.notifications (user_id, created_at desc) where read_at is null;
create unique index if not exists uq_notifications_dedupe on public.notifications (user_id, dedupe_key) where dedupe_key is not null;

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  device_id uuid references public.devices(id) on delete cascade,
  provider text not null check (provider in ('fcm','apns')),
  token text not null,
  created_at timestamptz not null default now(),
  unique (provider, token)
);
create index if not exists idx_push_tokens_user on public.push_tokens (user_id);

create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  storage_provider text not null default 'supabase' check (storage_provider in ('supabase','s3')),
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null,
  original_name text not null,
  checksum text,
  thumbnail_path text,
  scan_status text not null default 'pending' check (scan_status in ('pending','clean','infected','error')),
  created_at timestamptz not null default now()
);
create index if not exists idx_files_owner on public.files (owner_id);
create index if not exists idx_files_conversation on public.files (conversation_id);

alter table public.notifications enable row level security;
alter table public.push_tokens enable row level security;
alter table public.files enable row level security;

create policy notifications_owner_all on public.notifications for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy push_tokens_owner_all on public.push_tokens for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy files_owner_all on public.files for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy files_conversation_member_select on public.files for select
  using (conversation_id is not null and public.is_conversation_member(conversation_id));
