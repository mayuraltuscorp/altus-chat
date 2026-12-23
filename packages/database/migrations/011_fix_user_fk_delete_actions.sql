-- ============================================================================
-- 011_fix_user_fk_delete_actions.sql
-- Several "who did this" foreign keys to users(id) were created with no
-- ON DELETE action, which defaults to NO ACTION/RESTRICT. That silently
-- breaks account deletion (UsersService.deleteAccount) for any user who
-- ever sent a message, created a conversation, hosted a meeting, etc. —
-- the delete fails with a foreign key violation instead of succeeding.
--
-- Fix: SET NULL on delete for authorship references, so history (messages,
-- conversations, meetings, files, reminders) survives account deletion
-- with an anonymized author, rather than either blocking deletion or
-- cascading away content other users still have a legitimate interest in.
-- ============================================================================

alter table public.conversations alter column created_by drop not null;
alter table public.conversations drop constraint conversations_created_by_fkey;
alter table public.conversations add constraint conversations_created_by_fkey
  foreign key (created_by) references public.users(id) on delete set null;

alter table public.messages alter column sender_id drop not null;
alter table public.messages drop constraint messages_sender_id_fkey;
alter table public.messages add constraint messages_sender_id_fkey
  foreign key (sender_id) references public.users(id) on delete set null;

alter table public.calls alter column initiator_id drop not null;
alter table public.calls drop constraint calls_initiator_id_fkey;
alter table public.calls add constraint calls_initiator_id_fkey
  foreign key (initiator_id) references public.users(id) on delete set null;

alter table public.meetings alter column host_id drop not null;
alter table public.meetings drop constraint meetings_host_id_fkey;
alter table public.meetings add constraint meetings_host_id_fkey
  foreign key (host_id) references public.users(id) on delete set null;

alter table public.calendar_events alter column owner_id drop not null;
alter table public.calendar_events drop constraint calendar_events_owner_id_fkey;
alter table public.calendar_events add constraint calendar_events_owner_id_fkey
  foreign key (owner_id) references public.users(id) on delete set null;

alter table public.reminders alter column owner_id drop not null;
alter table public.reminders drop constraint reminders_owner_id_fkey;
alter table public.reminders add constraint reminders_owner_id_fkey
  foreign key (owner_id) references public.users(id) on delete set null;

alter table public.files alter column owner_id drop not null;
alter table public.files drop constraint files_owner_id_fkey;
alter table public.files add constraint files_owner_id_fkey
  foreign key (owner_id) references public.users(id) on delete set null;

alter table public.organizations alter column owner_id drop not null;
alter table public.organizations drop constraint organizations_owner_id_fkey;
alter table public.organizations add constraint organizations_owner_id_fkey
  foreign key (owner_id) references public.users(id) on delete set null;
