"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "@/lib/use-session";
import { getRealtimeSocket } from "@platform/realtime";
import { playMessageTone } from "@/lib/sound";
import { ensureNotificationPermission, showBrowserNotification } from "@/lib/browser-notify";

interface IncomingMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string | null;
}

/** Mounted once for the whole dashboard (the socket already joins every
 * conversation room the user belongs to on connect) so a message never
 * goes unnoticed just because its chat isn't the one currently open. */
export function MessageNotifier() {
  const { session } = useSession();
  const pathname = usePathname();

  useEffect(() => {
    ensureNotificationPermission();
  }, []);

  useEffect(() => {
    if (!session) return;
    const socket = getRealtimeSocket(process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000", session.accessToken);

    const onNewMessage = (message: IncomingMessage) => {
      if (message.sender_id === session.userId) return;
      const isViewingThisChat = pathname === `/chats/${message.conversation_id}`;
      if (isViewingThisChat && !document.hidden) return;

      playMessageTone();
      showBrowserNotification("New message", {
        body: message.body ?? "Sent an attachment",
        tag: `message-${message.conversation_id}`,
      });
    };

    socket.on("message:new", onNewMessage);
    return () => {
      socket.off("message:new", onNewMessage);
    };
  }, [session, pathname]);

  return null;
}
