import { unsubscribeByToken } from "@/lib/notify/unsubscribe";

/** RFC 8058 one-click unsubscribe, used by mail apps' built-in "Unsubscribe" button. */
export async function POST(req: Request) {
  const ok = await unsubscribeByToken(new URL(req.url).searchParams.get("t"));
  return new Response(ok ? "Unsubscribed." : "Link not recognised.", { status: ok ? 200 : 400 });
}
