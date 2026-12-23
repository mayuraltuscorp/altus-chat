import { Inject, Injectable } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";

@Injectable()
export class AdminService {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async stats() {
    const [users, conversations, messages, openReports] = await Promise.all([
      this.supabase.from("users").select("*", { count: "exact", head: true }),
      this.supabase.from("conversations").select("*", { count: "exact", head: true }),
      this.supabase.from("messages").select("*", { count: "exact", head: true }),
      this.supabase.from("reports").select("*", { count: "exact", head: true }).eq("status", "open"),
    ]);
    return {
      totalUsers: users.count ?? 0,
      totalConversations: conversations.count ?? 0,
      totalMessages: messages.count ?? 0,
      openReports: openReports.count ?? 0,
    };
  }

  async listUsers(page: number, pageSize: number) {
    const from = page * pageSize;
    const { data, error, count } = await this.supabase
      .from("users")
      .select("id, username, created_at, profiles(display_name, presence)", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    return { users: data, total: count ?? 0 };
  }

  async listReports(status?: string) {
    let query = this.supabase
      .from("reports")
      .select("*, reporter:reporter_id(username), target:target_user_id(username)")
      .order("created_at", { ascending: false });
    if (status) query = query.eq("status", status);
    const { data, error } = await query;
    if (error) throw error;
    return data;
  }

  async resolveReport(reportId: string, status: "resolved" | "dismissed") {
    const { error } = await this.supabase
      .from("reports")
      .update({ status, resolved_at: new Date().toISOString() })
      .eq("id", reportId);
    if (error) throw error;
    return { ok: true };
  }

  async suspendUser(userId: string) {
    const { error } = await this.supabase.auth.admin.updateUserById(userId, { ban_duration: "8760h" });
    if (error) throw error;
    return { ok: true };
  }
}
