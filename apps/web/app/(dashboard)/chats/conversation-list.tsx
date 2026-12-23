"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { getRealtimeSocket } from "@platform/realtime";
import { cn } from "@platform/ui";

interface Profile {
  display_name: string;
  avatar_url: string | null;
  presence: string;
}

interface ConversationRow {
  conversation: {
    id: string;
    type: "direct" | "group";
    title: string | null;
    avatar_url: string | null;
    last_message_at: string | null;
    members: { user_id: string; users: { username: string; profiles: Profile | null } | null }[];
  };
}

export function ConversationList() {
  const { session } = useSession();
  const pathname = usePathname();
  const [rows, setRows] = useState<ConversationRow[]>([]);

  useEffect(() => {
    if (!session) return;
    apiFetch<ConversationRow[]>("/conversations", session.accessToken).then(setRows);

    const socket = getRealtimeSocket(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000", session.accessToken);
    const onNewMessage = (message: { conversation_id: string; created_at: string }) => {
      setRows((prev) => {
        const next = prev.map((r) =>
          r.conversation.id === message.conversation_id
            ? { conversation: { ...r.conversation, last_message_at: message.created_at } }
            : r
        );
        return next.sort((a, b) => (b.conversation.last_message_at ?? "").localeCompare(a.conversation.last_message_at ?? ""));
      });
    };
    socket.on("message:new", onNewMessage);
    return () => {
      socket.off("message:new", onNewMessage);
    };
  }, [session]);

  return (
    <aside className="flex w-80 shrink-0 flex-col border-r border-black/5 dark:border-white/10">
      <div className="flex items-center justify-between px-4 py-4">
        <h1 className="text-lg font-semibold">Chats</h1>
        <Link
          href="/chats/new"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-white hover:bg-brand-700"
          aria-label="New chat"
        >
          <Plus size={16} />
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto">
        {rows.length === 0 && <p className="px-4 py-6 text-sm text-current/50">No conversations yet.</p>}
        {rows.map(({ conversation: c }) => {
          const otherMembers = c.members.filter((m) => m.user_id !== session?.userId);
          const title = c.title ?? otherMembers[0]?.users?.profiles?.display_name ?? "Conversation";
          const active = pathname === `/chats/${c.id}`;
          return (
            <Link
              key={c.id}
              href={`/chats/${c.id}`}
              className={cn(
                "flex items-center gap-3 px-4 py-3 text-sm transition-colors",
                active ? "bg-brand-600 text-white" : "hover:bg-black/5 dark:hover:bg-white/10"
              )}
            >
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  active ? "bg-white/20" : "bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200"
                )}
              >
                {title.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{title}</p>
                <p className={cn("truncate text-xs", active ? "text-white/70" : "text-current/50")}>
                  {c.type === "group" ? `${c.members.length} members` : "Direct message"}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
