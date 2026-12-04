/**
 * Supabase configuration. The URL and the publishable (anon) key are safe in
 * the browser: Row Level Security is what protects the data. The service-role
 * key is read only in lib/supabase/admin.ts, which is server-only.
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);

/** Public URL of a file in the public avatars bucket. */
export function avatarUrl(path: string | null | undefined): string | null {
  if (!path || !supabaseUrl) return null;
  return `${supabaseUrl}/storage/v1/object/public/avatars/${path.split("/").map(encodeURIComponent).join("/")}`;
}
