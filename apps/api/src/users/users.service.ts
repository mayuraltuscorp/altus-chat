import { Inject, Injectable } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";

@Injectable()
export class UsersService {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async getProfile(userId: string) {
    const { data, error } = await this.supabase
      .from("profiles")
      .select("*, users:user_id(username, email)")
      .eq("user_id", userId)
      .single();
    if (error) throw error;
    return data;
  }

  /**
   * Full account deletion: revoke sessions, remove the auth user (cascades
   * to public.users via FK), and audit the action. Storage object cleanup
   * for the user's files runs as a background job (see apps/worker) since
   * it can involve many objects and must not block the response.
   */
  async deleteAccount(userId: string) {
    await this.supabase.from("sessions").update({ revoked_at: new Date().toISOString() }).eq("user_id", userId);
    await this.supabase.from("audit_logs").insert({
      actor_id: userId,
      action: "account.delete_requested",
      resource_type: "user",
      resource_id: userId,
    });
    const { error } = await this.supabase.auth.admin.deleteUser(userId);
    if (error) throw error;
  }
}
