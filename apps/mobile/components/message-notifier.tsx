import { useEffect } from "react";
import { usePathname } from "expo-router";
import { useSession } from "@/lib/use-session";
import { getRealtimeSocket } from "@/lib/realtime";
import { notifyNewMessage } from "@/lib/notify";

interface IncomingMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string | null;
}

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

/** Mounted once in the root layout; the socket already joins every
 * conversation room the user belongs to on connect, so this fires for
 * any chat, not just the one currently open. */
export function MessageNotifier() {
  const { session } = useSession();
  const pathname = usePathname();

  useEffect(() => {
    if (!session) return;
    const socket = getRealtimeSocket(API_BASE_URL, session.accessToken);

    const onNewMessage = (message: IncomingMessage) => {
      if (message.sender_id === session.userId) return;
      if (pathname === `/chat/${message.conversation_id}`) return;
      notifyNewMessage(message.body ?? "Sent an attachment").catch(() => {});
    };

    socket.on("message:new", onNewMessage);
    return () => {
      socket.off("message:new", onNewMessage);
    };
  }, [session, pathname]);

  return null;
}
