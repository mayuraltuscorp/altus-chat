import { useEffect, useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";

export default function ProfileScreen() {
  const [email, setEmail] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{email ?? "Loading…"}</Text>

      <View style={styles.menu}>
        <Pressable style={styles.menuRow} onPress={() => router.push("/contacts")}>
          <Ionicons name="people-outline" size={20} color="#111827" />
          <Text style={styles.menuText}>Contacts</Text>
          <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
        </Pressable>
        <Pressable style={styles.menuRow} onPress={() => router.push("/meetings")}>
          <Ionicons name="videocam-outline" size={20} color="#111827" />
          <Text style={styles.menuText}>Meetings</Text>
          <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
        </Pressable>
        <Pressable style={styles.menuRow} onPress={() => router.push("/reminders")}>
          <Ionicons name="alarm-outline" size={20} color="#111827" />
          <Text style={styles.menuText}>Reminders</Text>
          <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
        </Pressable>
        <Pressable style={styles.menuRow} onPress={() => router.push("/files")}>
          <Ionicons name="folder-outline" size={20} color="#111827" />
          <Text style={styles.menuText}>Files</Text>
          <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
        </Pressable>
        <Pressable style={styles.menuRow} onPress={() => router.push("/admin")}>
          <Ionicons name="shield-outline" size={20} color="#111827" />
          <Text style={styles.menuText}>Admin</Text>
          <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
        </Pressable>
      </View>

      <Pressable style={styles.button} onPress={() => supabase.auth.signOut()}>
        <Text style={styles.buttonText}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", padding: 24, gap: 24, paddingTop: 64 },
  title: { fontSize: 16, fontWeight: "500" },
  menu: { width: "100%", borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 12 },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#f1f2f6" },
  menuText: { flex: 1, fontSize: 15, fontWeight: "500" },
  button: { height: 44, paddingHorizontal: 20, borderRadius: 12, backgroundColor: "#DC2626", alignItems: "center", justifyContent: "center" },
  buttonText: { color: "#fff", fontWeight: "600" },
});
