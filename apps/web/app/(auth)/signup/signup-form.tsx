"use client";

import { useActionState } from "react";
import { signUpWithPassword, type ActionState } from "@/lib/auth-actions";
import { Button, Input, PasswordInput } from "@platform/ui";

export function SignupForm() {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(signUpWithPassword, null);

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <div>
        <label htmlFor="fullName" className="text-sm font-medium">
          Full name
        </label>
        <Input id="fullName" name="fullName" required autoComplete="name" className="mt-1.5" />
      </div>
      <div>
        <label htmlFor="username" className="text-sm font-medium">
          Username
        </label>
        <Input id="username" name="username" required pattern="[a-z0-9_]+" className="mt-1.5" />
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <Input id="email" name="email" type="email" required autoComplete="email" className="mt-1.5" />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <PasswordInput
          id="password"
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
          className="mt-1.5"
        />
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
