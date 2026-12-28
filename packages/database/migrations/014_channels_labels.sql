-- ============================================================================
-- 014_channels_labels.sql
-- Broadcast channels (one-way, admin/owner-only posting) and per-user chat
-- labels, both modeled on top of the existing conversations/members tables
-- rather than new parallel structures.
-- ============================================================================

alter table public.conversations drop constraint if exists conversations_type_check;
alter table public.conversations add constraint conversations_type_check
  check (type in ('direct', 'group', 'channel'));

-- Only a channel's owner/admin may post; everyone else is a read-only
-- follower. Direct/group conversations keep the original any-member rule.
drop policy if exists messages_member_insert on public.messages;
create policy messages_member_insert on public.messages for insert
  with check (
    auth.uid() = sender_id
    and public.is_conversation_member(conversation_id)
    and (
      (select type from public.conversations where id = conversation_id) <> 'channel'
      or exists (
        select 1 from public.conversation_members
        where conversation_id = messages.conversation_id
          and user_id = auth.uid()
          and role in ('owner', 'admin')
      )
    )
  );

create or replace function public.create_channel_conversation(p_caller uuid, p_title text, p_member_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conversation_id uuid;
  v_member uuid;
begin
  if p_title is null or length(trim(p_title)) = 0 then
    raise exception 'Channel name is required';
  end if;

  insert into public.conversations (type, title, created_by)
  values ('channel', p_title, p_caller)
  returning id into v_conversation_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values (v_conversation_id, p_caller, 'owner');

  foreach v_member in array p_member_ids loop
    if v_member <> p_caller then
      insert into public.conversation_members (conversation_id, user_id, role)
      values (v_conversation_id, v_member, 'member')
      on conflict do nothing;
    end if;
  end loop;

  return v_conversation_id;
end;
$$;
grant execute on function public.create_channel_conversation(uuid, text, uuid[]) to service_role;

-- ---------------------------------------------------------------------------
-- Labels: a per-user, named/colored tag (e.g. "Work", "Family") that can be
-- attached to any of that user's own conversations. Personal to the owner,
-- so it lives on conversation_members (already one row per user per
-- conversation) rather than a conversation-wide join table.
-- ---------------------------------------------------------------------------
create table if not exists public.labels (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  color text not null default '#6b7280',
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);
create index if not exists idx_labels_owner on public.labels (owner_id);

alter table public.conversation_members add column if not exists label_ids uuid[] not null default '{}';

alter table public.labels enable row level security;
create policy labels_owner_all on public.labels for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
