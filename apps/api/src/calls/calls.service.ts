import { ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AccessToken } from "livekit-server-sdk";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";
import { RealtimeGateway } from "../realtime/realtime.gateway";
import { PushNotificationsService } from "../devices/push-notifications.service";

/** Real audio/video transport requires a LiveKit server + API key/secret,
 * which this environment was never given — see PROJECT_STATUS.md. Every
 * other part of calling (ringing, accept/decline/end, participant state)
 * works for real right now over the existing Socket.IO gateway; this only
 * gates the media-plane token. */
function livekitConfigured() {
  return Boolean(process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET);
}

async function mintLiveKitToken(roomName: string, userId: string, identityName: string) {
  if (!livekitConfigured()) return null;
  const at = new AccessToken(process.env.LIVEKIT_API_KEY!, process.env.LIVEKIT_API_SECRET!, {
    identity: userId,
    name: identityName,
  });
  at.addGrant({ roomJoin: true, room: roomName, canPublish: true, canSubscribe: true });
  return at.toJwt();
}

@Injectable()
export class CallsService {
  constructor(
    @Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient,
    private readonly realtime: RealtimeGateway,
    private readonly push: PushNotificationsService
  ) {}

  async initiate(callerId: string, conversationId: string, type: "voice" | "video") {
    const { data: members, error: membersError } = await this.supabase
      .from("conversation_members")
      .select("user_id")
      .eq("conversation_id", conversationId);
    if (membersError) throw membersError;
    if (!members?.some((m) => m.user_id === callerId)) throw new ForbiddenException("Not a member of this conversation");

    const { data: call, error } = await this.supabase
      .from("calls")
      .insert({ conversation_id: conversationId, initiator_id: callerId, type, status: "ringing" })
      .select("id, conversation_id, type, status, started_at")
      .single();
    if (error) throw error;

    const participantIds = members.map((m) => m.user_id);
    await this.supabase
      .from("call_participants")
      .insert(participantIds.map((userId) => ({ call_id: call.id, user_id: userId, joined_at: userId === callerId ? new Date().toISOString() : null })));

    const recipientIds = participantIds.filter((id) => id !== callerId);
    this.realtime.notifyIncomingCall(recipientIds, { callId: call.id, conversationId, type, initiatorId: callerId });
    this.push
      .notifyUsers(recipientIds, {
        title: type === "video" ? "Incoming video call" : "Incoming voice call",
        body: "Tap to answer",
        data: { callId: call.id, type: "call" },
      })
      .catch(() => {});

    return { ...call, livekitAvailable: livekitConfigured() };
  }

  async accept(userId: string, callId: string) {
    const call = await this.assertParticipant(userId, callId);
    await this.supabase.from("call_participants").update({ joined_at: new Date().toISOString() }).eq("call_id", callId).eq("user_id", userId);
    await this.supabase.from("calls").update({ status: "ongoing" }).eq("id", callId).eq("status", "ringing");

    this.realtime.notifyCallUpdate(await this.participantIds(callId), { callId, status: "ongoing", userId });

    const token = await mintLiveKitToken(`call-${callId}`, userId, userId);
    return { call, livekitUrl: process.env.LIVEKIT_URL || null, livekitToken: token };
  }

  async decline(userId: string, callId: string) {
    await this.assertParticipant(userId, callId);
    await this.supabase.from("calls").update({ status: "declined", ended_at: new Date().toISOString() }).eq("id", callId);
    this.realtime.notifyCallUpdate(await this.participantIds(callId), { callId, status: "declined", userId });
    return { ok: true };
  }

  async end(userId: string, callId: string) {
    await this.assertParticipant(userId, callId);
    await this.supabase.from("call_participants").update({ left_at: new Date().toISOString() }).eq("call_id", callId).eq("user_id", userId);
    await this.supabase.from("calls").update({ status: "ended", ended_at: new Date().toISOString() }).eq("id", callId);
    this.realtime.notifyCallUpdate(await this.participantIds(callId), { callId, status: "ended", userId });
    return { ok: true };
  }

  async getToken(userId: string, callId: string) {
    const call = await this.assertParticipant(userId, callId);
    const token = await mintLiveKitToken(`call-${callId}`, userId, userId);
    return { call, livekitUrl: process.env.LIVEKIT_URL || null, livekitToken: token };
  }

  private async participantIds(callId: string) {
    const { data } = await this.supabase.from("call_participants").select("user_id").eq("call_id", callId);
    return (data ?? []).map((p) => p.user_id);
  }

  private async assertParticipant(userId: string, callId: string) {
    const { data: call, error } = await this.supabase.from("calls").select("*").eq("id", callId).maybeSingle();
    if (error) throw error;
    if (!call) throw new NotFoundException("Call not found");
    const { data: participant } = await this.supabase
      .from("call_participants")
      .select("user_id")
      .eq("call_id", callId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!participant) throw new ForbiddenException("Not a participant in this call");
    return call;
  }
}
