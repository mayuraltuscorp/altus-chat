"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Video } from "lucide-react";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { Button, Card, Input } from "@platform/ui";
import { EmptyState } from "../empty-state";

interface Meeting {
  id: string;
  title: string;
  meeting_code: string;
  status: string;
  scheduled_start: string | null;
}

export default function MeetingsPage() {
  const { session } = useSession();
  const router = useRouter();
  const [meetings, setMeetings] = useState<Meeting[] | null>(null);
  const [title, setTitle] = useState("");
  const [joinCode, setJoinCode] = useState("");

  function reload() {
    if (!session) return;
    apiFetch<Meeting[]>("/meetings", session.accessToken).then(setMeetings);
  }

  useEffect(reload, [session]);

  async function createMeeting() {
    if (!session || !title.trim()) return;
    const meeting = await apiFetch<Meeting>("/meetings", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ title: title.trim() }),
    });
    setTitle("");
    router.push(`/meetings/${meeting.meeting_code}`);
  }

  function join() {
    if (!joinCode.trim()) return;
    router.push(`/meetings/${joinCode.trim()}`);
  }

  if (!meetings) return <div className="p-8 text-sm text-current/50">Loading…</div>;

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Meetings</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Card className="flex flex-col gap-3 p-4">
          <label className="text-xs text-current/50">New meeting</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Meeting title" />
          <Button onClick={createMeeting}>
            <Video size={16} /> Create &amp; start
          </Button>
        </Card>
        <Card className="flex flex-col gap-3 p-4">
          <label className="text-xs text-current/50">Join with a code</label>
          <Input value={joinCode} onChange={(e) => setJoinCode(e.target.value)} placeholder="abc-def-ghi" />
          <Button variant="secondary" onClick={join}>
            Join
          </Button>
        </Card>
      </div>

      {meetings.length === 0 ? (
        <div className="mt-6">
          <EmptyState icon={Video} title="No meetings scheduled" description="Create one above to get started." />
        </div>
      ) : (
        <div className="mt-6 grid gap-3">
          {meetings.map((m) => (
            <Card key={m.id} className="flex items-center justify-between p-4">
              <div>
                <p className="text-sm font-medium">{m.title}</p>
                <p className="text-xs text-current/50">{m.meeting_code} — {m.status}</p>
              </div>
              <Button size="sm" onClick={() => router.push(`/meetings/${m.meeting_code}`)}>
                Join
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
