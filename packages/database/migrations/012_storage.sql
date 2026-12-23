-- ============================================================================
-- 012_storage.sql
-- Phase 3: Supabase Storage bucket + RLS for conversation attachments and
-- avatars. Files are private by default; access goes through signed URLs
-- scoped to conversation membership, never a public bucket.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit)
values ('attachments', 'attachments', false, 104857600) -- 100 MB default cap
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit)
values ('avatars', 'avatars', true, 5242880) -- 5 MB, publicly readable (profile pictures)
on conflict (id) do nothing;

-- Attachments are stored at `${conversation_id}/${file_id}-${original_name}`,
-- so membership can be checked directly from the path's first segment
-- without a join, which keeps this policy fast on every object read.
create policy "attachments_conversation_member_read"
  on storage.objects for select
  using (
    bucket_id = 'attachments'
    and public.is_conversation_member((storage.foldername(name))[1]::uuid)
  );

create policy "attachments_conversation_member_write"
  on storage.objects for insert
  with check (
    bucket_id = 'attachments'
    and public.is_conversation_member((storage.foldername(name))[1]::uuid)
  );

create policy "avatars_public_read"
  on storage.objects for select
  using (bucket_id = 'avatars');

-- Avatars are stored at `${user_id}/${filename}` — only the owner may write.
create policy "avatars_owner_write"
  on storage.objects for insert
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars_owner_update"
  on storage.objects for update
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
