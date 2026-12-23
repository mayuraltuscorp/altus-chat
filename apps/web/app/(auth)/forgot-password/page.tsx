"use client";

import { useState } from "react";
import { getSupabaseBrowserClient } from "@platform/auth/browser";
import { Button, Input } from "@platform/ui";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(formData: FormData) {
    setError(null);
    const email = String(formData.get("email") ?? "");
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/settings/security`,
    });
    if (error) setError(error.message);
    else setSent(true);
  }

  if (sent) {
    return <p className="text-sm text-current/70">Check your email for a password reset link.</p>;
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Reset your password</h1>
      <form action={handleSubmit} className="mt-6 space-y-4">
        <Input name="email" type="email" required placeholder="you@example.com" />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" className="w-full">
          Send reset link
        </Button>
      </form>
    </div>
  );
}
