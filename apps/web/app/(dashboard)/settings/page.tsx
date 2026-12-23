import { getSupabaseServerClient } from "@/lib/supabase/server";
import { Card } from "@platform/ui";
import { ProfileForm } from "./profile-form";
import { DangerZone } from "./danger-zone";

export default async function SettingsPage() {
  const supabase = await getSupabaseServerClient();
  // Middleware already verified the session (auth.getUser()) for this
  // request; getSession() reads it back out of the cookie with no extra
  // network round-trip to Supabase.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;

  const [{ data: profile }, { data: settings }, { data: sessions }] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", user?.id ?? "").single(),
    supabase.from("user_settings").select("*").eq("user_id", user?.id ?? "").single(),
    supabase.from("sessions").select("id, created_at, expires_at, revoked_at").eq("user_id", user?.id ?? ""),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-8">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <Card className="p-6">
        <h2 className="font-semibold">Profile</h2>
        <ProfileForm
          displayName={profile?.display_name ?? ""}
          bio={profile?.bio ?? ""}
          statusMessage={profile?.status_message ?? ""}
          lastSeenVisibility={profile?.last_seen_visibility ?? "contacts"}
        />
      </Card>

      <Card className="p-6">
        <h2 className="font-semibold">Security</h2>
        <p className="mt-1 text-sm text-current/60">
          Two-factor authentication: {settings?.two_factor_enabled ? "Enabled" : "Disabled"}
        </p>
        <p className="mt-3 text-sm font-medium">Active sessions</p>
        <ul className="mt-2 space-y-1 text-sm text-current/60">
          {(sessions ?? []).map((s) => (
            <li key={s.id}>
              Started {new Date(s.created_at).toLocaleString()} — {s.revoked_at ? "revoked" : "active"}
            </li>
          ))}
          {(!sessions || sessions.length === 0) && <li>No other sessions recorded yet.</li>}
        </ul>
      </Card>

      <Card className="border-red-200 p-6 dark:border-red-900/40">
        <h2 className="font-semibold text-red-600">Danger zone</h2>
        <DangerZone />
      </Card>
    </div>
  );
}
