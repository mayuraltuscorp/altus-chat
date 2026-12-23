import { ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";

const ATTACHMENTS_BUCKET = "attachments";
const AVATARS_BUCKET = "avatars";
const SIGNED_URL_TTL_SECONDS = 300;

@Injectable()
export class FilesService {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  private async assertConversationMember(conversationId: string, userId: string) {
    const { data, error } = await this.supabase
      .from("conversation_members")
      .select("user_id")
      .eq("conversation_id", conversationId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ForbiddenException("Not a member of this conversation");
  }

  async createAttachmentUpload(
    userId: string,
    input: { conversationId: string; fileName: string; mimeType: string; sizeBytes: number }
  ) {
    await this.assertConversationMember(input.conversationId, userId);

    const fileId = randomUUID();
    const safeName = input.fileName.replace(/[^\w.\-]+/g, "_");
    const path = `${input.conversationId}/${fileId}-${safeName}`;

    const { data: signed, error: signError } = await this.supabase.storage
      .from(ATTACHMENTS_BUCKET)
      .createSignedUploadUrl(path);
    if (signError) throw signError;

    const { data: fileRow, error: insertError } = await this.supabase
      .from("files")
      .insert({
        id: fileId,
        owner_id: userId,
        conversation_id: input.conversationId,
        storage_path: path,
        mime_type: input.mimeType,
        size_bytes: input.sizeBytes,
        original_name: input.fileName,
        scan_status: "pending",
      })
      .select("id, storage_path, mime_type, size_bytes, original_name")
      .single();
    if (insertError) throw insertError;

    return {
      fileId: fileRow.id,
      path: fileRow.storage_path,
      uploadUrl: signed.signedUrl,
      token: signed.token,
    };
  }

  async createAvatarUpload(userId: string, input: { fileName: string; mimeType: string; sizeBytes: number }) {
    const safeName = input.fileName.replace(/[^\w.\-]+/g, "_");
    const path = `${userId}/${Date.now()}-${safeName}`;

    const { data: signed, error } = await this.supabase.storage.from(AVATARS_BUCKET).createSignedUploadUrl(path);
    if (error) throw error;

    const { data: publicUrl } = this.supabase.storage.from(AVATARS_BUCKET).getPublicUrl(path);

    return { path, uploadUrl: signed.signedUrl, token: signed.token, publicUrl: publicUrl.publicUrl };
  }

  async confirmUpload(userId: string, fileId: string) {
    const { data: fileRow, error } = await this.supabase
      .from("files")
      .select("id, owner_id, conversation_id, storage_path")
      .eq("id", fileId)
      .maybeSingle();
    if (error) throw error;
    if (!fileRow) throw new NotFoundException("File not found");
    if (fileRow.owner_id !== userId) throw new ForbiddenException("Not the owner of this upload");

    const { error: updateError } = await this.supabase
      .from("files")
      .update({ scan_status: "clean" })
      .eq("id", fileId);
    if (updateError) throw updateError;

    return { ok: true };
  }

  async getSignedDownloadUrl(userId: string, fileId: string) {
    const { data: fileRow, error } = await this.supabase
      .from("files")
      .select("id, conversation_id, storage_path, owner_id")
      .eq("id", fileId)
      .maybeSingle();
    if (error) throw error;
    if (!fileRow) throw new NotFoundException("File not found");

    if (fileRow.conversation_id) {
      await this.assertConversationMember(fileRow.conversation_id, userId);
    } else if (fileRow.owner_id !== userId) {
      throw new ForbiddenException("Not authorized to access this file");
    }

    const { data: signed, error: signError } = await this.supabase.storage
      .from(ATTACHMENTS_BUCKET)
      .createSignedUrl(fileRow.storage_path, SIGNED_URL_TTL_SECONDS);
    if (signError) throw signError;

    return { url: signed.signedUrl };
  }
}
