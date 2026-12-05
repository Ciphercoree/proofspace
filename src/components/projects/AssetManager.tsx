"use client";

/* eslint-disable @next/next/no-img-element -- signed storage URLs, short-lived */
import { FileText, ImagePlus, Loader2, Star, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createUploadTarget, deleteAsset, registerUpload, setCover } from "@/app/dashboard/projects/actions";
import type { ProjectAsset } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/browser";
import { formatBytes } from "@/lib/uploads";
import { UPLOAD_RULES } from "@/lib/validation/project";

type Asset = ProjectAsset & { url: string | null };

export function AssetManager({ projectId, assets, coverPath }: { projectId: string; assets: Asset[]; coverPath: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    for (const file of Array.from(files)) {
      const kind = file.type === "application/pdf" ? "document" : "image";
      const rules = UPLOAD_RULES[kind];
      if (!(rules.types as readonly string[]).includes(file.type)) {
        setError(`${file.name}: use PNG, JPEG, WebP, GIF or PDF.`);
        continue;
      }
      if (file.size > rules.max) {
        setError(`${file.name} is larger than ${formatBytes(rules.max)}.`);
        continue;
      }
      setBusy(file.name);
      try {
        const target = await createUploadTarget({ projectId, kind, fileName: file.name, size: file.size, type: file.type });
        if ("error" in target) throw new Error(target.error);
        const { error: upErr } = await createClient()
          .storage.from("project-media")
          .uploadToSignedUrl(target.path, target.token, file, { contentType: file.type });
        if (upErr) throw new Error("The upload failed. Please try again.");
        const result = await registerUpload({ projectId, path: target.path, fileName: file.name, kind, asCover: false });
        if ("error" in result) throw new Error(result.error);
      } catch (e) {
        setError(`${file.name}: ${e instanceof Error ? e.message : "upload failed"}`);
      }
    }
    setBusy(null);
    if (input.current) input.current.value = "";
    router.refresh();
  };

  return (
    <div>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files);
        }}
        className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line-strong p-8 text-center"
      >
        <ImagePlus className="size-7 text-fg-faint" aria-hidden />
        <p className="text-sm text-fg-muted">Drop screenshots or PDFs here, or</p>
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={Boolean(busy)}
          className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm font-semibold hover:border-fg/60 disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
          {busy ? `Uploading ${busy}…` : "Choose files"}
        </button>
        <input
          ref={input}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
          className="sr-only"
          aria-label="Upload project files"
          onChange={(e) => upload(e.target.files)}
        />
        <p className="text-xs text-fg-faint">Images up to 5 MB, PDFs up to 10 MB, 20 files per project.</p>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}

      {assets.length > 0 && (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((a) => (
            <li key={a.id} className="group overflow-hidden rounded-2xl border border-line bg-bg-raised">
              <div className="relative aspect-video bg-fg/[0.04]">
                {a.kind === "image" && a.url ? (
                  <img src={a.url} alt={a.caption ?? a.file_name} className="size-full object-cover" />
                ) : (
                  <div className="grid size-full place-items-center">
                    <FileText className="size-10 text-fg-faint" aria-hidden />
                  </div>
                )}
                {coverPath === a.storage_path && (
                  <span className="absolute left-2 top-2 rounded-full bg-volt-fill px-2 py-0.5 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-volt-ink">Cover</span>
                )}
              </div>
              <div className="flex items-center gap-2 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{a.file_name}</p>
                  <p className="text-xs text-fg-faint">{formatBytes(a.size_bytes)}</p>
                </div>
                {a.kind === "image" && coverPath !== a.storage_path && (
                  <form action={setCover}>
                    <input type="hidden" name="asset_id" value={a.id} />
                    <button type="submit" aria-label={`Use ${a.file_name} as cover`} title="Use as cover" className="grid size-8 place-items-center rounded-lg text-fg-faint hover:bg-fg/[0.07] hover:text-fg">
                      <Star className="size-4" aria-hidden />
                    </button>
                  </form>
                )}
                <form action={deleteAsset}>
                  <input type="hidden" name="asset_id" value={a.id} />
                  <button type="submit" aria-label={`Delete ${a.file_name}`} title="Delete" className="grid size-8 place-items-center rounded-lg text-fg-faint hover:bg-danger/10 hover:text-danger">
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
