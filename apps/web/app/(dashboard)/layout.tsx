import { redirect } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { Sidebar } from "./sidebar";
import { IncomingCallListener } from "./incoming-call-listener";
import { MessageNotifier } from "./message-notifier";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await getSupabaseServerClient();
  // Middleware already called auth.getUser() (a network round-trip to
  // Supabase to verify the JWT) for this exact request and redirected
  // unauthenticated requests away before this layout ever runs. Calling
  // getUser() again here was a second redundant network round-trip on every
  // single navigation; getSession() just reads the already-verified session
  // out of the cookie, with no network call.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_url")
    .eq("user_id", user.id)
    .single();

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        user={{
          email: user.email ?? "",
          displayName: profile?.display_name ?? user.email ?? "User",
          avatarUrl: profile?.avatar_url ?? null,
        }}
      />
      <main className="flex-1 overflow-y-auto">{children}</main>
      <IncomingCallListener />
      <MessageNotifier />
    </div>
  );
}
