import { Inject, Injectable, BadRequestException, NotFoundException } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";

@Injectable()
export class ContactsService {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async list(userId: string) {
    const { data, error } = await this.supabase
      .from("contacts")
      .select("contact_id, nickname, created_at, contact:contact_id(username, profiles(display_name, avatar_url, presence, last_seen_at))")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  }

  async directory(userId: string) {
    const [{ data: users, error: usersError }, { data: contacts, error: contactsError }] = await Promise.all([
      this.supabase
        .from("users")
        .select("id, username, profiles(display_name, avatar_url, presence, last_seen_at)")
        .is("deleted_at", null)
        .neq("id", userId)
        .order("username"),
      this.supabase.from("contacts").select("contact_id").eq("owner_id", userId),
    ]);
    if (usersError) throw usersError;
    if (contactsError) throw contactsError;

    const contactIds = new Set((contacts ?? []).map((c) => c.contact_id));
    return (users ?? []).map((u) => ({ ...u, isContact: contactIds.has(u.id) }));
  }

  async addByUsername(userId: string, username: string, nickname?: string) {
    const { data: target, error: lookupError } = await this.supabase
      .from("users")
      .select("id")
      .eq("username", username)
      .is("deleted_at", null)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (!target) throw new NotFoundException(`No user with username "${username}"`);
    if (target.id === userId) throw new BadRequestException("You can't add yourself as a contact");

    const { data, error } = await this.supabase
      .from("contacts")
      .upsert({ owner_id: userId, contact_id: target.id, nickname }, { onConflict: "owner_id,contact_id" })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async remove(userId: string, contactId: string) {
    const { error } = await this.supabase
      .from("contacts")
      .delete()
      .eq("owner_id", userId)
      .eq("contact_id", contactId);
    if (error) throw error;
  }

  async block(userId: string, blockedId: string) {
    const { error } = await this.supabase
      .from("blocked_users")
      .upsert({ owner_id: userId, blocked_id: blockedId }, { onConflict: "owner_id,blocked_id" });
    if (error) throw error;
  }

  async unblock(userId: string, blockedId: string) {
    const { error } = await this.supabase
      .from("blocked_users")
      .delete()
      .eq("owner_id", userId)
      .eq("blocked_id", blockedId);
    if (error) throw error;
  }
}
