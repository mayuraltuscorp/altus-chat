import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { getRealtimeSocket } from "@/lib/realtime";
import { startRingtone } from "@/lib/notify";

interface IncomingCall {
  callId: string;
  conversationId: string;
  type: "voice" | "video";
  initiatorId: string;
}

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

/** Mounted once in the root layout so a ring can be answered from any screen. */
export function IncomingCallListener() {
  const { session } = useSession();
  const router = useRouter();
  const [incoming, setIncoming] = useState<IncomingCall | null>(null);
  const stopRingtoneRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!session) return;
    const socket = getRealtimeSocket(API_BASE_URL, session.accessToken);
    const onIncoming = (payload: IncomingCall) => {
      setIncoming(payload);
      stopRingtoneRef.current?.();
      stopRingtoneRef.current = startRingtone(payload.type === "video" ? "Incoming video call" : "Incoming voice call");
    };
    const onUpdate = (payload: { callId: string; status: string }) => {
      setIncoming((prev) => {
        if (prev && payload.callId === prev.callId && payload.status !== "ringing") {
          stopRingtoneRef.current?.();
          stopRingtoneRef.current = null;
          return null;
        }
        return prev;
      });
    };
    socket.on("call:incoming", onIncoming);
    socket.on("call:update", onUpdate);
    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:update", onUpdate);
      stopRingtoneRef.current?.();
    };
  }, [session]);

  if (!incoming || !session) return null;

  async function accept() {
    if (!incoming) return;
    const callId = incoming.callId;
    setIncoming(null);
    stopRingtoneRef.current?.();
    stopRingtoneRef.current = null;
    router.push(`/call/${callId}`);
  }

  async function decline() {
    if (!session || !incoming) return;
    stopRingtoneRef.current?.();
    stopRingtoneRef.current = null;
    await apiFetch(`/calls/${incoming.callId}/decline`, session.accessToken, { method: "POST" }).catch(() => {});
    setIncoming(null);
  }

  return (
    <View style={styles.banner}>
      <Text style={styles.text}>Incoming {incoming.type} call…</Text>
      <View style={styles.row}>
        <Pressable style={[styles.button, styles.accept]} onPress={accept}>
          <Text style={styles.buttonText}>Accept</Text>
        </Pressable>
        <Pressable style={[styles.button, styles.decline]} onPress={decline}>
          <Text style={styles.buttonText}>Decline</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: "absolute",
    top: 56,
    left: 16,
    right: 16,
    backgroundColor: "#111827",
    borderRadius: 16,
    padding: 16,
    gap: 10,
    zIndex: 100,
    elevation: 10,
  },
  text: { color: "#fff", fontWeight: "600", fontSize: 15 },
  row: { flexDirection: "row", gap: 8 },
  button: { flex: 1, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  accept: { backgroundColor: "#16A34A" },
  decline: { backgroundColor: "#DC2626" },
  buttonText: { color: "#fff", fontWeight: "600" },
});
