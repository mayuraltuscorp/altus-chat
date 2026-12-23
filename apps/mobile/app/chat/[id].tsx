import { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";
import { getRealtimeSocket } from "@/lib/realtime";

interface Message {
  id: string;
  sender_id: string;
  body: string | null;
  idempotency_key?: string;
  created_at: string;
  pending?: boolean;
}

interface ConversationDetail {
  id: string;
  title: string | null;
  members: { user_id: string; users: { username: string; profiles: { display_name: string } | null } | null }[];
}

export default function ChatDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useSession();
  const router = useRouter();
  const [conversation, setConversation] = useState<ConversationDetail | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (!session || !id) return;
    apiFetch<ConversationDetail>(`/conversations/${id}`, session.accessToken).then(setConversation);
    apiFetch<{ messages: Message[] }>(`/conversations/${id}/messages`, session.accessToken).then((res) =>
      setMessages(res.messages)
    );

    const socket = getRealtimeSocket(process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:4000", session.accessToken);
    const onNewMessage = (message: Message & { conversation_id: string }) => {
      if (message.conversation_id !== id) return;
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === message.id || (m.pending && m.idempotency_key === message.idempotency_key));
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = message;
          return next;
        }
        return [...prev, message];
      });
    };
    socket.on("message:new", onNewMessage);
    return () => {
      socket.off("message:new", onNewMessage);
    };
  }, [session, id]);

  const markRead = useCallback(() => {
    if (!session || !id || messages.length === 0) return;
    const last = messages[messages.length - 1];
    if (last.sender_id === session.userId) return;
    apiFetch(`/conversations/${id}/read`, session.accessToken, {
      method: "POST",
      body: JSON.stringify({ upToMessageId: last.id }),
    }).catch(() => {});
  }, [session, id, messages]);

  useEffect(markRead, [markRead]);

  async function send() {
    if (!session || !id || !draft.trim()) return;
    const body = draft.trim();
    const idempotencyKey = Math.random().toString(36).slice(2);
    setDraft("");
    setMessages((prev) => [
      ...prev,
      { id: `pending-${idempotencyKey}`, sender_id: session.userId, body, idempotency_key: idempotencyKey, created_at: new Date().toISOString(), pending: true },
    ]);
    await apiFetch(`/conversations/${id}/messages`, session.accessToken, {
      method: "POST",
      body: JSON.stringify({ body, idempotencyKey }),
    });
  }

  const title = conversation?.title ?? conversation?.members.find((m) => m.user_id !== session?.userId)?.users?.profiles?.display_name ?? "Chat";

  async function startCall(type: "voice" | "video") {
    if (!session || !id) return;
    const call = await apiFetch<{ id: string }>("/calls", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ conversationId: id, type }),
    });
    router.push(`/call/${call.id}`);
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen
        options={{
          title,
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: 16 }}>
              <Pressable onPress={() => startCall("voice")}>
                <Ionicons name="call-outline" size={22} color="#4661F0" />
              </Pressable>
              <Pressable onPress={() => startCall("video")}>
                <Ionicons name="videocam-outline" size={22} color="#4661F0" />
              </Pressable>
            </View>
          ),
        }}
      />
      {!conversation ? (
        <ActivityIndicator style={{ flex: 1 }} />
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => {
            const isOwn = item.sender_id === session?.userId;
            return (
              <View style={[styles.bubble, isOwn ? styles.bubbleOwn : styles.bubbleOther, item.pending && { opacity: 0.6 }]}>
                <Text style={isOwn ? styles.bubbleTextOwn : styles.bubbleText}>{item.body}</Text>
              </View>
            );
          }}
        />
      )}
      <View style={styles.composer}>
        <TextInput style={styles.input} placeholder="Type a message…" value={draft} onChangeText={setDraft} onSubmitEditing={send} />
        <Pressable style={styles.sendButton} onPress={send}>
          <Text style={styles.sendButtonText}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  bubble: { maxWidth: "75%", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  bubbleOwn: { backgroundColor: "#4661F0", alignSelf: "flex-end" },
  bubbleOther: { backgroundColor: "#F1F2F6", alignSelf: "flex-start" },
  bubbleText: { color: "#111827" },
  bubbleTextOwn: { color: "#fff" },
  composer: { flexDirection: "row", gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: "#e5e7eb" },
  input: { flex: 1, borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 20, paddingHorizontal: 14, height: 44 },
  sendButton: { backgroundColor: "#4661F0", borderRadius: 20, paddingHorizontal: 16, justifyContent: "center" },
  sendButtonText: { color: "#fff", fontWeight: "600" },
});
