"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@platform/auth/browser";

export interface ClientSession {
  userId: string;
  accessToken: string;
}

/** The current user's id + access token, kept fresh across token refresh. */
export function useSession() {
  const [session, setSession] = useState<ClientSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setSession({ userId: data.session.user.id, accessToken: data.session.access_token });
      }
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession ? { userId: newSession.user.id, accessToken: newSession.access_token } : null);
    });

    return () => subscription.unsubscribe();
  }, []);

  return { session, loading };
}
