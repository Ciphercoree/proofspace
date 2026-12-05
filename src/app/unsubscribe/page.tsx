import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { unsubscribeByToken } from "@/lib/notify/unsubscribe";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

/** A button, not an automatic unsubscribe: link scanners open URLs, and shouldn't change settings. */
async function unsubscribe(fd: FormData) {
  "use server";
  const ok = await unsubscribeByToken(String(fd.get("t") ?? ""));
  redirect(ok ? "/unsubscribe?done=1" : "/unsubscribe?done=0");
}

export default function UnsubscribePage({ searchParams }: PageProps<"/unsubscribe">) {
  return (
    <section className="mx-auto max-w-xl px-5 pb-32 pt-40">
      <h1 className="text-4xl font-bold tracking-tight">Email notifications</h1>
      <Suspense fallback={null}>
        <Body searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function Body({ searchParams }: { searchParams: PageProps<"/unsubscribe">["searchParams"] }) {
  const sp = await searchParams;
  if (sp.done === "1") return <p className="mt-6 text-fg-muted">Done. PROOFSPACE won’t email you notifications any more. You’ll still see them in the app, and you can turn emails back on in <Link href="/dashboard/settings#notifications" className="text-volt-bright underline-offset-4 hover:underline">Settings</Link>.</p>;
  if (sp.done === "0") return <p className="mt-6 text-fg-muted">That link wasn’t recognised. You can change your email settings in <Link href="/dashboard/settings#notifications" className="text-volt-bright underline-offset-4 hover:underline">Settings</Link>.</p>;
  const t = typeof sp.t === "string" ? sp.t : "";
  return (
    <form action={unsubscribe} className="mt-6 grid gap-4">
      <input type="hidden" name="t" value={t} />
      <p className="text-fg-muted">Stop all notification emails from PROOFSPACE? Account emails, such as password resets, still arrive.</p>
      <div><button type="submit" className="rounded-full bg-volt px-6 py-3 text-sm font-semibold text-volt-ink">Unsubscribe from all</button></div>
    </form>
  );
}
