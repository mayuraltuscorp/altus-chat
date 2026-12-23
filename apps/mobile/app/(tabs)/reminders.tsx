import { useEffect, useState } from "react";
import { View, Text, TextInput, Pressable, FlatList, StyleSheet, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";

interface Reminder {
  id: string;
  title: string;
  due_at: string;
  status: string;
}

export default function RemindersScreen() {
  const { session } = useSession();
  const [reminders, setReminders] = useState<Reminder[] | null>(null);
  const [title, setTitle] = useState("");
  const [minutesFromNow, setMinutesFromNow] = useState("60");

  function reload() {
    if (!session) return;
    apiFetch<Reminder[]>("/reminders", session.accessToken).then(setReminders);
  }

  useEffect(reload, [session]);

  async function addReminder() {
    if (!session || !title.trim()) return;
    const minutes = Number(minutesFromNow) || 60;
    const dueAt = new Date(Date.now() + minutes * 60 * 1000).toISOString();
    await apiFetch("/reminders", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ title: title.trim(), dueAt }),
    });
    setTitle("");
    reload();
  }

  async function complete(id: string) {
    if (!session) return;
    await apiFetch(`/reminders/${id}/complete`, session.accessToken, { method: "POST" });
    reload();
  }

  async function remove(id: string) {
    if (!session) return;
    await apiFetch(`/reminders/${id}`, session.accessToken, { method: "DELETE" });
    reload();
  }

  if (!reminders) return <ActivityIndicator style={{ flex: 1 }} />;

  return (
    <View style={styles.container}>
      <FlatList
        data={reminders}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={<Text style={styles.empty}>No reminders yet. Add one below.</Text>}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Pressable onPress={() => complete(item.id)} disabled={item.status === "completed"}>
              <Ionicons
                name={item.status === "completed" ? "checkmark-circle" : "ellipse-outline"}
                size={22}
                color={item.status === "completed" ? "#16A34A" : "#9CA3AF"}
              />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, item.status === "completed" && styles.titleDone]}>{item.title}</Text>
              <Text style={styles.time}>{new Date(item.due_at).toLocaleString()}</Text>
            </View>
            <Pressable onPress={() => remove(item.id)}>
              <Ionicons name="trash-outline" size={18} color="#DC2626" />
            </Pressable>
          </View>
        )}
      />
      <View style={styles.form}>
        <TextInput style={[styles.input, { flex: 1 }]} placeholder="Remind me to…" value={title} onChangeText={setTitle} />
        <TextInput style={styles.minutesInput} placeholder="60" value={minutesFromNow} onChangeText={setMinutesFromNow} keyboardType="number-pad" />
        <Text style={styles.minutesLabel}>min</Text>
        <Pressable style={styles.addButton} onPress={addReminder}>
          <Ionicons name="add" size={22} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#f1f2f6" },
  title: { fontSize: 15, fontWeight: "500" },
  titleDone: { textDecorationLine: "line-through", color: "#9CA3AF" },
  time: { fontSize: 12, color: "#6b7280" },
  empty: { textAlign: "center", marginTop: 40, color: "#6b7280" },
  form: { flexDirection: "row", alignItems: "center", gap: 8, padding: 16, borderTopWidth: 1, borderTopColor: "#e5e7eb" },
  input: { borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, paddingHorizontal: 12, height: 44 },
  minutesInput: { width: 50, borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, paddingHorizontal: 8, height: 44, textAlign: "center" },
  minutesLabel: { fontSize: 12, color: "#6b7280" },
  addButton: { width: 44, height: 44, borderRadius: 12, backgroundColor: "#4661F0", alignItems: "center", justifyContent: "center" },
});
