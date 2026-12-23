import { useEffect, useState } from "react";
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";

interface JoinResult {
  meeting: { id: string; title: string; host_id: string };
  livekitUrl: string | null;
  livekitToken: string | null;
}

export default function MeetingRoomScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session } = useSession();
  const router = useRouter();
  const [data, setData] = useState<JoinResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session || !code) return;
    apiFetch<JoinResult>(`/meetings/${code}/join`, session.accessToken, { method: "POST", body: JSON.stringify({}) })
      .then(setData)
      .catch((e) => setError(e.message ?? "Could not join this meeting"));
  }, [session, code]);

  function leave() {
    router.back();
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: "Meeting" }} />
      {error ? (
        <>
          <Text style={styles.hint}>{error}</Text>
          <Pressable style={styles.leaveButton} onPress={leave}>
            <Text style={styles.leaveText}>Back to meetings</Text>
          </Pressable>
        </>
      ) : !data ? (
        <ActivityIndicator />
      ) : (
        <>
          <Ionicons name="videocam" size={48} color="#111827" />
          <Text style={styles.title}>{data.meeting.title}</Text>
          {!data.livekitUrl || !data.livekitToken ? (
            <Text style={styles.hint}>
              You're in the meeting for real — joining, host/participant state and the room code all work — but no
              LiveKit server is configured in this environment, and a native dev build with @livekit/react-native
              is needed for the mobile video surface. Set LIVEKIT_URL/LIVEKIT_API_KEY/LIVEKIT_API_SECRET and build a
              dev client to see live video here.
            </Text>
          ) : (
            <Text style={styles.hint}>LiveKit is configured; the native video surface still needs a dev build.</Text>
          )}
          <Pressable style={styles.leaveButton} onPress={leave}>
            <Text style={styles.leaveText}>Leave</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 },
  title: { fontSize: 18, fontWeight: "600" },
  hint: { color: "#6b7280", fontSize: 13, textAlign: "center", lineHeight: 18 },
  leaveButton: { height: 44, paddingHorizontal: 24, borderRadius: 12, backgroundColor: "#4661F0", alignItems: "center", justifyContent: "center" },
  leaveText: { color: "#fff", fontWeight: "600" },
});
