import { useEffect, useState } from "react";
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "@/lib/use-session";
import { supabase } from "@/lib/supabase";

interface CallRow {
  id: string;
  type: "voice" | "video";
  status: string;
  started_at: string;
}

export default function CallsScreen() {
  const { session } = useSession();
  const [calls, setCalls] = useState<CallRow[] | null>(null);

  useEffect(() => {
    if (!session) return;
    supabase
      .from("call_participants")
      .select("calls(id, type, status, started_at)")
      .eq("user_id", session.userId)
      .order("started_at", { ascending: false, referencedTable: "calls" })
      .then(({ data }) => setCalls((data ?? []).map((r: any) => r.calls).filter(Boolean)));
  }, [session]);

  if (!calls) return <ActivityIndicator style={{ flex: 1 }} />;

  return (
    <View style={styles.container}>
      <FlatList
        data={calls}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No call history</Text>
            <Text style={styles.emptySubtitle}>Start a voice or video call from any chat to see it here.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Ionicons
              name={item.status === "missed" || item.status === "declined" ? "call" : item.type === "video" ? "videocam" : "call"}
              size={20}
              color={item.status === "missed" || item.status === "declined" ? "#DC2626" : "#4661F0"}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.type === "video" ? "Video" : "Voice"} call — {item.status}</Text>
              <Text style={styles.time}>{new Date(item.started_at).toLocaleString()}</Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  name: { fontSize: 15, fontWeight: "500" },
  time: { fontSize: 12, color: "#6b7280" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8, marginTop: 80 },
  emptyTitle: { fontSize: 18, fontWeight: "600" },
  emptySubtitle: { fontSize: 14, color: "#6b7280", textAlign: "center" },
});
