import { Inject, Injectable } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";

@Injectable()
export class NotificationsService {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async list(userId: string, unreadOnly: boolean) {
    let query = this.supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (unreadOnly) query = query.is("read_at", null);
    const { data, error } = await query;
    if (error) throw error;
    return data;
  }

  async markRead(userId: string, notificationId: string) {
    const { error } = await this.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("user_id", userId);
    if (error) throw error;
    return { ok: true };
  }

  async markAllRead(userId: string) {
    const { error } = await this.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("read_at", null);
    if (error) throw error;
    return { ok: true };
  }

  /** Writes an in-app notification row; the push-token tables already exist
   * so FCM/APNs dispatch can be added here once credentials are supplied —
   * for now this only powers the in-app notification center. */
  async create(userId: string, input: { type: string; title: string; body?: string; data?: Record<string, unknown>; dedupeKey?: string }) {
    const row = {
      user_id: userId,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      data: input.data ?? {},
      dedupe_key: input.dedupeKey ?? null,
    };
    const { error } = input.dedupeKey
      ? await this.supabase.from("notifications").upsert(row, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true })
      : await this.supabase.from("notifications").insert(row);
    if (error) throw error;
  }
}
