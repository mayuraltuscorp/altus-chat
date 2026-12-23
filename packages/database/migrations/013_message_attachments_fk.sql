-- ============================================================================
-- 013_message_attachments_fk.sql
-- Phase 3: message_attachments.file_id was never given a foreign key, so
-- PostgREST couldn't embed `files` through it (and nothing enforced the file
-- actually existed). Add it now that the files table is in real use.
-- ============================================================================
alter table public.message_attachments
  add constraint message_attachments_file_id_fkey
  foreign key (file_id) references public.files(id) on delete cascade;
