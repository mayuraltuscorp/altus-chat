"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, UserPlus, UserX, Users } from "lucide-react";
import { useSession } from "@/lib/use-session";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Button, Card, Input } from "@platform/ui";
import { EmptyState } from "../empty-state";

interface ContactRow {
  contact_id: string;
  nickname: string | null;
  contact: { username: string; profiles: { display_name: string; avatar_url: string | null } | null } | null;
}

interface DirectoryRow {
  id: string;
  username: string;
  profiles: { display_name: string; avatar_url: string | null } | null;
  isContact: boolean;
}

export default function ContactsPage() {
  const { session, loading: sessionLoading } = useSession();
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactRow[] | null>(null);
  const [directory, setDirectory] = useState<DirectoryRow[] | null>(null);
  const [username, setUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    const [contactsData, directoryData] = await Promise.all([
      apiFetch<ContactRow[]>("/contacts", session.accessToken),
      apiFetch<DirectoryRow[]>("/contacts/directory", session.accessToken),
    ]);
    setContacts(contactsData);
    setDirectory(directoryData);
  }, [session]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAdd(formData: FormData) {
    setError(null);
    if (!session) return;
    setAdding(true);
    try {
      await apiFetch("/contacts", session.accessToken, {
        method: "POST",
        body: JSON.stringify({ username: String(formData.get("username") ?? "").toLowerCase() }),
      });
      setUsername("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not add contact");
    } finally {
      setAdding(false);
    }
  }

  async function handleAddFromDirectory(targetUsername: string) {
    setError(null);
    if (!session) return;
    setPendingUserId(targetUsername);
    try {
      await apiFetch("/contacts", session.accessToken, {
        method: "POST",
        body: JSON.stringify({ username: targetUsername }),
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not add contact");
    } finally {
      setPendingUserId(null);
    }
  }

  async function handleRemove(contactId: string) {
    if (!session) return;
    await apiFetch(`/contacts/${contactId}`, session.accessToken, { method: "DELETE" });
    await load();
  }

  async function handleMessage(contactId: string) {
    if (!session) return;
    const { conversationId } = await apiFetch<{ conversationId: string }>("/conversations/direct", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ userId: contactId }),
    });
    router.push(`/chats/${conversationId}`);
  }

  if (sessionLoading || contacts === null || directory === null) {
    return <div className="p-8 text-sm text-current/50">Loading…</div>;
  }

  return (
    <div className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Contacts</h1>

      <Card className="mt-6 p-4">
        <form
          action={handleAdd}
          className="flex items-end gap-2"
        >
          <div className="flex-1">
            <label htmlFor="username" className="text-sm font-medium">
              Add by username
            </label>
            <Input
              id="username"
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="jane_doe"
              className="mt-1.5"
              required
            />
          </div>
          <Button type="submit" disabled={adding}>
            <UserPlus size={16} />
            Add
          </Button>
        </form>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </Card>

      {contacts.length === 0 ? (
        <div className="mt-6">
          <EmptyState icon={Users} title="No contacts yet" description="Add a contact by their username to start messaging." />
        </div>
      ) : (
        <div className="mt-6 grid gap-3">
          {contacts.map((c) => (
            <Card key={c.contact_id} className="flex items-center justify-between p-4">
              <div>
                <p className="font-medium">{c.nickname ?? c.contact?.profiles?.display_name ?? "Unknown"}</p>
                <p className="text-xs text-current/50">@{c.contact?.username}</p>
              </div>
              <div className="flex gap-2">
                <Button size="icon" variant="secondary" onClick={() => handleMessage(c.contact_id)} aria-label="Message">
                  <MessageCircle size={16} />
                </Button>
                <Button size="icon" variant="ghost" onClick={() => handleRemove(c.contact_id)} aria-label="Remove">
                  <UserX size={16} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <h2 className="mt-10 text-lg font-semibold">All users</h2>
      {directory.length === 0 ? (
        <p className="mt-2 text-sm text-current/50">No other users in the system yet.</p>
      ) : (
        <div className="mt-4 grid gap-3">
          {directory.map((u) => (
            <Card key={u.id} className="flex items-center justify-between p-4">
              <div>
                <p className="font-medium">{u.profiles?.display_name ?? u.username}</p>
                <p className="text-xs text-current/50">@{u.username}</p>
              </div>
              {u.isContact ? (
                <Button size="icon" variant="secondary" onClick={() => handleMessage(u.id)} aria-label="Message">
                  <MessageCircle size={16} />
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={pendingUserId === u.username}
                  onClick={() => handleAddFromDirectory(u.username)}
                >
                  <UserPlus size={16} />
                  Add
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
