import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileWarning } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { LEGAL_UPDATED, legalDocs } from "@/lib/legal";

export function generateStaticParams() {
  return Object.keys(legalDocs).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/legal/[slug]">): Promise<Metadata> {
  const doc = legalDocs[(await params).slug];
  return doc ? { title: doc.title, description: doc.summary } : {};
}

export default async function LegalPage({ params }: PageProps<"/legal/[slug]">) {
  const { slug } = await params;
  const doc = legalDocs[slug];
  if (!doc) notFound();

  return (
    <>
      <PageHeader kicker="Legal" lines={[doc.title]} intro={doc.summary} />
      <div className="mx-auto grid max-w-7xl gap-12 px-5 pb-32 sm:px-8 lg:grid-cols-[14rem_1fr]">
        <nav aria-label="Legal documents" className="lg:sticky lg:top-28 lg:self-start">
          <ul className="space-y-1">
            {Object.entries(legalDocs).map(([s, d]) => (
              <li key={s}>
                <Link
                  href={`/legal/${s}`}
                  aria-current={s === slug ? "page" : undefined}
                  className={`block rounded-lg px-3 py-2 text-sm transition-colors ${s === slug ? "bg-fg/[0.07] text-fg" : "text-fg-muted hover:text-fg"}`}
                >
                  {d.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <article className="prose-legal max-w-3xl">
          <p className="flex items-start gap-3 rounded-2xl border border-warn/40 bg-warn/[0.06] p-4 text-sm">
            <FileWarning className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
            <span>
              <strong>Draft for review.</strong> This document describes how PROOFSPACE intends to operate. It must be
              reviewed by a qualified legal professional before public launch. Last updated {LEGAL_UPDATED}.
            </span>
          </p>
          {doc.body}
        </article>
      </div>
    </>
  );
}
