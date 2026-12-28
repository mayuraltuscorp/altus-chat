import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";

@Injectable()
export class LabelsService {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async list(ownerId: string) {
    const { data, error } = await this.supabase
      .from("labels")
      .select("id, name, color, created_at")
      .eq("owner_id", ownerId)
      .order("created_at");
    if (error) throw error;
    return data;
  }

  async create(ownerId: string, name: string, color?: string) {
    const { data, error } = await this.supabase
      .from("labels")
      .insert({ owner_id: ownerId, name, color: color ?? "#6b7280" })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async remove(ownerId: string, labelId: string) {
    const { error } = await this.supabase.from("labels").delete().eq("id", labelId).eq("owner_id", ownerId);
    if (error) throw error;

    const { data: rows, error: membersError } = await this.supabase
      .from("conversation_members")
      .select("conversation_id, label_ids")
      .eq("user_id", ownerId)
      .contains("label_ids", [labelId]);
    if (membersError) throw membersError;

    for (const row of rows ?? []) {
      const nextLabelIds = (row.label_ids as string[]).filter((id) => id !== labelId);
      await this.supabase
        .from("conversation_members")
        .update({ label_ids: nextLabelIds })
        .eq("conversation_id", row.conversation_id)
        .eq("user_id", ownerId);
    }
  }

  private async assertOwnsLabel(ownerId: string, labelId: string) {
    const { data, error } = await this.supabase.from("labels").select("id").eq("id", labelId).eq("owner_id", ownerId).maybeSingle();
    if (error) throw error;
    if (!data) throw new ForbiddenException("Label not found");
  }

  async assignToConversation(ownerId: string, conversationId: string, labelId: string) {
    await this.assertOwnsLabel(ownerId, labelId);

    const { data: member, error } = await this.supabase
      .from("conversation_members")
      .select("label_ids")
      .eq("conversation_id", conversationId)
      .eq("user_id", ownerId)
      .maybeSingle();
    if (error) throw error;
    if (!member) throw new ForbiddenException("Not a member of this conversation");

    const labelIds = new Set<string>(member.label_ids ?? []);
    labelIds.add(labelId);
    const { error: updateError } = await this.supabase
      .from("conversation_members")
      .update({ label_ids: Array.from(labelIds) })
      .eq("conversation_id", conversationId)
      .eq("user_id", ownerId);
    if (updateError) throw updateError;
  }

  async unassignFromConversation(ownerId: string, conversationId: string, labelId: string) {
    const { data: member, error } = await this.supabase
      .from("conversation_members")
      .select("label_ids")
      .eq("conversation_id", conversationId)
      .eq("user_id", ownerId)
      .maybeSingle();
    if (error) throw error;
    if (!member) throw new ForbiddenException("Not a member of this conversation");

    const nextLabelIds = ((member.label_ids as string[]) ?? []).filter((id) => id !== labelId);
    const { error: updateError } = await this.supabase
      .from("conversation_members")
      .update({ label_ids: nextLabelIds })
      .eq("conversation_id", conversationId)
      .eq("user_id", ownerId);
    if (updateError) throw updateError;
  }
}
