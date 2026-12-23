import { useEffect, useMemo, useState } from "react";
import { View, Text, TextInput, Pressable, FlatList, StyleSheet, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "@/lib/use-session";
import { apiFetch } from "@/lib/api-client";

interface CalendarEvent {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function endOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
}

export default function CalendarScreen() {
  const { session } = useSession();
  const [day, setDay] = useState(() => new Date());
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("09:00");

  function reload() {
    if (!session) return;
    apiFetch<CalendarEvent[]>(
      `/calendar/events?from=${startOfDay(day).toISOString()}&to=${endOfDay(day).toISOString()}`,
      session.accessToken
    ).then(setEvents);
  }

  useEffect(reload, [session, day]);

  const dayLabel = useMemo(
    () => day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }),
    [day]
  );

  async function addEvent() {
    if (!session || !title.trim()) return;
    const starts = new Date(day);
    const [h, m] = time.split(":").map(Number);
    starts.setHours(h || 0, m || 0, 0, 0);
    const ends = new Date(starts.getTime() + 60 * 60 * 1000);
    await apiFetch("/calendar/events", session.accessToken, {
      method: "POST",
      body: JSON.stringify({ title: title.trim(), startsAt: starts.toISOString(), endsAt: ends.toISOString() }),
    });
    setTitle("");
    reload();
  }

  async function removeEvent(id: string) {
    if (!session) return;
    await apiFetch(`/calendar/events/${id}`, session.accessToken, { method: "DELETE" });
    reload();
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => setDay(new Date(day.getTime() - 86400000))}>
          <Ionicons name="chevron-back" size={22} />
        </Pressable>
        <Text style={styles.headerTitle}>{dayLabel}</Text>
        <Pressable onPress={() => setDay(new Date(day.getTime() + 86400000))}>
          <Ionicons name="chevron-forward" size={22} />
        </Pressable>
      </View>

      {!events ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(e) => e.id}
          contentContainerStyle={{ paddingHorizontal: 16 }}
          ListEmptyComponent={<Text style={styles.empty}>No events on this day.</Text>}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.eventTitle}>{item.title}</Text>
                <Text style={styles.time}>{new Date(item.starts_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Text>
              </View>
              <Pressable onPress={() => removeEvent(item.id)}>
                <Ionicons name="trash-outline" size={18} color="#DC2626" />
              </Pressable>
            </View>
          )}
        />
      )}

      <View style={styles.form}>
        <TextInput style={[styles.input, { flex: 1 }]} placeholder="Event title" value={title} onChangeText={setTitle} />
        <TextInput style={styles.timeInput} placeholder="09:00" value={time} onChangeText={setTime} />
        <Pressable style={styles.addButton} onPress={addEvent}>
          <Ionicons name="add" size={22} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  headerTitle: { fontSize: 16, fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f1f2f6" },
  eventTitle: { fontSize: 15, fontWeight: "500" },
  time: { fontSize: 12, color: "#6b7280" },
  empty: { textAlign: "center", marginTop: 40, color: "#6b7280" },
  form: { flexDirection: "row", gap: 8, padding: 16, borderTopWidth: 1, borderTopColor: "#e5e7eb" },
  input: { borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, paddingHorizontal: 12, height: 44 },
  timeInput: { width: 70, borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12, paddingHorizontal: 8, height: 44, textAlign: "center" },
  addButton: { width: 44, height: 44, borderRadius: 12, backgroundColor: "#4661F0", alignItems: "center", justifyContent: "center" },
});
