/**
 * Administration portal shell. Full dashboards (user/org management, abuse
 * reports, system health, feature flags, RBAC) ship in Phase 7. Access must
 * be gated by the `super_admin` / `support_agent` roles from
 * organization_members + roles — never by the Supabase service-role key,
 * which this app must never hold client-side.
 */
export default function AdminHome() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-2 p-8 text-center">
      <h1 className="text-2xl font-semibold">Altus Chat Administration</h1>
      <p className="max-w-md text-sm text-current/60">
        Reserved for Phase 7: user/org management, abuse reports, system health, feature flags and RBAC.
        Administrators never get unrestricted access to private or encrypted conversation content.
      </p>
    </main>
  );
}
