import { Inject, Injectable } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";

@Injectable()
export class DevicesService {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async registerPushToken(userId: string, platform: string, pushToken: string, label?: string) {
    const { data: existing, error: lookupError } = await this.supabase
      .from("devices")
      .select("id")
      .eq("user_id", userId)
      .eq("push_token", pushToken)
      .maybeSingle();
    if (lookupError) throw lookupError;

    if (existing) {
      const { error } = await this.supabase
        .from("devices")
        .update({ last_active_at: new Date().toISOString(), platform, label })
        .eq("id", existing.id);
      if (error) throw error;
      return { id: existing.id };
    }

    const { data, error } = await this.supabase
      .from("devices")
      .insert({ user_id: userId, platform, push_token: pushToken, label })
      .select("id")
      .single();
    if (error) throw error;
    return data;
  }

  async pushTokensForUsers(userIds: string[]) {
    if (userIds.length === 0) return [];
    const { data, error } = await this.supabase
      .from("devices")
      .select("user_id, push_token")
      .in("user_id", userIds)
      .not("push_token", "is", null);
    if (error) throw error;
    return data ?? [];
  }
}
