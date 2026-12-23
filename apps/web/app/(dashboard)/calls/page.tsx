"use client";

import { useEffect, useState } from "react";
import { Phone, PhoneMissed, Video } from "lucide-react";
import { useSession } from "@/lib/use-session";
import { getSupabaseBrowserClient } from "@platform/auth/browser";
import { Card } from "@platform/ui";
import { EmptyState } from "../empty-state";

interface CallRow {
  id: string;
  type: "voice" | "video";
  status: string;
  started_at: string;
  initiator_id: string;
}

export default function CallsPage() {
  const { session } = useSession();
  const [calls, setCalls] = useState<CallRow[] | null>(null);

  useEffect(() => {
    if (!session) return;
    const supabase = getSupabaseBrowserClient();
    supabase
      .from("call_participants")
      .select("calls(id, type, status, started_at, initiator_id)")
      .eq("user_id", session.userId)
      .order("started_at", { ascending: false, referencedTable: "calls" })
      .then(({ data }) => setCalls((data ?? []).map((r) => r.calls).filter(Boolean) as unknown as CallRow[]));
  }, [session]);

  if (!calls) return <div className="p-8 text-sm text-current/50">Loading…</div>;

  if (calls.length === 0) {
    return (
      <EmptyState
        icon={Phone}
        title="No call history yet"
        description="Start a voice or video call from any conversation's header to see it here."
      />
    );
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Calls</h1>
      <div className="mt-6 grid gap-3">
        {calls.map((c) => (
          <Card key={c.id} className="flex items-center gap-3 p-4">
            {c.status === "missed" || c.status === "declined" ? (
              <PhoneMissed size={18} className="text-red-500" />
            ) : c.type === "video" ? (
              <Video size={18} />
            ) : (
              <Phone size={18} />
            )}
            <div className="flex-1">
              <p className="text-sm font-medium capitalize">{c.type} call — {c.status}</p>
              <p className="text-xs text-current/50">{new Date(c.started_at).toLocaleString()}</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
