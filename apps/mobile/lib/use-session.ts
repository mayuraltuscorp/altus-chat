import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export interface ClientSession {
  userId: string;
  accessToken: string;
}

export function useSession() {
  const [session, setSession] = useState<ClientSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setSession({ userId: data.session.user.id, accessToken: data.session.access_token });
      setLoading(false);
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession ? { userId: newSession.user.id, accessToken: newSession.access_token } : null);
    });
    return () => subscription.subscription.unsubscribe();
  }, []);

  return { session, loading };
}
