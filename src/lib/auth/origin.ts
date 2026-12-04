import "server-only";
import { headers } from "next/headers";
import { site } from "@/lib/site";

/** Absolute origin for links in auth emails. Prefers the configured site URL. */
export async function appOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return site.url.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
