import { ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { PushNotificationsService } from "../devices/push-notifications.service";

const MESSAGE_PAGE_SIZE = 30;

@Injectable()
export class ConversationsService {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
    private readonly realtime: RealtimeGateway,
    private readonly push: PushNotificationsService
  ) {}

  async listForUser(userId: string) {
    const { data, error } = await this.supabase
      .from("conversation_members")
      .select(
        `conversation:conversation_id(
          id, type, title, avatar_url, last_message_at,
          members:conversation_members(user_id, users:user_id(username, profiles(display_name, avatar_url, presence)))
        ), role, muted_until, archived_at, last_read_message_id, label_ids`
      )
      .eq("user_id", userId)
      .order("last_message_at", { ascending: false, nullsFirst: false, referencedTable: "conversation" });
    if (error) throw error;
    return data;
  }

  async createDirect(callerId: string, otherUserId: string) {
    const { data, error } = await this.supabase.rpc("get_or_create_direct_conversation", {
      p_caller: callerId,
      p_other_user: otherUserId,
    });
    if (error) throw error;
    await this.realtime.joinConversation(callerId, data);
    await this.realtime.joinConversation(otherUserId, data);
    return { conversationId: data };
  }

  async createGroup(callerId: string, title: string, memberIds: string[]) {
    const { data, error } = await this.supabase.rpc("create_group_conversation", {
      p_caller: callerId,
      p_title: title,
      p_member_ids: memberIds,
    });
    if (error) throw error;
    for (const memberId of [callerId, ...memberIds]) {
      await this.realtime.joinConversation(memberId, data);
    }
    return { conversationId: data };
  }

  async createChannel(callerId: string, title: string, memberIds: string[]) {
    const { data, error } = await this.supabase.rpc("create_channel_conversation", {
      p_caller: callerId,
      p_title: title,
      p_member_ids: memberIds,
    });
    if (error) throw error;
    for (const memberId of [callerId, ...memberIds]) {
      await this.realtime.joinConversation(memberId, data);
    }
    return { conversationId: data };
  }

  private async assertMember(conversationId: string, userId: string) {
    const { data, error } = await this.supabase
      .from("conversation_members")
      .select("user_id, role")
      .eq("conversation_id", conversationId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ForbiddenException("Not a member of this conversation");
    return data;
  }

  private async assertCanPost(conversationId: string, userId: string) {
    const membership = await this.assertMember(conversationId, userId);
    const { data: conversation, error } = await this.supabase
      .from("conversations")
      .select("type")
      .eq("id", conversationId)
      .single();
    if (error) throw error;
    if (conversation.type === "channel" && !["owner", "admin"].includes(membership.role)) {
      throw new ForbiddenException("Only channel admins can post here");
    }
  }

  async listMessages(conversationId: string, userId: string, cursor?: string) {
    await this.assertMember(conversationId, userId);

    let query = this.supabase
      .from("messages")
      .select(
        "id, conversation_id, sender_id, type, body, reply_to_id, edited_at, deleted_for_everyone_at, created_at, sender:sender_id(username, profiles(display_name, avatar_url)), attachments:message_attachments(file_id, files(id, mime_type, size_bytes, original_name))"
      )
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(MESSAGE_PAGE_SIZE);

    if (cursor) {
      query = query.lt("created_at", cursor);
    }

    const { data, error } = await query;
    if (error) throw error;

    const messages = (data ?? []).reverse();
    return {
      messages,
      nextCursor: data && data.length === MESSAGE_PAGE_SIZE ? (data[data.length - 1]?.created_at ?? null) : null,
    };
  }

  async sendMessage(
    conversationId: string,
    senderId: string,
    input: { body: string; type?: string; replyToId?: string; idempotencyKey: string; attachmentFileIds?: string[] }
  ) {
    await this.assertCanPost(conversationId, senderId);

    const { data, error } = await this.supabase
      .from("messages")
      .upsert(
        {
          conversation_id: conversationId,
          sender_id: senderId,
          type: input.type ?? "text",
          body: input.body,
          reply_to_id: input.replyToId ?? null,
          idempotency_key: input.idempotencyKey,
        },
        { onConflict: "conversation_id,idempotency_key", ignoreDuplicates: false }
      )
      .select("id, conversation_id, sender_id, type, body, reply_to_id, idempotency_key, created_at")
      .single();
    if (error) throw error;

    let attachments: { file_id: string }[] = [];
    if (input.attachmentFileIds?.length) {
      const { data: existing, error: existingError } = await this.supabase
        .from("message_attachments")
        .select("file_id")
        .eq("message_id", data.id);
      if (existingError) throw existingError;

      if (!existing?.length) {
        const { data: inserted, error: attachError } = await this.supabase
          .from("message_attachments")
          .insert(input.attachmentFileIds.map((fileId) => ({ message_id: data.id, file_id: fileId })))
          .select("file_id");
        if (attachError) throw attachError;
        attachments = inserted ?? [];
      } else {
        attachments = existing;
      }
    }

    await this.supabase.from("conversations").update({ last_message_at: data.created_at }).eq("id", conversationId);

    const payload = { ...data, attachments };
    this.realtime.broadcastNewMessage(conversationId, payload);
    this.pushNewMessage(conversationId, senderId, input.body).catch(() => {});
    return payload;
  }

  private async pushNewMessage(conversationId: string, senderId: string, body: string) {
    const [{ data: members }, { data: sender }] = await Promise.all([
      this.supabase.from("conversation_members").select("user_id").eq("conversation_id", conversationId),
      this.supabase.from("users").select("username, profiles(display_name)").eq("id", senderId).single(),
    ]);
    const recipientIds = (members ?? []).map((m) => m.user_id).filter((id) => id !== senderId);
    if (recipientIds.length === 0) return;

    const senderName = (sender?.profiles as { display_name?: string } | null)?.display_name ?? sender?.username ?? "Someone";
    await this.push.notifyUsers(recipientIds, {
      title: senderName,
      body: body.length > 120 ? `${body.slice(0, 117)}...` : body,
      data: { conversationId },
    });
  }

  async markRead(conversationId: string, userId: string, upToMessageId: string) {
    await this.assertMember(conversationId, userId);
    const { error } = await this.supabase.rpc("mark_conversation_read", {
      p_caller: userId,
      p_conversation_id: conversationId,
      p_up_to_message_id: upToMessageId,
    });
    if (error) throw error;
    this.realtime.broadcastRead(conversationId, userId, upToMessageId);
  }

  async getConversationOrThrow(conversationId: string, userId: string) {
    await this.assertMember(conversationId, userId);
    const { data, error } = await this.supabase
      .from("conversations")
      .select("id, type, title, avatar_url, members:conversation_members(user_id, role, users:user_id(username, profiles(display_name, avatar_url, presence)))")
      .eq("id", conversationId)
      .single();
    if (error) throw error;
    if (!data) throw new NotFoundException("Conversation not found");
    return data;
  }
}
