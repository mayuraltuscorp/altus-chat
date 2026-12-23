"use client";

import { useState } from "react";
import { Button } from "@platform/ui";

export function DangerZone() {
  const [confirming, setConfirming] = useState(false);

  async function handleDelete() {
    // Account deletion must go through the API server, not a client
    // Supabase call, because it needs the service role to cascade-delete
    // storage objects and revoke every session before removing the row.
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/api/v1/users/me`, {
      method: "DELETE",
      credentials: "include",
    });
    if (res.ok) window.location.href = "/login";
  }

  return (
    <div className="mt-4">
      {!confirming ? (
        <Button variant="destructive" onClick={() => setConfirming(true)}>
          Delete account
        </Button>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-current/70">
            This permanently deletes your account, messages and files. This cannot be undone.
          </p>
          <div className="flex gap-2">
            <Button variant="destructive" onClick={handleDelete}>
              Yes, delete my account
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
