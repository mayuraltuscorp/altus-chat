import { ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";

interface EventInput {
  title: string;
  description?: string;
  location?: string;
  startsAt: string;
  endsAt: string;
  timezone?: string;
  allDay?: boolean;
  recurrenceRule?: string;
  color?: string;
  attendeeUserIds?: string[];
}

@Injectable()
export class CalendarService {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async listInRange(userId: string, from: string, to: string) {
    const { data, error } = await this.supabase
      .from("calendar_events")
      .select("*, attendees:event_attendees(user_id, email, rsvp_status)")
      .eq("owner_id", userId)
      .lte("starts_at", to)
      .gte("ends_at", from)
      .order("starts_at", { ascending: true });
    if (error) throw error;
    return data;
  }

  async getOne(userId: string, eventId: string) {
    const { data, error } = await this.supabase
      .from("calendar_events")
      .select("*, attendees:event_attendees(user_id, email, rsvp_status)")
      .eq("id", eventId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException("Event not found");
    if (data.owner_id !== userId) {
      const isAttendee = (data.attendees as { user_id: string | null }[]).some((a) => a.user_id === userId);
      if (!isAttendee) throw new ForbiddenException("Not authorized to view this event");
    }
    return data;
  }

  async create(userId: string, input: EventInput) {
    const { data, error } = await this.supabase
      .from("calendar_events")
      .insert({
        owner_id: userId,
        title: input.title,
        description: input.description ?? null,
        location: input.location ?? null,
        starts_at: input.startsAt,
        ends_at: input.endsAt,
        timezone: input.timezone ?? "UTC",
        all_day: input.allDay ?? false,
        recurrence_rule: input.recurrenceRule ?? null,
        color: input.color ?? "#4F46E5",
      })
      .select("*")
      .single();
    if (error) throw error;

    if (input.attendeeUserIds?.length) {
      await this.setAttendees(data.id, input.attendeeUserIds);
    }
    return this.getOne(userId, data.id);
  }

  async update(userId: string, eventId: string, input: EventInput) {
    await this.assertOwner(userId, eventId);
    const { error } = await this.supabase
      .from("calendar_events")
      .update({
        title: input.title,
        description: input.description ?? null,
        location: input.location ?? null,
        starts_at: input.startsAt,
        ends_at: input.endsAt,
        timezone: input.timezone ?? "UTC",
        all_day: input.allDay ?? false,
        recurrence_rule: input.recurrenceRule ?? null,
        color: input.color ?? "#4F46E5",
      })
      .eq("id", eventId);
    if (error) throw error;

    if (input.attendeeUserIds) {
      await this.setAttendees(eventId, input.attendeeUserIds);
    }
    return this.getOne(userId, eventId);
  }

  async remove(userId: string, eventId: string) {
    await this.assertOwner(userId, eventId);
    const { error } = await this.supabase.from("calendar_events").delete().eq("id", eventId);
    if (error) throw error;
    return { ok: true };
  }

  async respondToInvite(userId: string, eventId: string, status: "accepted" | "declined" | "tentative") {
    const { error } = await this.supabase
      .from("event_attendees")
      .update({ rsvp_status: status })
      .eq("event_id", eventId)
      .eq("user_id", userId);
    if (error) throw error;
    return { ok: true };
  }

  private async assertOwner(userId: string, eventId: string) {
    const { data, error } = await this.supabase
      .from("calendar_events")
      .select("owner_id")
      .eq("id", eventId)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException("Event not found");
    if (data.owner_id !== userId) throw new ForbiddenException("Not the owner of this event");
  }

  private async setAttendees(eventId: string, userIds: string[]) {
    await this.supabase.from("event_attendees").delete().eq("event_id", eventId);
    if (!userIds.length) return;
    const { error } = await this.supabase
      .from("event_attendees")
      .insert(userIds.map((userId) => ({ event_id: eventId, user_id: userId })));
    if (error) throw error;
  }
}
