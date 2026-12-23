import { useEffect, useState } from "react";
import { View, Text, TextInput, Pressable, FlatList, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";

interface Contact {
  contact_id: string;
  contact: { username: string; profiles: { display_name: string } | null } | null;
}

export default function ContactsScreen() {
  const { session } = useSession();
  const router = useRouter();
  const [contacts, setContacts] = useState<Contact[] | null>(null);
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);

  function reload() {
    if (!session) return;
    apiFetch<Contact[]>("/contacts", session.accessToken).then(setContacts);
  }

  useEffect(reload, [session]);

  async function addContact() {
    if (!session || !username.trim()) return;
    setBusy(true);
    try {
      await apiFetch("/contacts", session.accessToken, {
        method: "POST",
        body: JSON.stringify({ username: username.trim() }),
      });
      setUsername("");
      reload();
    } finally {
      setBusy(false);
    }
  }

  async function message(contactId: string) {
    if (!session) return;
    const res = await apiFetch<{ conversationId: string }>("/conversations/direct", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ userId: contactId }),
    });
    router.push(`/chat/${res.conversationId}`);
  }

  if (!contacts) return <ActivityIndicator style={{ flex: 1 }} />;

  return (
    <View style={styles.container}>
      <View style={styles.addRow}>
        <TextInput style={styles.input} placeholder="Add by username" value={username} onChangeText={setUsername} autoCapitalize="none" />
        <Pressable style={styles.addButton} onPress={addContact} disabled={busy}>
          <Text style={styles.addButtonText}>Add</Text>
        </Pressable>
      </View>
      <FlatList
        data={contacts}
        keyExtractor={(item) => item.contact_id}
        ListEmptyComponent={<Text style={styles.empty}>No contacts yet. Add one above.</Text>}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => message(item.contact_id)}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(item.contact?.profiles?.display_name ?? item.contact?.username ?? "?").slice(0, 1).toUpperCase()}</Text>
            </View>
            <Text style={styles.name}>{item.contact?.profiles?.display_name ?? item.contact?.username}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  addRow: { flexDirection: "row", gap: 8, padding: 16 },
  input: { flex: 1, borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, paddingHorizontal: 12, height: 44 },
  addButton: { backgroundColor: "#4661F0", borderRadius: 12, paddingHorizontal: 16, justifyContent: "center" },
  addButtonText: { color: "#fff", fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#EEF0FF", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#4661F0", fontWeight: "600" },
  name: { fontSize: 15, fontWeight: "500" },
  empty: { textAlign: "center", marginTop: 40, color: "#6b7280" },
});
