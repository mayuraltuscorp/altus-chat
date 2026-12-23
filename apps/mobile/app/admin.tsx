import { useEffect, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "@/lib/use-session";
import { apiFetch, ApiError } from "@/lib/api-client";

interface Stats {
  totalUsers: number;
  totalConversations: number;
  totalMessages: number;
  openReports: number;
}

interface Report {
  id: string;
  reason: string;
  status: string;
  reporter: { username: string } | null;
  target: { username: string } | null;
}

export default function AdminScreen() {
  const { session } = useSession();
  const [stats, setStats] = useState<Stats | null>(null);
  const [reports, setReports] = useState<Report[] | null>(null);
  const [forbidden, setForbidden] = useState(false);

  function reload() {
    if (!session) return;
    apiFetch<Stats>("/admin/stats", session.accessToken)
      .then(setStats)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 403) setForbidden(true);
      });
    apiFetch<Report[]>("/admin/reports?status=open", session.accessToken).then(setReports).catch(() => {});
  }

  useEffect(reload, [session]);

  async function resolve(id: string, status: "resolved" | "dismissed") {
    if (!session) return;
    await apiFetch(`/admin/reports/${id}/resolve`, session.accessToken, { method: "POST", body: JSON.stringify({ status }) });
    reload();
  }

  if (forbidden) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ title: "Admin" }} />
        <View style={styles.centered}>
          <Ionicons name="shield-outline" size={32} color="#9CA3AF" />
          <Text style={styles.hint}>
            Admin access requires the super_admin role via an organization membership — ask whoever owns your org to
            grant it in the organization_members table.
          </Text>
        </View>
      </View>
    );
  }

  if (!stats) return <ActivityIndicator style={{ flex: 1 }} />;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: "Admin" }} />
      <View style={styles.statsGrid}>
        {[
          ["Users", stats.totalUsers],
          ["Conversations", stats.totalConversations],
          ["Messages", stats.totalMessages],
          ["Open reports", stats.openReports],
        ].map(([label, value]) => (
          <View key={label as string} style={styles.statCard}>
            <Text style={styles.statLabel}>{label}</Text>
            <Text style={styles.statValue}>{value}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.sectionTitle}>Open reports</Text>
      <FlatList
        data={reports ?? []}
        keyExtractor={(r) => r.id}
        ListEmptyComponent={<Text style={styles.hint}>No open reports.</Text>}
        renderItem={({ item }) => (
          <View style={styles.reportRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.reason}</Text>
              <Text style={styles.meta}>
                {item.reporter?.username ?? "unknown"} reported {item.target?.username ?? "unknown"}
              </Text>
            </View>
            <Pressable style={styles.smallButton} onPress={() => resolve(item.id, "dismissed")}>
              <Text style={styles.smallButtonText}>Dismiss</Text>
            </Pressable>
            <Pressable style={[styles.smallButton, styles.primaryButton]} onPress={() => resolve(item.id, "resolved")}>
              <Text style={[styles.smallButtonText, styles.primaryButtonText]}>Resolve</Text>
            </Pressable>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statCard: { width: "47%", borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, padding: 12 },
  statLabel: { fontSize: 12, color: "#6b7280" },
  statValue: { fontSize: 22, fontWeight: "700" },
  sectionTitle: { fontSize: 16, fontWeight: "600", marginTop: 20, marginBottom: 8 },
  reportRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#f1f2f6" },
  name: { fontSize: 14, fontWeight: "500" },
  meta: { fontSize: 12, color: "#6b7280" },
  hint: { fontSize: 13, color: "#6b7280", textAlign: "center" },
  smallButton: { paddingHorizontal: 10, height: 32, borderRadius: 8, backgroundColor: "#f1f2f6", alignItems: "center", justifyContent: "center" },
  smallButtonText: { fontSize: 12, fontWeight: "600", color: "#111827" },
  primaryButton: { backgroundColor: "#4661F0" },
  primaryButtonText: { color: "#fff" },
});
