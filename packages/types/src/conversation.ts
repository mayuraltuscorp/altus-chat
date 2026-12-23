export type ConversationType = "direct" | "group";
export type MemberRole = "owner" | "admin" | "member";
export type MessageType = "text" | "image" | "video" | "audio" | "voice_note" | "document" | "system";
export type DeliveryState = "sent" | "delivered" | "read";

export interface Conversation {
  id: string;
  type: ConversationType;
  title: string | null;
  avatarUrl: string | null;
  /** Null once the creator's account has been deleted — history is kept, authorship is anonymized. */
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string | null;
}

export interface ConversationMember {
  conversationId: string;
  userId: string;
  role: MemberRole;
  joinedAt: string;
  mutedUntil: string | null;
  archivedAt: string | null;
  lastReadMessageId: string | null;
}

export interface Message {
  id: string;
  conversationId: string;
  /** Null once the sender's account has been deleted — the message is kept, authorship is anonymized. */
  senderId: string | null;
  type: MessageType;
  body: string | null;
  replyToId: string | null;
  forwardedFromId: string | null;
  idempotencyKey: string;
  editedAt: string | null;
  deletedForEveryoneAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface MessageReceipt {
  messageId: string;
  userId: string;
  state: DeliveryState;
  updatedAt: string;
}

export interface MessageReaction {
  messageId: string;
  userId: string;
  emoji: string;
  createdAt: string;
}

export interface MessageAttachment {
  id: string;
  messageId: string;
  fileId: string;
  createdAt: string;
}
