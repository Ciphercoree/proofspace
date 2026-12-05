import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { supabaseKey, supabaseUrl } from "./env";

/**
 * A Supabase client bound to the current request's cookies, acting as the
 * signed-in user (RLS applies). Create a new one per request.
 */
export async function createClient() {
  const store = await cookies();
  // supabase-js reads the clock (Date.now) when it loads the session. io() tells
  // Next.js that request-time work follows, so it never runs during a prerender.
  await io();
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The proxy refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}

/** An anonymous client with no cookies, for public, cacheable reads. */
export function createPublicClient() {
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: { getAll: () => [], setAll: () => {} },
  });
}
