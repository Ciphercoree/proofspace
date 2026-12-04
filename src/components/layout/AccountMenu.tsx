import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { getProfile, getUser } from "@/lib/auth/dal";
import { avatarUrl, supabaseConfigured } from "@/lib/supabase/env";
import { AccountDropdown } from "./AccountDropdown";

/** Header actions. Reads the session, so it renders inside a Suspense boundary. */
export async function AccountMenu() {
  const user = supabaseConfigured ? await getUser() : null;

  if (!user) {
    return (
      <>
        {supabaseConfigured && (
          <Link href="/login" className="hidden rounded-full px-4 py-2 text-sm text-fg-muted transition-colors hover:text-fg sm:block">
            Log in
          </Link>
        )}
        <Link
          href={supabaseConfigured ? "/signup" : "/join"}
          className="hidden items-center gap-1.5 rounded-full bg-volt px-4 py-2.5 text-sm font-semibold text-volt-ink transition-shadow hover:shadow-[0_8px_30px_-8px_var(--volt)] sm:inline-flex"
        >
          {supabaseConfigured ? "Create account" : "Get early access"}
          <ArrowUpRight className="size-4" aria-hidden />
        </Link>
      </>
    );
  }

  const profile = await getProfile();
  const name = profile?.display_name ?? user.email;
  return (
    <AccountDropdown
      name={name}
      username={profile?.visibility === "public" && profile.onboarded_at ? profile.username : null}
      avatar={avatarUrl(profile?.avatar_path)}
      onboarded={Boolean(profile?.onboarded_at)}
    />
  );
}

export function AccountMenuFallback() {
  return <span aria-hidden className="hidden h-10 w-32 rounded-full bg-fg/[0.05] sm:block" />;
}
