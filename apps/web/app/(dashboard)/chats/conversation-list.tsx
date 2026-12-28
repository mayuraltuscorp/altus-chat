"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Tag } from "lucide-react";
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
    type: "direct" | "group" | "channel";
    title: string | null;
    avatar_url: string | null;
    last_message_at: string | null;
    members: { user_id: string; users: { username: string; profiles: Profile | null } | null }[];
  };
  label_ids: string[] | null;
}

interface Label {
  id: string;
  name: string;
  color: string;
}

export function ConversationList() {
  const { session } = useSession();
  const pathname = usePathname();
  const [rows, setRows] = useState<ConversationRow[]>([]);
  const [labels, setLabels] = useState<Label[]>([]);
  const [labelMenuFor, setLabelMenuFor] = useState<string | null>(null);
  const [newLabelName, setNewLabelName] = useState("");

  useEffect(() => {
    if (!session) return;
    apiFetch<ConversationRow[]>("/conversations", session.accessToken).then(setRows);
    apiFetch<Label[]>("/labels", session.accessToken).then(setLabels);

    const socket = getRealtimeSocket(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000", session.accessToken);
    const onNewMessage = (message: { conversation_id: string; created_at: string }) => {
      setRows((prev) => {
        const next = prev.map((r) =>
          r.conversation.id === message.conversation_id
            ? { ...r, conversation: { ...r.conversation, last_message_at: message.created_at } }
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

  const PALETTE = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899"];

  async function createLabel() {
    if (!session || !newLabelName.trim()) return;
    const color = PALETTE[labels.length % PALETTE.length];
    const label = await apiFetch<Label>("/labels", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ name: newLabelName.trim(), color }),
    });
    setLabels((prev) => [...prev, label]);
    setNewLabelName("");
  }

  async function toggleLabel(conversationId: string, labelId: string, active: boolean) {
    if (!session) return;
    await apiFetch(`/conversations/${conversationId}/labels/${labelId}`, session.accessToken, {
      method: active ? "DELETE" : "POST",
    });
    setRows((prev) =>
      prev.map((r) =>
        r.conversation.id === conversationId
          ? {
              ...r,
              label_ids: active
                ? (r.label_ids ?? []).filter((id) => id !== labelId)
                : [...(r.label_ids ?? []), labelId],
            }
          : r
      )
    );
  }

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
        {rows.map((row) => {
          const c = row.conversation;
          const otherMembers = c.members.filter((m) => m.user_id !== session?.userId);
          const title = c.title ?? otherMembers[0]?.users?.profiles?.display_name ?? "Conversation";
          const active = pathname === `/chats/${c.id}`;
          const rowLabels = labels.filter((l) => (row.label_ids ?? []).includes(l.id));
          return (
            <div key={c.id} className="group relative">
              <Link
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
                    {c.type === "group"
                      ? `${c.members.length} members`
                      : c.type === "channel"
                        ? `Channel · ${c.members.length} followers`
                        : "Direct message"}
                  </p>
                  {rowLabels.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {rowLabels.map((l) => (
                        <span
                          key={l.id}
                          className="rounded-full px-1.5 py-0.5 text-[10px] font-medium text-white"
                          style={{ backgroundColor: l.color }}
                        >
                          {l.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </Link>
              {(
                <button
                  type="button"
                  aria-label="Labels"
                  onClick={(e) => {
                    e.preventDefault();
                    setLabelMenuFor((prev) => (prev === c.id ? null : c.id));
                  }}
                  className={cn(
                    "absolute right-3 top-3 rounded p-1 opacity-0 group-hover:opacity-100",
                    active ? "text-white/80 hover:bg-white/10" : "text-current/40 hover:bg-black/5 dark:hover:bg-white/10"
                  )}
                >
                  <Tag size={14} />
                </button>
              )}
              {labelMenuFor === c.id && (
                <div className="absolute right-3 top-10 z-10 w-44 rounded-md border border-black/10 bg-white p-2 text-sm shadow-lg dark:border-white/10 dark:bg-neutral-900">
                  {labels.map((l) => {
                    const isActive = (row.label_ids ?? []).includes(l.id);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => toggleLabel(c.id, l.id, isActive)}
                        className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-black/5 dark:hover:bg-white/10"
                      >
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: l.color }} />
                        <span className="flex-1 truncate">{l.name}</span>
                        {isActive && <span className="text-xs">✓</span>}
                      </button>
                    );
                  })}
                  <div className="mt-1 flex items-center gap-1 border-t border-black/10 pt-1 dark:border-white/10">
                    <input
                      value={newLabelName}
                      onChange={(e) => setNewLabelName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") createLabel();
                      }}
                      placeholder="New label"
                      className="w-full rounded border border-black/10 bg-transparent px-1.5 py-1 text-xs dark:border-white/10"
                    />
                    <button
                      type="button"
                      onClick={createLabel}
                      className="shrink-0 rounded px-1.5 py-1 text-xs font-medium text-brand-600 hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
