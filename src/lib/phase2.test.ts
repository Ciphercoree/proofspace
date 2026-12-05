import { describe, expect, it } from "vitest";
import { profileCompletion } from "./profile-completion";
import { safeNext, slugify } from "./slug";
import { cleanFileName, formatBytes, sniffType } from "./uploads";
import { newPasswordSchema, signUpSchema } from "./validation/auth";
import { profileSchema, username } from "./validation/profile";
import { projectSchema } from "./validation/project";

describe("slugify", () => {
  it("lowercases, folds accents and joins words", () => {
    expect(slugify("  Café Ordering App!! ")).toBe("cafe-ordering-app");
  });
  it("caps length without a trailing hyphen", () => {
    expect(slugify("aaaa bbbb", 5)).toBe("aaaa");
  });
  it("returns empty for symbols only", () => {
    expect(slugify("!!!")).toBe("");
  });
});

describe("safeNext", () => {
  it("allows same-site paths", () => expect(safeNext("/dashboard/projects?x=1")).toBe("/dashboard/projects?x=1"));
  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "javascript:alert(1)", "/a\r\nSet-Cookie:x", "/\t/evil.com", "/\n/evil.com", "/a\\b", 42, undefined])(
    "rejects %s",
    (v) => expect(safeNext(v)).toBe("/dashboard"),
  );
});

describe("sniffType", () => {
  const bytes = (...b: number[]) => new Uint8Array(b);
  const ascii = (s: string, pad = 0) => new Uint8Array([...s].map((c) => c.charCodeAt(0)).concat(Array(pad).fill(0)));
  it("detects real formats", () => {
    expect(sniffType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniffType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffType(ascii("GIF89a"))).toBe("image/gif");
    expect(sniffType(ascii("RIFF\0\0\0\0WEBP"))).toBe("image/webp");
    expect(sniffType(ascii("%PDF-1.7"))).toBe("application/pdf");
  });
  it("rejects disguised or unknown content", () => {
    expect(sniffType(ascii("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffType(ascii("<html>"))).toBeNull();
    expect(sniffType(bytes())).toBeNull();
  });
});

describe("file helpers", () => {
  it("cleans file names", () => {
    expect(cleanFileName("../../etc/passwd")).toBe(".._.._etc_passwd");
    expect(cleanFileName("..\\win\\file.pdf")).toBe(".._win_file.pdf");
    expect(cleanFileName("a\u0000b.png")).toBe("ab.png");
    expect(cleanFileName("   ")).toBe("file");
  });
  it("formats sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});

describe("profileCompletion", () => {
  const empty = { username: null, display_name: null, headline: null, bio: null, avatar_path: null, location: null, visibility: "private" as const };
  it("is 0% for an empty profile", () => {
    expect(profileCompletion(empty, { skills: 0, publishedProjects: 0, projectsWithSkills: 0 }).percent).toBe(0);
  });
  it("is 100% only when every item is really done", () => {
    const full = { username: "ada", display_name: "Ada", headline: "Engineer", bio: "x".repeat(40), avatar_path: "u/a.png", location: null, visibility: "public" as const };
    expect(profileCompletion(full, { skills: 3, publishedProjects: 1, projectsWithSkills: 1 }).percent).toBe(100);
    expect(profileCompletion(full, { skills: 2, publishedProjects: 1, projectsWithSkills: 1 }).percent).toBe(88);
  });
});

describe("auth schemas", () => {
  const ok = { display_name: "Ada", email: " Ada@Example.com ", password: "correct horse battery", terms: "on" };
  it("accepts a valid sign-up and normalises the email", () => {
    const r = signUpSchema.safeParse(ok);
    expect(r.success && r.data.email).toBe("ada@example.com");
  });
  it("rejects short, repetitive passwords and missing terms", () => {
    expect(signUpSchema.safeParse({ ...ok, password: "short" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...ok, password: "aaaaabbbbbaaaaa" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...ok, terms: undefined }).success).toBe(false);
  });
  it("requires matching new passwords", () => {
    expect(newPasswordSchema.safeParse({ password: "correct horse battery", confirm: "different one!!" }).success).toBe(false);
  });
});

describe("profile schemas", () => {
  it.each(["ada", "ada_lovelace", "a-1"])("accepts username %s", (u) => expect(username.safeParse(u).success).toBe(true));
  it.each(["ab", "-ada", "ada-", "ad a", "admin", "dashboard", "x".repeat(31)])("rejects username %s", (u) =>
    expect(username.safeParse(u).success).toBe(false),
  );
  it("only accepts https websites", () => {
    const base = { username: "ada", display_name: "Ada", account_type: "student", visibility: "public", open_to_work: false };
    expect(profileSchema.safeParse({ ...base, website: "https://ada.dev" }).success).toBe(true);
    expect(profileSchema.safeParse({ ...base, website: "javascript:alert(1)" }).success).toBe(false);
    expect(profileSchema.safeParse({ ...base, website: "http://ada.dev" }).success).toBe(false);
  });
});

describe("projectSchema", () => {
  it("dedupes technologies and normalises month dates", () => {
    const r = projectSchema.parse({ title: "App", technologies: "React, Postgres, React, ", started_on: "2026-01", completed_on: "2026-03" });
    expect(r.technologies).toEqual(["React", "Postgres"]);
    expect(r.started_on).toBe("2026-01-01");
  });
  it("rejects an end date before the start", () => {
    expect(projectSchema.safeParse({ title: "App", started_on: "2026-05", completed_on: "2026-01" }).success).toBe(false);
  });
  it("caps technologies at 20", () => {
    const many = Array.from({ length: 21 }, (_, i) => `t${i}`).join(",");
    expect(projectSchema.safeParse({ title: "App", technologies: many }).success).toBe(false);
  });
});
