"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LiveKitRoom, VideoConference } from "@livekit/components-react";
import "@livekit/components-styles";
import { LogOut } from "lucide-react";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@platform/ui";

interface JoinResult {
  meeting: { id: string; title: string; host_id: string };
  livekitUrl: string | null;
  livekitToken: string | null;
}

export default function MeetingRoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const { session } = useSession();
  const router = useRouter();
  const [data, setData] = useState<JoinResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    apiFetch<JoinResult>(`/meetings/${code}/join`, session.accessToken, { method: "POST", body: JSON.stringify({}) })
      .then(setData)
      .catch((e) => setError(e.message ?? "Could not join this meeting"));
  }, [session, code]);

  function leave() {
    router.push("/meetings");
  }

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="text-sm text-current/60">{error}</p>
        <Button variant="secondary" onClick={leave}>
          <LogOut size={16} /> Back to meetings
        </Button>
      </div>
    );
  }

  if (!data) return <div className="p-8 text-sm text-current/50">Joining…</div>;

  if (!data.livekitUrl || !data.livekitToken) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-lg font-medium">{data.meeting.title}</p>
        <p className="max-w-md text-sm text-current/60">
          You&apos;re in the meeting (host/participant state is tracked for real), but this environment has no LiveKit
          server configured yet, so video can&apos;t transmit. Set LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET
          and this screen connects automatically.
        </p>
        <Button variant="secondary" onClick={leave}>
          <LogOut size={16} /> Leave
        </Button>
      </div>
    );
  }

  return (
    <LiveKitRoom serverUrl={data.livekitUrl} token={data.livekitToken} connect video audio onDisconnected={leave} style={{ height: "100%" }}>
      <VideoConference />
    </LiveKitRoom>
  );
}
