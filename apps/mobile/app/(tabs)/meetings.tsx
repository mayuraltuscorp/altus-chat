import { useEffect, useState } from "react";
import { View, Text, TextInput, Pressable, FlatList, StyleSheet, ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";

interface Meeting {
  id: string;
  title: string;
  meeting_code: string;
  status: string;
}

export default function MeetingsScreen() {
  const { session } = useSession();
  const router = useRouter();
  const [meetings, setMeetings] = useState<Meeting[] | null>(null);
  const [title, setTitle] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);

  function reload() {
    if (!session) return;
    apiFetch<Meeting[]>("/meetings", session.accessToken).then(setMeetings);
  }

  useEffect(reload, [session]);

  async function createMeeting() {
    if (!session || !title.trim()) return;
    setBusy(true);
    try {
      const meeting = await apiFetch<Meeting>("/meetings", session.accessToken, {
        method: "POST",
        body: JSON.stringify({ title: title.trim() }),
      });
      setTitle("");
      router.push(`/meeting/${meeting.meeting_code}`);
    } finally {
      setBusy(false);
    }
  }

  function join() {
    if (!joinCode.trim()) return;
    router.push(`/meeting/${joinCode.trim()}`);
  }

  if (!meetings) return <ActivityIndicator style={{ flex: 1 }} />;

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <TextInput style={styles.input} placeholder="New meeting title" value={title} onChangeText={setTitle} />
        <Pressable style={styles.button} onPress={createMeeting} disabled={busy}>
          <Text style={styles.buttonText}>Create &amp; start</Text>
        </Pressable>
      </View>
      <View style={styles.form}>
        <TextInput style={styles.input} placeholder="Join with a code (abc-def-ghi)" value={joinCode} onChangeText={setJoinCode} autoCapitalize="none" />
        <Pressable style={[styles.button, styles.secondaryButton]} onPress={join}>
          <Text style={styles.buttonText}>Join</Text>
        </Pressable>
      </View>
      <FlatList
        data={meetings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingTop: 8 }}
        ListEmptyComponent={<Text style={styles.empty}>No meetings scheduled. Create one above.</Text>}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => router.push(`/meeting/${item.meeting_code}`)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.title}</Text>
              <Text style={styles.time}>{item.meeting_code} — {item.status}</Text>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  form: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  input: { flex: 1, borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, paddingHorizontal: 12, height: 44 },
  button: { backgroundColor: "#4661F0", borderRadius: 12, paddingHorizontal: 14, justifyContent: "center" },
  secondaryButton: { backgroundColor: "#6b7280" },
  buttonText: { color: "#fff", fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  name: { fontSize: 15, fontWeight: "500" },
  time: { fontSize: 12, color: "#6b7280" },
  empty: { textAlign: "center", marginTop: 40, color: "#6b7280" },
});
