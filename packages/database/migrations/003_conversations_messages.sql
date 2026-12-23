-- ============================================================================
-- 003_conversations_messages.sql
-- Conversations, membership, messages, receipts, reactions, attachments, edits.
-- ============================================================================
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('direct','group')),
  title text,
  avatar_url text,
  created_by uuid not null references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz
);
create index if not exists idx_conversations_last_message on public.conversations (last_message_at desc);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  muted_until timestamptz,
  archived_at timestamptz,
  last_read_message_id uuid,
  primary key (conversation_id, user_id)
);
create index if not exists idx_conv_members_user on public.conversation_members (user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.users(id),
  type text not null default 'text' check (type in ('text','image','video','audio','voice_note','document','system')),
  body text,
  reply_to_id uuid references public.messages(id) on delete set null,
  forwarded_from_id uuid references public.messages(id) on delete set null,
  idempotency_key text not null,
  edited_at timestamptz,
  deleted_for_everyone_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (conversation_id, idempotency_key)
);
-- Cursor pagination: composite index is the single most important index
-- in the whole schema — every message list query filters by conversation
-- and orders by created_at.
create index if not exists idx_messages_conversation_created on public.messages (conversation_id, created_at desc);
create index if not exists idx_messages_sender on public.messages (sender_id);
create index if not exists idx_messages_expires_at on public.messages (expires_at) where expires_at is not null;

create table if not exists public.message_edits (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  previous_body text,
  edited_at timestamptz not null default now()
);
create index if not exists idx_message_edits_message on public.message_edits (message_id);

create table if not exists public.message_receipts (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  state text not null default 'sent' check (state in ('sent','delivered','read')),
  updated_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index if not exists idx_receipts_user on public.message_receipts (user_id);

create table if not exists public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  file_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_attachments_message on public.message_attachments (message_id);

-- ---------------------------------------------------------------------------
-- RLS: membership-gated access. A helper function avoids re-querying
-- conversation_members in a correlated subquery for every policy.
-- ---------------------------------------------------------------------------
create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id and user_id = auth.uid()
  );
$$;

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_edits enable row level security;
alter table public.message_receipts enable row level security;
alter table public.message_reactions enable row level security;
alter table public.message_attachments enable row level security;

create policy conversations_member_select on public.conversations for select
  using (public.is_conversation_member(id));
create policy conversations_creator_insert on public.conversations for insert
  with check (auth.uid() = created_by);
create policy conversations_admin_update on public.conversations for update
  using (public.is_conversation_member(id));

create policy conv_members_self_select on public.conversation_members for select
  using (public.is_conversation_member(conversation_id));
create policy conv_members_self_update on public.conversation_members for update
  using (auth.uid() = user_id);

create policy messages_member_select on public.messages for select
  using (public.is_conversation_member(conversation_id));
create policy messages_member_insert on public.messages for insert
  with check (public.is_conversation_member(conversation_id) and auth.uid() = sender_id);
create policy messages_sender_update on public.messages for update
  using (auth.uid() = sender_id);

create policy message_edits_member_select on public.message_edits for select
  using (exists (select 1 from public.messages m where m.id = message_id and public.is_conversation_member(m.conversation_id)));

create policy receipts_member_select on public.message_receipts for select
  using (exists (select 1 from public.messages m where m.id = message_id and public.is_conversation_member(m.conversation_id)));
create policy receipts_self_upsert on public.message_receipts for insert
  with check (auth.uid() = user_id);
create policy receipts_self_update on public.message_receipts for update
  using (auth.uid() = user_id);

create policy reactions_member_select on public.message_reactions for select
  using (exists (select 1 from public.messages m where m.id = message_id and public.is_conversation_member(m.conversation_id)));
create policy reactions_self_all on public.message_reactions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy attachments_member_select on public.message_attachments for select
  using (exists (select 1 from public.messages m where m.id = message_id and public.is_conversation_member(m.conversation_id)));
