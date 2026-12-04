import "server-only";
import { createHash } from "node:crypto";

/**
 * How many times a password appears in known breaches (Have I Been Pwned,
 * k-anonymity: only the first 5 hex chars of the SHA-1 leave the server).
 * Returns null if the service can't be reached: sign-up must not depend on it.
 */
export async function breachCount(password: string): Promise<number | null> {
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (!res.ok) return null;
    for (const line of (await res.text()).split("\n")) {
      const [s, n] = line.trim().split(":");
      if (s === suffix) return Number(n) || 0;
    }
    return 0;
  } catch {
    return null;
  }
}
