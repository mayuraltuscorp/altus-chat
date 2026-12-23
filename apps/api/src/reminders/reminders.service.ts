import { ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";
import { cancelReminderJob, scheduleReminderJob } from "./reminders.queue";

interface ReminderInput {
  title: string;
  notes?: string;
  dueAt: string;
  timezone?: string;
  priority?: string;
  relatedMessageId?: string;
}

@Injectable()
export class RemindersService {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async list(userId: string, status?: string) {
    let query = this.supabase.from("reminders").select("*").eq("owner_id", userId).order("due_at", { ascending: true });
    if (status) query = query.eq("status", status);
    const { data, error } = await query;
    if (error) throw error;
    return data;
  }

  async create(userId: string, input: ReminderInput) {
    const { data, error } = await this.supabase
      .from("reminders")
      .insert({
        owner_id: userId,
        title: input.title,
        notes: input.notes ?? null,
        due_at: input.dueAt,
        timezone: input.timezone ?? "UTC",
        priority: input.priority ?? "normal",
        related_message_id: input.relatedMessageId ?? null,
      })
      .select("*")
      .single();
    if (error) throw error;
    await scheduleReminderJob(data.id, data.due_at);
    return data;
  }

  async update(userId: string, reminderId: string, input: ReminderInput) {
    await this.assertOwner(userId, reminderId);
    const { data, error } = await this.supabase
      .from("reminders")
      .update({
        title: input.title,
        notes: input.notes ?? null,
        due_at: input.dueAt,
        timezone: input.timezone ?? "UTC",
        priority: input.priority ?? "normal",
      })
      .eq("id", reminderId)
      .select("*")
      .single();
    if (error) throw error;
    await scheduleReminderJob(data.id, data.due_at);
    return data;
  }

  async complete(userId: string, reminderId: string) {
    await this.assertOwner(userId, reminderId);
    const { error } = await this.supabase
      .from("reminders")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("id", reminderId);
    if (error) throw error;
    await cancelReminderJob(reminderId);
    return { ok: true };
  }

  async snooze(userId: string, reminderId: string, until: string) {
    await this.assertOwner(userId, reminderId);
    const { error } = await this.supabase
      .from("reminders")
      .update({ status: "snoozed", snoozed_until: until })
      .eq("id", reminderId);
    if (error) throw error;
    await scheduleReminderJob(reminderId, until);
    return { ok: true };
  }

  async remove(userId: string, reminderId: string) {
    await this.assertOwner(userId, reminderId);
    const { error } = await this.supabase.from("reminders").delete().eq("id", reminderId);
    if (error) throw error;
    await cancelReminderJob(reminderId);
    return { ok: true };
  }

  private async assertOwner(userId: string, reminderId: string) {
    const { data, error } = await this.supabase
      .from("reminders")
      .select("owner_id")
      .eq("id", reminderId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException("Reminder not found");
    if (data.owner_id !== userId) throw new ForbiddenException("Not the owner of this reminder");
  }
}
