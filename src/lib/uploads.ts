/**
 * File-type checks by content, not by the name or the browser-declared type.
 * A file is accepted only if its first bytes match the format it claims.
 */
const SIGNATURES: Record<string, (b: Uint8Array) => boolean> = {
  "image/png": (b) => b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v),
  "image/jpeg": (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/gif": (b) => b.length >= 6 && String.fromCharCode(...b.slice(0, 6)).match(/^GIF8[79]a$/) !== null,
  "image/webp": (b) =>
    b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP",
  "application/pdf": (b) => b.length >= 5 && String.fromCharCode(...b.slice(0, 5)) === "%PDF-",
};

/** Detects the real type of a file from its leading bytes, or null if unsupported. */
export function sniffType(bytes: Uint8Array): string | null {
  for (const [type, test] of Object.entries(SIGNATURES)) if (test(bytes)) return type;
  return null;
}

export const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/** A short human file size: 2.4 MB. */
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** Strips path separators and control characters from a user-supplied file name. */
export function cleanFileName(name: string): string {
  return (
    name
      .replace(/[\\/]/g, "_")
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .trim()
      .slice(0, 200) || "file"
  );
}
