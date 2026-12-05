import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink, MapPin, Users } from "lucide-react";
import { OpportunityCard, OrgLogo, OrgVerified, formatDate } from "@/components/opportunities/bits";
import { ORG_VERIFY_METHOD } from "@/lib/verification/labels";
import { getOrganization, orgLogoUrl } from "@/lib/data/opportunities";

export async function generateMetadata({ params }: PageProps<"/orgs/[slug]">): Promise<Metadata> {
  const data = await getOrganization((await params).slug);
  if (!data) return { title: "Organisation not found", robots: { index: false } };
  return { title: data.org.name, description: data.org.tagline ?? `Opportunities from ${data.org.name} on PROOFSPACE.` };
}

export default function OrgPage({ params }: PageProps<"/orgs/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[70svh] max-w-7xl animate-pulse px-5 pt-40" aria-hidden />}>
      <OrgPageBody params={params} />
    </Suspense>
  );
}

async function OrgPageBody({ params }: { params: PageProps<"/orgs/[slug]">["params"] }) {
  const data = await getOrganization((await params).slug);
  if (!data) notFound();
  const { org, open } = data;
  return (
    <div className="mx-auto max-w-7xl px-5 pb-32 pt-32 sm:px-8 sm:pt-40">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <OrgLogo name={org.name} src={orgLogoUrl(org.logo_path)} className="size-20" />
        <div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{org.name}</h1>
          {org.tagline && <p className="mt-2 text-lg text-fg-muted">{org.tagline}</p>}
          <ul className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-fg-muted">
            <li><OrgVerified org={org} /></li>
            {org.location && <li className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" aria-hidden />{org.location}</li>}
            {org.size && <li className="inline-flex items-center gap-1.5"><Users className="size-3.5" aria-hidden />{org.size} people</li>}
            {org.website && (
              <li>
                <a href={org.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 text-volt-bright underline-offset-4 hover:underline">
                  Website <ExternalLink className="size-3.5" aria-hidden />
                </a>
              </li>
            )}
          </ul>
          {org.verified_at && (
            <p className="mt-3 max-w-2xl text-xs text-fg-faint">
              PROOFSPACE confirmed this organisation’s identity on {formatDate(org.verified_at)}
              {org.verification_method ? ` (${ORG_VERIFY_METHOD[org.verification_method]})` : ""}{org.verification_note ? `. ${org.verification_note.replace(/\.$/, "")}` : ""}. That confirms who they are, not the quality of their opportunities.
            </p>
          )}
        </div>
      </header>

      {org.about && <p className="mt-10 max-w-3xl whitespace-pre-line leading-relaxed text-fg-muted">{org.about}</p>}

      <section className="mt-16">
        <h2 className="text-2xl font-bold tracking-tight">Open opportunities</h2>
        {open.length ? (
          <ul className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {open.map((o) => <li key={o.id}><OpportunityCard o={o} logo={orgLogoUrl(o.org.logo_path)} /></li>)}
          </ul>
        ) : (
          <p className="mt-4 text-fg-muted">{org.name} has no open opportunities right now.</p>
        )}
      </section>
    </div>
  );
}
