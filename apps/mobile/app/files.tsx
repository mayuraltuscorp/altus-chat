import { useEffect, useState } from "react";
import { View, Text, FlatList, Pressable, StyleSheet, ActivityIndicator, Linking } from "react-native";
import { Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSession } from "@/lib/use-session";
import { supabase } from "@/lib/supabase";
import { apiFetch } from "@/lib/api-client";

interface FileRow {
  id: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export default function FilesScreen() {
  const { session } = useSession();
  const [files, setFiles] = useState<FileRow[] | null>(null);

  useEffect(() => {
    if (!session) return;
    supabase
      .from("files")
      .select("id, original_name, mime_type, size_bytes, created_at")
      .eq("owner_id", session.userId)
      .order("created_at", { ascending: false })
      .then(({ data }) => setFiles(data ?? []));
  }, [session]);

  async function open(id: string) {
    if (!session) return;
    const { url } = await apiFetch<{ url: string }>(`/files/${id}/download-url`, session.accessToken);
    Linking.openURL(url);
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: "Files" }} />
      {!files ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={files}
          keyExtractor={(f) => f.id}
          contentContainerStyle={{ padding: 16 }}
          ListEmptyComponent={
            <Text style={styles.empty}>No files shared yet. Attach one from a chat's composer to see it here.</Text>
          }
          renderItem={({ item }) => (
            <Pressable style={styles.row} onPress={() => open(item.id)}>
              <Ionicons name="document-outline" size={20} color="#4661F0" />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.original_name}</Text>
                <Text style={styles.meta}>{(item.size_bytes / 1024).toFixed(0)} KB</Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f1f2f6" },
  name: { fontSize: 15, fontWeight: "500" },
  meta: { fontSize: 12, color: "#6b7280" },
  empty: { textAlign: "center", marginTop: 40, color: "#6b7280" },
});
