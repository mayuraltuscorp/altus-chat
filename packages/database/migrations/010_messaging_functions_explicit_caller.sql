-- ============================================================================
-- 010_messaging_functions_explicit_caller.sql
-- Replaces 009's functions, which relied on auth.uid(). That only resolves
-- when PostgREST forwards an end-user JWT; apps/api calls these functions
-- over the service-role connection (auth.uid() is null there), so the
-- caller must be passed explicitly. apps/api derives it from its own
-- SupabaseJwtGuard before calling, so trust is not weakened — it just moves
-- from "the DB session's JWT" to "the already-verified request.user.id".
-- ============================================================================

drop function if exists public.get_or_create_direct_conversation(uuid);
drop function if exists public.create_group_conversation(text, uuid[]);
drop function if exists public.mark_conversation_read(uuid, uuid);

create or replace function public.get_or_create_direct_conversation(p_caller uuid, p_other_user uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conversation_id uuid;
begin
  if p_caller = p_other_user then
    raise exception 'Cannot create a direct conversation with yourself';
  end if;

  select c.id into v_conversation_id
  from public.conversations c
  join public.conversation_members m1 on m1.conversation_id = c.id and m1.user_id = p_caller
  join public.conversation_members m2 on m2.conversation_id = c.id and m2.user_id = p_other_user
  where c.type = 'direct'
  limit 1;

  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  insert into public.conversations (type, created_by)
  values ('direct', p_caller)
  returning id into v_conversation_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values
    (v_conversation_id, p_caller, 'owner'),
    (v_conversation_id, p_other_user, 'member');

  return v_conversation_id;
end;
$$;

create or replace function public.create_group_conversation(p_caller uuid, p_title text, p_member_ids uuid[])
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
    raise exception 'Group title is required';
  end if;

  insert into public.conversations (type, title, created_by)
  values ('group', p_title, p_caller)
  returning id into v_conversation_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values (v_conversation_id, p_caller, 'owner');

  foreach v_member in array p_member_ids loop
    if v_member <> p_caller then
      if exists (
        select 1 from public.blocked_users
        where (owner_id = p_caller and blocked_id = v_member)
           or (owner_id = v_member and blocked_id = p_caller)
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

create or replace function public.mark_conversation_read(p_caller uuid, p_conversation_id uuid, p_up_to_message_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_up_to_created_at timestamptz;
begin
  if not exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id and user_id = p_caller
  ) then
    raise exception 'Not a member of this conversation';
  end if;

  select created_at into v_up_to_created_at from public.messages where id = p_up_to_message_id;
  if v_up_to_created_at is null then
    return;
  end if;

  insert into public.message_receipts (message_id, user_id, state, updated_at)
  select m.id, p_caller, 'read', now()
  from public.messages m
  where m.conversation_id = p_conversation_id
    and m.created_at <= v_up_to_created_at
    and m.sender_id <> p_caller
  on conflict (message_id, user_id) do update set state = 'read', updated_at = now()
  where public.message_receipts.state <> 'read';

  update public.conversation_members
  set last_read_message_id = p_up_to_message_id
  where conversation_id = p_conversation_id and user_id = p_caller;
end;
$$;

grant execute on function public.get_or_create_direct_conversation(uuid, uuid) to service_role;
grant execute on function public.create_group_conversation(uuid, text, uuid[]) to service_role;
grant execute on function public.mark_conversation_read(uuid, uuid, uuid) to service_role;
