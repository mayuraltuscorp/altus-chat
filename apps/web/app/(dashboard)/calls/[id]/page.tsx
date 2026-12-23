"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LiveKitRoom, VideoConference } from "@livekit/components-react";
import "@livekit/components-styles";
import { PhoneOff } from "lucide-react";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@platform/ui";

interface CallToken {
  call: { id: string; type: "voice" | "video" };
  livekitUrl: string | null;
  livekitToken: string | null;
}

export default function CallRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { session } = useSession();
  const router = useRouter();
  const [data, setData] = useState<CallToken | null>(null);

  useEffect(() => {
    if (!session) return;
    apiFetch<CallToken>(`/calls/${id}/token`, session.accessToken).then(setData);
  }, [session, id]);

  async function hangUp() {
    if (session) await apiFetch(`/calls/${id}/end`, session.accessToken, { method: "POST" });
    router.push("/calls");
  }

  if (!data) return <div className="p-8 text-sm text-current/50">Connecting…</div>;

  if (!data.livekitUrl || !data.livekitToken) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="max-w-md text-sm text-current/60">
          Ringing/accept/decline/end all work over the realtime connection, but this environment has no LiveKit
          server configured, so audio/video can&apos;t actually transmit yet. Set LIVEKIT_URL, LIVEKIT_API_KEY and
          LIVEKIT_API_SECRET and this screen will connect automatically.
        </p>
        <Button variant="destructive" onClick={hangUp}>
          <PhoneOff size={16} /> End call
        </Button>
      </div>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={data.livekitUrl}
      token={data.livekitToken}
      connect
      video={data.call.type === "video"}
      audio
      onDisconnected={hangUp}
      style={{ height: "100%" }}
    >
      <VideoConference />
    </LiveKitRoom>
  );
}
