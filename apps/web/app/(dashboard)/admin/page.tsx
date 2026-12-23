"use client";

import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { useSession } from "@/lib/use-session";
import { apiFetch, ApiError } from "@/lib/api-client";
import { Button, Card } from "@platform/ui";

interface Stats {
  totalUsers: number;
  totalConversations: number;
  totalMessages: number;
  openReports: number;
}

interface Report {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  reporter: { username: string } | null;
  target: { username: string } | null;
}

export default function AdminPage() {
  const { session } = useSession();
  const [stats, setStats] = useState<Stats | null>(null);
  const [reports, setReports] = useState<Report[] | null>(null);
  const [forbidden, setForbidden] = useState(false);

  function reload() {
    if (!session) return;
    apiFetch<Stats>("/admin/stats", session.accessToken)
      .then(setStats)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 403) setForbidden(true);
      });
    apiFetch<Report[]>("/admin/reports?status=open", session.accessToken).then(setReports).catch(() => {});
  }

  useEffect(reload, [session]);

  async function resolve(id: string, status: "resolved" | "dismissed") {
    if (!session) return;
    await apiFetch(`/admin/reports/${id}/resolve`, session.accessToken, {
      method: "POST",
      body: JSON.stringify({ status }),
    });
    reload();
  }

  if (forbidden) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
        <ShieldAlert size={32} className="text-current/40" />
        <p className="text-sm text-current/60">
          Admin access requires the <code>super_admin</code> role via an organization membership — ask whoever
          owns your org to grant it in the <code>organization_members</code> table.
        </p>
      </div>
    );
  }

  if (!stats) return <div className="p-8 text-sm text-current/50">Loading…</div>;

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Admin</h1>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ["Users", stats.totalUsers],
          ["Conversations", stats.totalConversations],
          ["Messages", stats.totalMessages],
          ["Open reports", stats.openReports],
        ].map(([label, value]) => (
          <Card key={label as string} className="p-4">
            <p className="text-xs text-current/50">{label}</p>
            <p className="text-2xl font-semibold">{value}</p>
          </Card>
        ))}
      </div>

      <h2 className="mt-8 text-lg font-medium">Open reports</h2>
      <div className="mt-3 grid gap-3">
        {(reports ?? []).length === 0 && <p className="text-sm text-current/50">No open reports.</p>}
        {(reports ?? []).map((r) => (
          <Card key={r.id} className="flex items-center justify-between p-4">
            <div>
              <p className="text-sm font-medium">{r.reason}</p>
              <p className="text-xs text-current/50">
                {r.reporter?.username ?? "unknown"} reported {r.target?.username ?? "unknown"}
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => resolve(r.id, "dismissed")}>
                Dismiss
              </Button>
              <Button size="sm" onClick={() => resolve(r.id, "resolved")}>
                Resolve
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
