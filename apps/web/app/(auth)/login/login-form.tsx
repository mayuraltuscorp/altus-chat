"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signInWithPassword, type ActionState } from "@/lib/auth-actions";
import { Button, Input, PasswordInput } from "@platform/ui";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(signInWithPassword, null);

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <Input id="email" name="email" type="email" required autoComplete="email" className="mt-1.5" />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="text-sm font-medium">
            Password
          </label>
          <Link href="/forgot-password" className="text-xs text-brand-600 hover:underline">
            Forgot?
          </Link>
        </div>
        <PasswordInput
          id="password"
          name="password"
          required
          autoComplete="current-password"
          className="mt-1.5"
        />
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
