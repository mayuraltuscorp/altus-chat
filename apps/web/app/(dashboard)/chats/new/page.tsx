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

  function toggleSelected(contactId: string) {
    setSelected((prev) => (prev.includes(contactId) ? prev.filter((id) => id !== contactId) : [...prev, contactId]));
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <h1 className="text-2xl font-semibold">New chat</h1>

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
                  <button className="flex-1 text-left" onClick={() => startDirect(c.contact_id)} disabled={busy}>
                    {name}
                  </button>
                  <label className="flex items-center gap-2 text-xs text-current/50">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelected(c.contact_id)}
                      aria-label={`Add ${name} to group`}
                    />
                    Group
                  </label>
                </Card>
              );
            })}
          </div>

          {selected.length > 0 && (
            <div className="mt-6 space-y-3 border-t border-black/5 pt-6 dark:border-white/10">
              <Input
                placeholder="Group name"
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
              />
              <Button onClick={createGroup} disabled={busy || !groupTitle.trim()} className="w-full">
                Create group with {selected.length} {selected.length === 1 ? "person" : "people"}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
