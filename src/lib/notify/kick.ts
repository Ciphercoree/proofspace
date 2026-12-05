import "server-only";
import { after } from "next/server";
import { dispatchEmails, emailEnabled } from "./dispatch";

/** After the response is sent, email any notifications the action just created. */
export function kickEmails() {
  if (!emailEnabled()) return;
  after(async () => {
    await dispatchEmails().catch(() => undefined);
  });
}
