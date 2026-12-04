import type { MetadataRoute } from "next";
import { legalDocs } from "@/lib/legal";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/about", "/how-it-works", "/talent", "/projects", "/opportunities", "/pricing", "/contact", "/join"];
  return [
    ...pages.map((p) => ({ url: `${site.url}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...Object.keys(legalDocs).map((s) => ({ url: `${site.url}/legal/${s}`, changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
