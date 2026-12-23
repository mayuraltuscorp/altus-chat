import { useEffect, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { getRealtimeSocket } from "@/lib/realtime";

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

  function reload() {
    if (!session) return;
    apiFetch<ConversationRow[]>("/conversations", session.accessToken).then(setRows);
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
      <FlatList
        data={rows}
        keyExtractor={(item) => item.conversation.id}
        ListEmptyComponent={<Text style={styles.empty}>No conversations yet. Message a contact to start one.</Text>}
        renderItem={({ item }) => {
          const c = item.conversation;
          const other = c.members.find((m) => m.user_id !== session?.userId);
          const title = c.title ?? other?.users?.profiles?.display_name ?? other?.users?.username ?? "Conversation";
          return (
            <Pressable style={styles.row} onPress={() => router.push(`/chat/${c.id}`)}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{title.slice(0, 1).toUpperCase()}</Text>
              </View>
              <Text style={styles.name}>{title}</Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#EEF0FF", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#4661F0", fontWeight: "600" },
  name: { fontSize: 15, fontWeight: "500" },
  empty: { textAlign: "center", marginTop: 40, color: "#6b7280" },
});
