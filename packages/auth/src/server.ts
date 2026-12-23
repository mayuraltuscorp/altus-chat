import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";

/**
 * Supabase client for Server Components, Route Handlers and Server Actions.
 * Pass the cookies() store from `next/headers` as `cookieMethods` so the
 * session survives SSR without ever shipping the service-role key to a
 * page.
 */
export function getSupabaseServerClient(cookieMethods: CookieMethodsServer) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: cookieMethods }
  );
}
