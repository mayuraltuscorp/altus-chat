"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Paperclip, Phone, Send, Video } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { getRealtimeSocket } from "@platform/realtime";
import { Button, Input, cn } from "@platform/ui";

interface AttachmentRef {
  file_id: string;
  files?: { id: string; mime_type: string; size_bytes: number; original_name: string } | null;
}

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  type: string;
  body: string | null;
  reply_to_id: string | null;
  idempotency_key?: string;
  created_at: string;
  pending?: boolean;
  attachments?: AttachmentRef[];
}

interface ConversationDetail {
  id: string;
  type: "direct" | "group" | "channel";
  title: string | null;
  members: {
    user_id: string;
    role: "owner" | "admin" | "member";
    users: { username: string; profiles: { display_name: string; presence: string } | null } | null;
  }[];
}

export function ChatWindow({ conversationId }: { conversationId: string }) {
  const { session } = useSession();
  const router = useRouter();
  const [conversation, setConversation] = useState<ConversationDetail | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [uploading, setUploading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isInitialLoad = useRef(true);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    apiFetch<ConversationDetail>(`/conversations/${conversationId}`, session.accessToken).then((c) => {
      if (!cancelled) setConversation(c);
    });
    apiFetch<{ messages: Message[]; nextCursor: string | null }>(
      `/conversations/${conversationId}/messages`,
      session.accessToken
    ).then((res) => {
      if (cancelled) return;
      setMessages(res.messages);
      setNextCursor(res.nextCursor);
      isInitialLoad.current = true;
    });

    const socket = getRealtimeSocket(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000", session.accessToken);

    const onNewMessage = (message: Message) => {
      if (message.conversation_id !== conversationId) return;
      setMessages((prev) => {
        const existingIndex = prev.findIndex(
          (m) => m.id === message.id || (m.pending && m.idempotency_key === message.idempotency_key)
        );
        if (existingIndex >= 0) {
          const next = [...prev];
          next[existingIndex] = message;
          return next;
        }
        return [...prev, message];
      });
    };
    const onTypingStart = (payload: { conversationId: string; userId: string }) => {
      if (payload.conversationId !== conversationId) return;
      setTypingUsers((prev) => new Set(prev).add(payload.userId));
    };
    const onTypingStop = (payload: { conversationId: string; userId: string }) => {
      if (payload.conversationId !== conversationId) return;
      setTypingUsers((prev) => {
        const next = new Set(prev);
        next.delete(payload.userId);
        return next;
      });
    };

    socket.on("message:new", onNewMessage);
    socket.on("typing:start", onTypingStart);
    socket.on("typing:stop", onTypingStop);

    return () => {
      cancelled = true;
      socket.off("message:new", onNewMessage);
      socket.off("typing:start", onTypingStart);
      socket.off("typing:stop", onTypingStop);
    };
  }, [conversationId, session]);

  useEffect(() => {
    if (isInitialLoad.current) {
      bottomRef.current?.scrollIntoView();
      isInitialLoad.current = false;
    } else {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length]);

  // Mark the latest message read whenever it changes and it isn't our own.
  useEffect(() => {
    if (!session || messages.length === 0) return;
    const last = messages[messages.length - 1];
    if (!last || last.sender_id === session.userId) return;
    apiFetch(`/conversations/${conversationId}/read`, session.accessToken, {
      method: "POST",
      body: JSON.stringify({ upToMessageId: last.id }),
    }).catch(() => {});
  }, [messages, conversationId, session]);

  const loadOlder = useCallback(async () => {
    if (!session || !nextCursor) return;
    const res = await apiFetch<{ messages: Message[]; nextCursor: string | null }>(
      `/conversations/${conversationId}/messages?cursor=${encodeURIComponent(nextCursor)}`,
      session.accessToken
    );
    setMessages((prev) => [...res.messages, ...prev]);
    setNextCursor(res.nextCursor);
  }, [session, nextCursor, conversationId]);

  function handleTyping() {
    if (!session) return;
    const socket = getRealtimeSocket(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000", session.accessToken);
    socket.emit("typing:start", { conversationId });
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => socket.emit("typing:stop", { conversationId }), 2000);
  }

  async function handleSend() {
    if (!session || !draft.trim()) return;
    const body = draft.trim();
    const idempotencyKey = crypto.randomUUID();
    setDraft("");

    setMessages((prev) => [
      ...prev,
      {
        id: `pending-${idempotencyKey}`,
        conversation_id: conversationId,
        sender_id: session.userId,
        type: "text",
        body,
        reply_to_id: null,
        idempotency_key: idempotencyKey,
        created_at: new Date().toISOString(),
        pending: true,
      },
    ]);

    await apiFetch(`/conversations/${conversationId}/messages`, session.accessToken, {
      method: "POST",
      body: JSON.stringify({ body, idempotencyKey }),
    });
  }

  async function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !session) return;
    setUploading(true);
    try {
      const { fileId, uploadUrl } = await apiFetch<{ fileId: string; uploadUrl: string }>(
        "/files/upload-url",
        session.accessToken,
        {
          method: "POST",
          body: JSON.stringify({ conversationId, fileName: file.name, mimeType: file.type || "application/octet-stream", sizeBytes: file.size }),
        }
      );
      await fetch(uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type || "application/octet-stream" } });
      await apiFetch(`/files/${fileId}/confirm`, session.accessToken, { method: "POST" });

      const idempotencyKey = crypto.randomUUID();
      const type = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "document";
      await apiFetch(`/conversations/${conversationId}/messages`, session.accessToken, {
        method: "POST",
        body: JSON.stringify({ body: file.name, type, idempotencyKey, attachmentFileIds: [fileId] }),
      });
    } finally {
      setUploading(false);
    }
  }

  async function openAttachment(fileId: string) {
    if (!session) return;
    const { url } = await apiFetch<{ url: string }>(`/files/${fileId}/download-url`, session.accessToken);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function startCall(type: "voice" | "video") {
    if (!session) return;
    const call = await apiFetch<{ id: string }>("/calls", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ conversationId, type }),
    });
    router.push(`/calls/${call.id}`);
  }

  if (!conversation) return <div className="p-8 text-sm text-current/50">Loading…</div>;

  const otherMembers = conversation.members.filter((m) => m.user_id !== session?.userId);
  const title = conversation.title ?? otherMembers[0]?.users?.profiles?.display_name ?? "Conversation";
  const myRole = conversation.members.find((m) => m.user_id === session?.userId)?.role;
  const canPost = conversation.type !== "channel" || myRole === "owner" || myRole === "admin";

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-black/5 px-6 py-4 dark:border-white/10">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-200">
          {title.slice(0, 1).toUpperCase()}
        </div>
        <div className="flex-1">
          <p className="font-medium">
            {title}
            {conversation.type === "channel" && (
              <span className="ml-2 rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-current/50 dark:bg-white/10">
                Channel
              </span>
            )}
          </p>
          {typingUsers.size > 0 && <p className="text-xs text-brand-600">typing…</p>}
        </div>
        <Button size="icon" variant="ghost" onClick={() => startCall("voice")} aria-label="Voice call">
          <Phone size={16} />
        </Button>
        <Button size="icon" variant="ghost" onClick={() => startCall("video")} aria-label="Video call">
          <Video size={16} />
        </Button>
      </header>

      <div className="flex-1 space-y-2 overflow-y-auto px-6 py-4">
        {nextCursor && (
          <button onClick={loadOlder} className="mx-auto block text-xs text-brand-600 hover:underline">
            Load older messages
          </button>
        )}
        {messages.map((m) => {
          const isOwn = m.sender_id === session?.userId;
          return (
            <div key={m.id} className={cn("flex", isOwn ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "max-w-[70%] rounded-2xl px-4 py-2 text-sm",
                  isOwn ? "bg-brand-600 text-white" : "bg-black/5 dark:bg-white/10",
                  m.pending && "opacity-60"
                )}
              >
                {m.attachments && m.attachments.length > 0 ? (
                  <button
                    onClick={() => openAttachment(m.attachments?.[0]?.file_id ?? "")}
                    className="flex items-center gap-2 underline decoration-dotted"
                  >
                    <Paperclip size={14} />
                    {m.body}
                  </button>
                ) : (
                  m.body
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {canPost ? (
        <div className="flex items-center gap-2 border-t border-black/5 p-4 dark:border-white/10">
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleFilePick} />
          <Button size="icon" variant="ghost" disabled={uploading} onClick={() => fileInputRef.current?.click()} aria-label="Attach file">
            <Paperclip size={16} />
          </Button>
          <Input
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              handleTyping();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Type a message…"
          />
          <Button size="icon" onClick={handleSend} aria-label="Send">
            <Send size={16} />
          </Button>
        </div>
      ) : (
        <div className="border-t border-black/5 p-4 text-center text-xs text-current/50 dark:border-white/10">
          Only channel admins can post here.
        </div>
      )}
    </div>
  );
}
