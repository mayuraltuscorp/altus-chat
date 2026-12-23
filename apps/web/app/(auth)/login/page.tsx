import Link from "next/link";
import { LoginForm } from "./login-form";
import { signInWithGoogle } from "@/lib/auth-actions";
import { Button } from "@platform/ui";

export default function LoginPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Welcome back</h1>
      <p className="mt-1 text-sm text-current/60">Sign in to continue to Altus Chat.</p>

      <LoginForm />

      <div className="my-6 flex items-center gap-3 text-xs text-current/40">
        <div className="h-px flex-1 bg-current/10" />
        OR
        <div className="h-px flex-1 bg-current/10" />
      </div>

      <form action={signInWithGoogle}>
        <Button type="submit" variant="secondary" className="w-full">
          Continue with Google
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-current/60">
        No account?{" "}
        <Link href="/signup" className="font-medium text-brand-600 hover:underline">
          Sign up
        </Link>
      </p>
    </div>
  );
}
