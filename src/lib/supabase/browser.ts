"use client";

import { createBrowserClient } from "@supabase/ssr";
import { supabaseKey, supabaseUrl } from "./env";

/** Browser client acting as the signed-in user. Used for direct-to-storage uploads. */
export function createClient() {
  return createBrowserClient(supabaseUrl, supabaseKey);
}
