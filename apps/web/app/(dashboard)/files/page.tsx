"use client";

import { useEffect, useState } from "react";
import { File as FileIcon, Folder } from "lucide-react";
import { useSession } from "@/lib/use-session";
import { getSupabaseBrowserClient } from "@platform/auth/browser";
import { apiFetch } from "@/lib/api-client";
import { Card } from "@platform/ui";
import { EmptyState } from "../empty-state";

interface FileRow {
  id: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export default function FilesPage() {
  const { session } = useSession();
  const [files, setFiles] = useState<FileRow[] | null>(null);

  useEffect(() => {
    if (!session) return;
    const supabase = getSupabaseBrowserClient();
    supabase
      .from("files")
      .select("id, original_name, mime_type, size_bytes, created_at")
      .eq("owner_id", session.userId)
      .order("created_at", { ascending: false })
      .then(({ data }) => setFiles(data ?? []));
  }, [session]);

  async function open(id: string) {
    if (!session) return;
    const { url } = await apiFetch<{ url: string }>(`/files/${id}/download-url`, session.accessToken);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (!files) return <div className="p-8 text-sm text-current/50">Loading…</div>;

  if (files.length === 0) {
    return (
      <EmptyState
        icon={Folder}
        title="No files shared yet"
        description="Files you send or receive in chats will show up here. Attach one from the composer in any conversation."
      />
    );
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Files</h1>
      <div className="mt-6 grid gap-3">
        {files.map((f) => (
          <Card key={f.id} className="flex items-center justify-between p-4">
            <button onClick={() => open(f.id)} className="flex items-center gap-3 text-left">
              <FileIcon size={18} />
              <div>
                <p className="text-sm font-medium">{f.original_name}</p>
                <p className="text-xs text-current/50">{(f.size_bytes / 1024).toFixed(0)} KB</p>
              </div>
            </button>
            <span className="text-xs text-current/50">{new Date(f.created_at).toLocaleDateString()}</span>
          </Card>
        ))}
      </div>
    </div>
  );
}
