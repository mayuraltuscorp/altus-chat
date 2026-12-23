"use client";

import { useState, useTransition } from "react";
import { getSupabaseBrowserClient } from "@platform/auth/browser";
import { Button, Input } from "@platform/ui";

export function ProfileForm({
  displayName,
  bio,
  statusMessage,
  lastSeenVisibility,
}: {
  displayName: string;
  bio: string;
  statusMessage: string;
  lastSeenVisibility: string;
}) {
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const supabase = getSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: String(formData.get("displayName") ?? ""),
          bio: String(formData.get("bio") ?? ""),
          status_message: String(formData.get("statusMessage") ?? ""),
          last_seen_visibility: String(formData.get("lastSeenVisibility") ?? "contacts"),
        })
        .eq("user_id", user.id);

      if (error) setError(error.message);
      else setSaved(true);
    });
  }

  return (
    <form action={handleSubmit} className="mt-4 space-y-4">
      <div>
        <label className="text-sm font-medium" htmlFor="displayName">
          Display name
        </label>
        <Input id="displayName" name="displayName" defaultValue={displayName} className="mt-1.5" />
      </div>
      <div>
        <label className="text-sm font-medium" htmlFor="statusMessage">
          Status
        </label>
        <Input id="statusMessage" name="statusMessage" defaultValue={statusMessage} className="mt-1.5" />
      </div>
      <div>
        <label className="text-sm font-medium" htmlFor="bio">
          Bio
        </label>
        <Input id="bio" name="bio" defaultValue={bio} className="mt-1.5" />
      </div>
      <div>
        <label className="text-sm font-medium" htmlFor="lastSeenVisibility">
          Last seen visibility
        </label>
        <select
          id="lastSeenVisibility"
          name="lastSeenVisibility"
          defaultValue={lastSeenVisibility}
          className="mt-1.5 h-10 w-full rounded-xl border border-black/10 bg-transparent px-3 text-sm dark:border-white/10"
        >
          <option value="everyone">Everyone</option>
          <option value="contacts">Contacts only</option>
          <option value="nobody">Nobody</option>
        </select>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-600">Saved.</p>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}
