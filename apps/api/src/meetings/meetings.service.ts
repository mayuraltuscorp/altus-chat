import { ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AccessToken } from "livekit-server-sdk";
import { randomBytes } from "node:crypto";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";

function livekitConfigured() {
  return Boolean(process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET);
}

async function mintLiveKitToken(roomName: string, identity: string, name: string) {
  if (!livekitConfigured()) return null;
  const at = new AccessToken(process.env.LIVEKIT_API_KEY!, process.env.LIVEKIT_API_SECRET!, { identity, name });
  at.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true });
  return at.toJwt();
}

function generateMeetingCode() {
  return randomBytes(4).toString("hex").match(/.{1,3}/g)!.join("-");
}

interface CreateMeetingInput {
  title: string;
  scheduledStart?: string;
  scheduledEnd?: string;
  waitingRoomEnabled?: boolean;
}

@Injectable()
export class MeetingsService {
  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async create(hostId: string, input: CreateMeetingInput) {
    const { data, error } = await this.supabase
      .from("meetings")
      .insert({
        host_id: hostId,
        title: input.title,
        meeting_code: generateMeetingCode(),
        scheduled_start: input.scheduledStart ?? null,
        scheduled_end: input.scheduledEnd ?? null,
        waiting_room_enabled: input.waitingRoomEnabled ?? true,
      })
      .select("*")
      .single();
    if (error) throw error;

    await this.supabase.from("meeting_participants").insert({ meeting_id: data.id, user_id: hostId, role: "host" });
    return data;
  }

  async listForUser(userId: string) {
    const { data, error } = await this.supabase
      .from("meetings")
      .select("*, meeting_participants!inner(user_id)")
      .eq("meeting_participants.user_id", userId)
      .order("scheduled_start", { ascending: true, nullsFirst: false });
    if (error) throw error;
    return data;
  }

  async getByCode(code: string) {
    const { data, error } = await this.supabase.from("meetings").select("*").eq("meeting_code", code).maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException("Meeting not found");
    return data;
  }

  async join(userId: string, meetingCode: string, displayName: string) {
    const meeting = await this.getByCode(meetingCode);
    if (meeting.status === "ended" || meeting.status === "cancelled") {
      throw new ForbiddenException("This meeting has ended");
    }

    await this.supabase
      .from("meeting_participants")
      .upsert(
        { meeting_id: meeting.id, user_id: userId, role: "participant", joined_at: new Date().toISOString() },
        { onConflict: "meeting_id,user_id", ignoreDuplicates: false }
      );

    if (meeting.status === "scheduled") {
      await this.supabase.from("meetings").update({ status: "ongoing", actual_start: new Date().toISOString() }).eq("id", meeting.id);
    }

    const token = await mintLiveKitToken(`meeting-${meeting.id}`, userId, displayName);
    return { meeting, livekitUrl: process.env.LIVEKIT_URL || null, livekitToken: token };
  }

  async end(hostId: string, meetingId: string) {
    const { data, error } = await this.supabase.from("meetings").select("host_id").eq("id", meetingId).maybeSingle();
    if (error) throw error;
    if (!data) throw new NotFoundException("Meeting not found");
    if (data.host_id !== hostId) throw new ForbiddenException("Only the host can end this meeting");

    await this.supabase.from("meetings").update({ status: "ended", actual_end: new Date().toISOString() }).eq("id", meetingId);
    return { ok: true };
  }
}
