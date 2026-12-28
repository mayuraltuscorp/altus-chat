import { useEffect, useState } from "react";
import { View } from "react-native";
import { Slot, useRouter, useSegments } from "expo-router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { IncomingCallListener } from "@/components/incoming-call-listener";
import { MessageNotifier } from "@/components/message-notifier";
import { configureNotifications } from "@/lib/notify";
import { registerForPushNotifications } from "@/lib/push";

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [loaded, setLoaded] = useState(false);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    configureNotifications().catch(() => {});
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoaded(true);
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => subscription.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    registerForPushNotifications(session.access_token).catch(() => {});
  }, [session]);

  useEffect(() => {
    if (!loaded) return;
    const inAuthGroup = segments[0] === "(auth)";

    if (!session && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (session && inAuthGroup) {
      router.replace("/(tabs)/chats");
    }
  }, [session, loaded, segments, router]);

  if (!loaded) return null;

  return (
    <View style={{ flex: 1 }}>
      <Slot />
      {session && <IncomingCallListener />}
      {session && <MessageNotifier />}
    </View>
  );
}
