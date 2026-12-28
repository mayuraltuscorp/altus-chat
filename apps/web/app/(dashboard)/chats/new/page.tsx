"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { Button, Card, Input } from "@platform/ui";

interface ContactRow {
  contact_id: string;
  nickname: string | null;
  contact: { username: string; profiles: { display_name: string } | null } | null;
}

export default function NewChatPage() {
  const { session } = useSession();
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [groupTitle, setGroupTitle] = useState("");
  const [mode, setMode] = useState<"group" | "channel">("group");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) return;
    apiFetch<ContactRow[]>("/contacts", session.accessToken).then(setContacts);
  }, [session]);

  async function startDirect(contactId: string) {
    if (!session) return;
    setBusy(true);
    const { conversationId } = await apiFetch<{ conversationId: string }>("/conversations/direct", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ userId: contactId }),
    });
    router.push(`/chats/${conversationId}`);
  }

  async function createGroup() {
    if (!session || selected.length === 0 || !groupTitle.trim()) return;
    setBusy(true);
    const { conversationId } = await apiFetch<{ conversationId: string }>("/conversations/group", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ title: groupTitle, memberIds: selected }),
    });
    router.push(`/chats/${conversationId}`);
  }

  async function createChannel() {
    if (!session || !groupTitle.trim()) return;
    setBusy(true);
    const { conversationId } = await apiFetch<{ conversationId: string }>("/conversations/channel", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ title: groupTitle, memberIds: selected }),
    });
    router.push(`/chats/${conversationId}`);
  }

  function toggleSelected(contactId: string) {
    setSelected((prev) => (prev.includes(contactId) ? prev.filter((id) => id !== contactId) : [...prev, contactId]));
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <h1 className="text-2xl font-semibold">New chat</h1>

      <div className="mt-4 flex gap-4 text-sm">
        <label className="flex items-center gap-1.5">
          <input type="radio" checked={mode === "group"} onChange={() => setMode("group")} />
          Group
        </label>
        <label className="flex items-center gap-1.5">
          <input type="radio" checked={mode === "channel"} onChange={() => setMode("channel")} />
          Broadcast channel
        </label>
      </div>

      {contacts.length === 0 ? (
        <p className="mt-4 text-sm text-current/60">
          You don&apos;t have any contacts yet. Add one from the Contacts page first.
        </p>
      ) : (
        <>
          <div className="mt-6 grid gap-2">
            {contacts.map((c) => {
              const name = c.nickname ?? c.contact?.profiles?.display_name ?? c.contact?.username ?? "Unknown";
              const isSelected = selected.includes(c.contact_id);
              return (
                <Card
                  key={c.contact_id}
                  className={`flex items-center justify-between p-3 ${isSelected ? "ring-2 ring-brand-500" : ""}`}
                >
                  <button
                    className="flex-1 text-left"
                    onClick={() => (mode === "channel" ? toggleSelected(c.contact_id) : startDirect(c.contact_id))}
                    disabled={busy}
                  >
                    {name}
                  </button>
                  <label className="flex items-center gap-2 text-xs text-current/50">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelected(c.contact_id)}
                      aria-label={`Add ${name} to ${mode}`}
                    />
                    {mode === "channel" ? "Follower" : "Group"}
                  </label>
                </Card>
              );
            })}
          </div>

          {(mode === "channel" || selected.length > 0) && (
            <div className="mt-6 space-y-3 border-t border-black/5 pt-6 dark:border-white/10">
              <Input
                placeholder={mode === "channel" ? "Channel name" : "Group name"}
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
              />
              {mode === "group" ? (
                <Button onClick={createGroup} disabled={busy || !groupTitle.trim()} className="w-full">
                  Create group with {selected.length} {selected.length === 1 ? "person" : "people"}
                </Button>
              ) : (
                <Button onClick={createChannel} disabled={busy || !groupTitle.trim()} className="w-full">
                  Create channel{selected.length > 0 ? ` with ${selected.length} followers` : ""}
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
