import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  ConnectedSocket,
  MessageBody,
} from "@nestjs/websockets";
import { Inject, Logger } from "@nestjs/common";
import type { Server, Socket } from "socket.io";
import { jwtVerify, createRemoteJWKSet } from "jose";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLIENT } from "../supabase/supabase.module";

interface AuthedSocket extends Socket {
  data: { userId: string };
}

/**
 * One gateway handles both directions: clients connect here for live
 * events (new messages, typing, presence), and REST controllers
 * (ConversationsService) call `broadcastToConversation` after writing to
 * the database so every connected member — including the sender's other
 * devices — gets the update without re-fetching.
 */
@WebSocketGateway({
  cors: { origin: (process.env.CORS_ORIGINS ?? "http://localhost:3000").split(","), credentials: true },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly jwks = createRemoteJWKSet(
    new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/.well-known/jwks.json`)
  );

  constructor(@Inject(SUPABASE_CLIENT) private readonly supabase: SupabaseClient) {}

  async handleConnection(socket: AuthedSocket) {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      socket.disconnect(true);
      return;
    }

    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1`,
      });
      socket.data.userId = payload.sub as string;
    } catch {
      socket.disconnect(true);
      return;
    }

    const { data: memberships } = await this.supabase
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", socket.data.userId);

    for (const { conversation_id } of memberships ?? []) {
      socket.join(roomFor(conversation_id));
    }
    socket.join(userRoomFor(socket.data.userId));

    await this.supabase
      .from("profiles")
      .update({ presence: "online" })
      .eq("user_id", socket.data.userId);
    this.server.emit("presence:update", { userId: socket.data.userId, presence: "online" });

    this.logger.log(`Socket connected for user ${socket.data.userId}`);
  }

  async handleDisconnect(socket: AuthedSocket) {
    if (!socket.data?.userId) return;
    await this.supabase
      .from("profiles")
      .update({ presence: "offline", last_seen_at: new Date().toISOString() })
      .eq("user_id", socket.data.userId);
    this.server.emit("presence:update", { userId: socket.data.userId, presence: "offline" });
  }

  @SubscribeMessage("typing:start")
  handleTypingStart(@ConnectedSocket() socket: AuthedSocket, @MessageBody() body: { conversationId: string }) {
    socket.to(roomFor(body.conversationId)).emit("typing:start", {
      conversationId: body.conversationId,
      userId: socket.data.userId,
    });
  }

  @SubscribeMessage("typing:stop")
  handleTypingStop(@ConnectedSocket() socket: AuthedSocket, @MessageBody() body: { conversationId: string }) {
    socket.to(roomFor(body.conversationId)).emit("typing:stop", {
      conversationId: body.conversationId,
      userId: socket.data.userId,
    });
  }

  /** Called by ConversationsService after a message is persisted. */
  broadcastNewMessage(conversationId: string, message: unknown) {
    this.server.to(roomFor(conversationId)).emit("message:new", message);
  }

  broadcastRead(conversationId: string, userId: string, upToMessageId: string) {
    this.server.to(roomFor(conversationId)).emit("message:read", { conversationId, userId, upToMessageId });
  }

  /** True if the user has a live socket right now — used to skip sending a
   * push notification to someone who'd just get an in-app toast instead. */
  async isUserConnected(userId: string): Promise<boolean> {
    const sockets = await this.server.in(userRoomFor(userId)).fetchSockets();
    return sockets.length > 0;
  }

  /** Lets a newly-created conversation's members start receiving events
   * immediately, without waiting for their next reconnect. */
  async joinConversation(userId: string, conversationId: string) {
    const sockets = await this.server.in(userRoomFor(userId)).fetchSockets();
    for (const socket of sockets) socket.join(roomFor(conversationId));
  }

  /** Ring signaling. The LiveKit room itself only carries real audio/video
   * once LIVEKIT_URL/KEY/SECRET are configured — this always delivers the
   * ring/accept/decline/end events over the socket, independent of that. */
  notifyIncomingCall(userIds: string[], payload: { callId: string; conversationId: string; type: "voice" | "video"; initiatorId: string }) {
    for (const userId of userIds) {
      this.server.to(userRoomFor(userId)).emit("call:incoming", payload);
    }
  }

  notifyCallUpdate(userIds: string[], payload: { callId: string; status: string; userId?: string }) {
    for (const userId of userIds) {
      this.server.to(userRoomFor(userId)).emit("call:update", payload);
    }
  }
}

function roomFor(conversationId: string) {
  return `conversation:${conversationId}`;
}

function userRoomFor(userId: string) {
  return `user:${userId}`;
}
