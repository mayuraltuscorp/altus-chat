"use client";

import { useEffect, useState } from "react";
import { Bell, Check, Plus, Trash2 } from "lucide-react";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { Button, Card, Input } from "@platform/ui";
import { EmptyState } from "../empty-state";

interface Reminder {
  id: string;
  title: string;
  due_at: string;
  priority: string;
  status: string;
}

export default function RemindersPage() {
  const { session } = useSession();
  const [reminders, setReminders] = useState<Reminder[] | null>(null);
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState("");

  function reload() {
    if (!session) return;
    apiFetch<Reminder[]>("/reminders", session.accessToken).then(setReminders);
  }

  useEffect(reload, [session]);

  async function createReminder() {
    if (!session || !title.trim() || !dueAt) return;
    await apiFetch("/reminders", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ title: title.trim(), dueAt: new Date(dueAt).toISOString() }),
    });
    setTitle("");
    setDueAt("");
    reload();
  }

  async function complete(id: string) {
    if (!session) return;
    await apiFetch(`/reminders/${id}/complete`, session.accessToken, { method: "POST" });
    reload();
  }

  async function remove(id: string) {
    if (!session) return;
    await apiFetch(`/reminders/${id}`, session.accessToken, { method: "DELETE" });
    reload();
  }

  if (!reminders) return <div className="p-8 text-sm text-current/50">Loading…</div>;

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Reminders</h1>

      <Card className="mt-6 flex flex-wrap items-end gap-3 p-4">
        <div className="flex-1 min-w-[200px]">
          <label className="text-xs text-current/50">Title</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Follow up with..." />
        </div>
        <div>
          <label className="text-xs text-current/50">Due</label>
          <input
            type="datetime-local"
            value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
            className="block h-10 rounded-xl border border-black/10 bg-transparent px-3 text-sm dark:border-white/10"
          />
        </div>
        <Button onClick={createReminder}>
          <Plus size={16} /> Add
        </Button>
      </Card>

      {reminders.length === 0 ? (
        <div className="mt-6">
          <EmptyState icon={Bell} title="No reminders yet" description="Add one above to get started." />
        </div>
      ) : (
        <div className="mt-6 grid gap-3">
          {reminders.map((r) => (
            <Card key={r.id} className="flex items-center justify-between p-4">
              <div>
                <p className={r.status === "completed" ? "line-through text-current/50" : ""}>{r.title}</p>
                <p className="text-xs text-current/50">{new Date(r.due_at).toLocaleString()}</p>
              </div>
              <div className="flex gap-2">
                {r.status !== "completed" && (
                  <Button size="icon" variant="ghost" onClick={() => complete(r.id)} aria-label="Complete">
                    <Check size={16} />
                  </Button>
                )}
                <Button size="icon" variant="ghost" onClick={() => remove(r.id)} aria-label="Delete">
                  <Trash2 size={16} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
