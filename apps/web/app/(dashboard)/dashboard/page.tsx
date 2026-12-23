import { getSupabaseServerClient } from "@/lib/supabase/server";
import { Card } from "@platform/ui";
import { MessageCircle, Phone, Video, Bell } from "lucide-react";

export default async function DashboardPage() {
  const supabase = await getSupabaseServerClient();
  // Middleware already verified the session (auth.getUser()) for this
  // request; getSession() reads it back out of the cookie with no extra
  // network round-trip to Supabase.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const user = session?.user;

  const [{ count: unreadCount }, { count: reminderCount }] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    supabase
      .from("reminders")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .eq("owner_id", user?.id ?? ""),
  ]);

  const stats = [
    { label: "Unread notifications", value: unreadCount ?? 0, icon: MessageCircle },
    { label: "Pending reminders", value: reminderCount ?? 0, icon: Bell },
    { label: "Calls today", value: 0, icon: Phone },
    { label: "Meetings today", value: 0, icon: Video },
  ];

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Overview</h1>
      <p className="mt-1 text-sm text-current/60">A snapshot of your workspace.</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <Card key={label} className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-current/60">{label}</span>
              <Icon size={18} className="text-brand-600" />
            </div>
            <p className="mt-3 text-3xl font-semibold">{value}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
