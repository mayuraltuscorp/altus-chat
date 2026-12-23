-- ============================================================================
-- 009_messaging_functions.sql
-- Atomic operations for Phase 2 messaging that would otherwise need
-- multiple round trips (and a race window) from the API server.
-- ============================================================================

-- Returns the existing direct conversation between the caller and
-- p_other_user if one exists, otherwise creates it. security definer so it
-- can read/write conversation_members for both users while still being
-- callable only by an authenticated user (auth.uid() is the caller's own
-- id — nobody can create a conversation "as" someone else).
create or replace function public.get_or_create_direct_conversation(p_other_user uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conversation_id uuid;
  v_caller uuid := auth.uid();
begin
  if v_caller is null then
    raise exception 'Not authenticated';
  end if;
  if v_caller = p_other_user then
    raise exception 'Cannot create a direct conversation with yourself';
  end if;

  select c.id into v_conversation_id
  from public.conversations c
  join public.conversation_members m1 on m1.conversation_id = c.id and m1.user_id = v_caller
  join public.conversation_members m2 on m2.conversation_id = c.id and m2.user_id = p_other_user
  where c.type = 'direct'
  limit 1;

  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  insert into public.conversations (type, created_by)
  values ('direct', v_caller)
  returning id into v_conversation_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values
    (v_conversation_id, v_caller, 'owner'),
    (v_conversation_id, p_other_user, 'member');

  return v_conversation_id;
end;
$$;

-- Creates a group conversation with the caller as owner plus the given
-- members. Validates the caller isn't trying to add a user that has
-- blocked them (or vice versa) to keep that enforcement in one place.
create or replace function public.create_group_conversation(p_title text, p_member_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conversation_id uuid;
  v_caller uuid := auth.uid();
  v_member uuid;
begin
  if v_caller is null then
    raise exception 'Not authenticated';
  end if;
  if p_title is null or length(trim(p_title)) = 0 then
    raise exception 'Group title is required';
  end if;

  insert into public.conversations (type, title, created_by)
  values ('group', p_title, v_caller)
  returning id into v_conversation_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values (v_conversation_id, v_caller, 'owner');

  foreach v_member in array p_member_ids loop
    if v_member <> v_caller then
      if exists (
        select 1 from public.blocked_users
        where (owner_id = v_caller and blocked_id = v_member)
           or (owner_id = v_member and blocked_id = v_caller)
      ) then
        continue;
      end if;
      insert into public.conversation_members (conversation_id, user_id, role)
      values (v_conversation_id, v_member, 'member')
      on conflict do nothing;
    end if;
  end loop;

  return v_conversation_id;
end;
$$;

-- Marks every message up to and including p_message_id as read by the
-- caller in one statement, rather than the client looping per message.
create or replace function public.mark_conversation_read(p_conversation_id uuid, p_up_to_message_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_up_to_created_at timestamptz;
begin
  if not public.is_conversation_member(p_conversation_id) then
    raise exception 'Not a member of this conversation';
  end if;

  select created_at into v_up_to_created_at from public.messages where id = p_up_to_message_id;
  if v_up_to_created_at is null then
    return;
  end if;

  insert into public.message_receipts (message_id, user_id, state, updated_at)
  select m.id, v_caller, 'read', now()
  from public.messages m
  where m.conversation_id = p_conversation_id
    and m.created_at <= v_up_to_created_at
    and m.sender_id <> v_caller
  on conflict (message_id, user_id) do update set state = 'read', updated_at = now()
  where public.message_receipts.state <> 'read';

  update public.conversation_members
  set last_read_message_id = p_up_to_message_id
  where conversation_id = p_conversation_id and user_id = v_caller;
end;
$$;

grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;
grant execute on function public.create_group_conversation(text, uuid[]) to authenticated;
grant execute on function public.mark_conversation_read(uuid, uuid) to authenticated;
