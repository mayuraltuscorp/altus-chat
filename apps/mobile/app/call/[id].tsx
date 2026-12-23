import { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { getRealtimeSocket } from "@/lib/realtime";

interface CallToken {
  call: { id: string; type: "voice" | "video"; status: string };
  livekitUrl: string | null;
  livekitToken: string | null;
}

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export default function CallScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const router = useRouter();
  const [data, setData] = useState<CallToken | null>(null);
  const [status, setStatus] = useState<string>("connecting");
  const ended = useRef(false);

  useEffect(() => {
    if (!session || !id) return;
    apiFetch<CallToken>(`/calls/${id}/token`, session.accessToken)
      .then((res) => {
        setData(res);
        setStatus(res.call.status);
      })
      .catch(() => setStatus("ended"));

    const socket = getRealtimeSocket(API_BASE_URL, session.accessToken);
    const onUpdate = (payload: { callId: string; status: string }) => {
      if (payload.callId !== id) return;
      setStatus(payload.status);
      if (payload.status === "ended" || payload.status === "declined") {
        ended.current = true;
        router.back();
      }
    };
    socket.on("call:update", onUpdate);
    return () => {
      socket.off("call:update", onUpdate);
    };
  }, [session, id, router]);

  async function hangUp() {
    if (session && id && !ended.current) {
      ended.current = true;
      await apiFetch(`/calls/${id}/end`, session.accessToken, { method: "POST" }).catch(() => {});
    }
    router.back();
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: data?.call.type === "video" ? "Video call" : "Voice call", headerBackVisible: false }} />
      {!data ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <>
          <Ionicons name={data.call.type === "video" ? "videocam" : "call"} size={48} color="#fff" />
          <Text style={styles.status}>
            {status === "ringing" ? "Ringing…" : status === "ongoing" ? "Connected" : status}
          </Text>
          {!data.livekitUrl || !data.livekitToken ? (
            <Text style={styles.hint}>
              Ringing/accept/decline/end all work for real over the realtime connection, but no LiveKit server is
              configured in this environment, so audio/video can't transmit yet — and the mobile media SDK also
              needs a native dev build (not Expo Go). Set LIVEKIT_URL/LIVEKIT_API_KEY/LIVEKIT_API_SECRET and build a
              dev client to enable live audio/video here.
            </Text>
          ) : (
            <Text style={styles.hint}>LiveKit is configured, but the in-call media screen needs a native build with @livekit/react-native — not yet wired into this Expo Go–compatible app.</Text>
          )}
        </>
      )}
      <Pressable style={styles.hangup} onPress={hangUp}>
        <Ionicons name="call" size={22} color="#fff" style={{ transform: [{ rotate: "135deg" }] }} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#111827", alignItems: "center", justifyContent: "center", padding: 32, gap: 16 },
  status: { color: "#fff", fontSize: 18, fontWeight: "600" },
  hint: { color: "#9CA3AF", fontSize: 13, textAlign: "center", lineHeight: 18 },
  hangup: { position: "absolute", bottom: 56, width: 64, height: 64, borderRadius: 32, backgroundColor: "#DC2626", alignItems: "center", justifyContent: "center" },
});
