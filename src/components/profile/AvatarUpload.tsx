"use client";

import { Loader2, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createAvatarTarget, removeAvatar, setAvatar } from "@/app/dashboard/profile/actions";
import { Avatar } from "@/components/ui/Avatar";
import { createClient } from "@/lib/supabase/browser";

export function AvatarUpload({ name, src }: { name: string; src: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFile = async (file?: File) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const target = await createAvatarTarget({ size: file.size, type: file.type });
      if ("error" in target) throw new Error(target.error);
      const { error: up } = await createClient().storage.from("avatars").uploadToSignedUrl(target.path, target.token, file, { contentType: file.type });
      if (up) throw new Error("The upload failed. Please try again.");
      const res = await setAvatar(target.path);
      if ("error" in res) throw new Error(res.error);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-5">
      <Avatar name={name} src={src} className="size-20 text-2xl" />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm font-semibold hover:border-fg/60 disabled:opacity-60">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
          {src ? "Change photo" : "Upload photo"}
        </button>
        {src && (
          <form action={removeAvatar}>
            <button type="submit" className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm text-fg-muted hover:text-danger">
              <Trash2 className="size-4" aria-hidden /> Remove
            </button>
          </form>
        )}
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Upload profile photo" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      <p className="w-full text-xs text-fg-faint">PNG, JPEG or WebP, up to 2 MB. Profile photos are public when your profile is.</p>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </div>
  );
}
