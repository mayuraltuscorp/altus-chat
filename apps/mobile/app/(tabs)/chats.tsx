import { useEffect, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet, ActivityIndicator, RefreshControl } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { getRealtimeSocket } from "@/lib/realtime";

function timeAgo(iso: string | null) {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString();
}

interface ConversationRow {
  conversation: {
    id: string;
    type: "direct" | "group";
    title: string | null;
    last_message_at: string | null;
    members: { user_id: string; users: { username: string; profiles: { display_name: string } | null } | null }[];
  };
}

export default function ChatsScreen() {
  const { session } = useSession();
  const router = useRouter();
  const [rows, setRows] = useState<ConversationRow[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  function reload() {
    if (!session) return;
    apiFetch<ConversationRow[]>("/conversations", session.accessToken).then(setRows);
  }

  async function onRefresh() {
    setRefreshing(true);
    await apiFetch<ConversationRow[]>("/conversations", session!.accessToken).then(setRows);
    setRefreshing(false);
  }

  useEffect(reload, [session]);

  useEffect(() => {
    if (!session) return;
    const socket = getRealtimeSocket(process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:4000", session.accessToken);
    const onNewMessage = () => reload();
    socket.on("message:new", onNewMessage);
    return () => {
      socket.off("message:new", onNewMessage);
    };
  }, [session]);

  if (!rows) return <ActivityIndicator style={{ flex: 1 }} />;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Chats</Text>
        <Pressable style={styles.newChatButton} onPress={() => router.push("/contacts")} hitSlop={8}>
          <Ionicons name="create-outline" size={22} color="#4661F0" />
        </Pressable>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.conversation.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4661F0" />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="chatbubbles-outline" size={48} color="#C7CBF5" />
            <Text style={styles.emptyTitle}>No conversations yet</Text>
            <Text style={styles.empty}>Start a chat with one of your contacts.</Text>
            <Pressable style={styles.emptyButton} onPress={() => router.push("/contacts")}>
              <Text style={styles.emptyButtonText}>Message a contact</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => {
          const c = item.conversation;
          const other = c.members.find((m) => m.user_id !== session?.userId);
          const title = c.title ?? other?.users?.profiles?.display_name ?? other?.users?.username ?? "Conversation";
          return (
            <Pressable style={styles.row} onPress={() => router.push(`/chat/${c.id}`)}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{title.slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={styles.rowBody}>
                <Text style={styles.name}>{title}</Text>
                <Text style={styles.subtitle}>{c.type === "group" ? `${c.members.length} members` : "Tap to open"}</Text>
              </View>
              {c.last_message_at && <Text style={styles.time}>{timeAgo(c.last_message_at)}</Text>}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerTitle: { fontSize: 24, fontWeight: "700" },
  newChatButton: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "#EEF0FF" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  rowBody: { flex: 1 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#EEF0FF", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#4661F0", fontWeight: "600", fontSize: 16 },
  name: { fontSize: 15, fontWeight: "600" },
  subtitle: { fontSize: 12, color: "#9CA3AF", marginTop: 2 },
  time: { fontSize: 11, color: "#9CA3AF" },
  emptyState: { alignItems: "center", marginTop: 72, paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: "600", marginTop: 8 },
  empty: { textAlign: "center", color: "#6b7280" },
  emptyButton: { marginTop: 12, backgroundColor: "#4661F0", borderRadius: 10, paddingHorizontal: 20, paddingVertical: 10 },
  emptyButtonText: { color: "#fff", fontWeight: "600" },
});
