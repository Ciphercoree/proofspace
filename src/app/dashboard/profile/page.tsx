import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { DashSkeleton } from "@/components/dashboard/DashSkeleton";
import { DashHeader, Panel } from "@/components/dashboard/Panel";
import { AvatarUpload } from "@/components/profile/AvatarUpload";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { requireMember } from "@/lib/auth/dal";
import { avatarUrl } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<DashSkeleton />}>
      <Editor />
    </Suspense>
  );
}

async function Editor() {
  const { profile } = await requireMember("/dashboard/profile");
  return (
    <>
      <DashHeader title="Profile" intro="This is what people see when your profile is public.">
        {profile.visibility === "public" && profile.username && (
          <Link href={`/u/${profile.username}`} className="inline-flex items-center gap-2 rounded-full border border-line-strong px-5 py-3 text-sm font-semibold hover:border-fg/60">
            View public profile <ExternalLink className="size-4" aria-hidden />
          </Link>
        )}
      </DashHeader>
      <div className="space-y-6">
        <Panel title="Photo">
          <AvatarUpload name={profile.display_name ?? "?"} src={avatarUrl(profile.avatar_path)} />
        </Panel>
        <Panel title="Details">
          <ProfileForm profile={profile} />
        </Panel>
      </div>
    </>
  );
}
