"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Phone, PhoneOff, Video } from "lucide-react";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { getRealtimeSocket } from "@platform/realtime";
import { Button } from "@platform/ui";

interface IncomingCall {
  callId: string;
  conversationId: string;
  type: "voice" | "video";
  initiatorId: string;
}

/** Mounted once in the dashboard layout so a ring can be answered from any
 * page, mirroring how a native phone app surfaces an incoming call. */
export function IncomingCallListener() {
  const { session } = useSession();
  const router = useRouter();
  const [incoming, setIncoming] = useState<IncomingCall | null>(null);

  useEffect(() => {
    if (!session) return;
    const socket = getRealtimeSocket(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000", session.accessToken);
    const onIncoming = (payload: IncomingCall) => setIncoming(payload);
    const onUpdate = (payload: { callId: string; status: string }) => {
      if (incoming && payload.callId === incoming.callId && payload.status !== "ringing") {
        setIncoming(null);
      }
    };
    socket.on("call:incoming", onIncoming);
    socket.on("call:update", onUpdate);
    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:update", onUpdate);
    };
  }, [session, incoming]);

  if (!incoming || !session) return null;

  async function accept() {
    if (!session || !incoming) return;
    setIncoming(null);
    router.push(`/calls/${incoming.callId}`);
  }

  async function decline() {
    if (!session || !incoming) return;
    await apiFetch(`/calls/${incoming.callId}/decline`, session.accessToken, { method: "POST" });
    setIncoming(null);
  }

  return (
    <div className="fixed inset-x-0 top-4 z-50 mx-auto w-full max-w-sm rounded-2xl border border-black/10 bg-white p-4 shadow-xl dark:border-white/10 dark:bg-neutral-900">
      <div className="flex items-center gap-3">
        {incoming.type === "video" ? <Video size={20} /> : <Phone size={20} />}
        <p className="flex-1 text-sm font-medium">Incoming {incoming.type} call…</p>
      </div>
      <div className="mt-3 flex gap-2">
        <Button className="flex-1" onClick={accept}>
          <Phone size={16} /> Accept
        </Button>
        <Button variant="destructive" className="flex-1" onClick={decline}>
          <PhoneOff size={16} /> Decline
        </Button>
      </div>
    </div>
  );
}
