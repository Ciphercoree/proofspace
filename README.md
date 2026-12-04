# PROOFSPACE: Your Potential. Proven.

A proof-of-work platform for skills. People attach real work to every skill, get transparent feedback against open rubrics, and get discovered for what they have demonstrated rather than what a CV claims.

> **Status: Phase 2 of 6 (user infrastructure).** On top of the public site, there are now accounts, onboarding, profiles, a dashboard, projects with uploads and collaborators, and skills. The skill graph, assessments, opportunities and Employer Studio come in later phases (see [Roadmap](#roadmap)).

## The core idea: the evidence ladder

Every skill carries exactly one of four labels, defined once in [`src/lib/evidence.ts`](src/lib/evidence.ts) and used everywhere:

| Level | Meaning |
|---|---|
| **Self-reported** | A claim. Drawn as a hollow node. Never presented as more. |
| **AI-assessed** | Evidence was scored against a published rubric. Guidance, not a credential. |
| **Human-reviewed** | A named reviewer examined the evidence. |
| **Verified** | A specific fact was independently confirmed, with method, issuer, date and expiry recorded. |

## What is built (Phase 1)

| Area | Details |
|---|---|
| **Pages** | Home, About, How it works, Explore talent, Explore projects, Opportunities, Pricing, Contact, Early access, four legal pages, 404 |
| **Homepage** | Opening sequence; canvas skill constellation where "proof pulses" promote nodes up the evidence ladder; pinned scroll story (claim → evidence → assessment → verification); interactive skill graph demo; audience tabs; explainable opportunity match demo |
| **Backend** | `POST /api/inbound`: Zod validation shared by client and server, per-IP rate limiting, honeypot, size and content-type checks, stores rows in Supabase |
| **Database** | Migration for `inbound_messages` with check constraints, a unique early-access email index, and Row Level Security on with no public policies |
| **Security** | CSP, HSTS, `frame-ancestors 'none'`, nosniff, Referrer-Policy, Permissions-Policy, COOP; service-role key is server-only (`server-only` import guard) |
| **Accessibility** | Skip link, semantic landmarks, keyboard-operable graph, tabs and accordion, visible focus, labelled form errors, `prefers-reduced-motion` respected everywhere |

## What is built (Phase 2)

| Area | Details |
|---|---|
| **Auth** | Supabase Auth: sign-up with email verification, log in and out, forgot and reset password, resend verification. Breached-password check (Have I Been Pwned k-anonymity: only 5 hash characters leave the server). Same answer for new and existing emails, so accounts can't be discovered. Rate limited per IP. Safe `?next=` redirects only. |
| **Sessions** | `src/proxy.ts` refreshes the session and redirects signed-out visitors. Real authorisation is checked again in the data access layer (`src/lib/auth/dal.ts`) and enforced by Row Level Security in the database. |
| **Onboarding** | Three steps: who you are, a username (live availability check), and starting skills. |
| **Profiles** | Public page at `/u/<username>`, private by default. Photo upload, headline, bio, links, "open to work". |
| **Dashboard** | An honest completion checklist (8 real items), skill counts by evidence level, projects, and collaboration invitations. Features from later phases are labelled as coming, not faked. |
| **Projects** | Create, edit, draft or publish, delete. Images and PDFs upload straight to storage through signed URLs, and the server then checks each file's real type from its first bytes. Cover image, linked skills, technologies, and collaborators who must accept an invitation. Public page at `/u/<username>/<slug>`. |
| **Skills** | Catalogue of about 67 skills plus custom ones. Members set proficiency and visibility. **Every skill a member adds is self-reported**: a database trigger stops anyone but the platform from raising the evidence level. |
| **Settings** | Change password, download all your data as JSON, delete your account (removes your files and cascades through every table). |
| **Directories** | `/talent` and `/projects` list real public profiles and published projects, and show an honest empty state until there are some. |

### Database and security

- [`20261205010000_core_schema.sql`](supabase/migrations/20261205010000_core_schema.sql): profiles, skills, user skills, projects, project skills, assets, collaborators and the two storage buckets, with RLS on every table.
- Triggers stop users from changing their own `role` or raising `evidence_level`. Invitations always start as `invited`, and invitees can only accept or decline.
- Avatars are public. Project media is private and served through short-lived signed URLs, so drafts never leak.
- `npm run test:db` applies the migrations to an in-process Postgres ([PGlite](https://pglite.dev)) with a stand-in for Supabase's `auth` and `storage` schemas, then runs 54 checks of the policies and triggers. It needs no Docker and no Supabase account. It is a stand-in, not the real service, so also test against a Supabase project before launch.

### Honesty rules this codebase follows

- No invented users, testimonials, numbers or verifications. Directory pages show real empty states until real data exists.
- Example content (the skill graph, the match card, the claim-to-proof card) is labelled **"Example · fictional"** on screen.
- Pricing is labelled **planned launch pricing**. Nothing is on sale.
- Legal pages carry a **draft for review** notice and must be reviewed by a qualified professional before launch.
- If Supabase is not configured, the forms say so (HTTP 503, or a clear message on the auth pages) instead of pretending to save.
- Profiles never show an evidence level the platform did not record. A GitHub username is shown as a link, not as verified.

## Stack

- **Next.js 16** (App Router, Cache Components, Partial Prefetching, Turbopack) · **React 19.3** · **TypeScript** strict
- **Tailwind CSS 4** with design tokens in [`globals.css`](src/app/globals.css) (midnight canvas, warm paper surfaces via `.surface-paper`, volt blue, the four evidence colours)
- **Motion** for UI animation, **Lenis** for smooth scrolling, React `<ViewTransition>` for route transitions
- **Canvas 2D** with a hand-written 3D projection for the hero (no Three.js: a few KB instead of ~600 KB)
- **Supabase** (Postgres) · **Zod** · **Vitest** · **lucide-react**
- Fonts: Bricolage Grotesque (display), Manrope (body), JetBrains Mono (data)

GSAP and Three.js were evaluated and left out. Motion's scroll hooks cover the pinned story, and Canvas 2D covers the constellation, so neither library was needed.

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in Supabase values to enable the forms
npm run dev                  # http://localhost:3000
```

### Environment variables

| Name | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | production | Canonical URLs, sitemap, Open Graph, links in auth emails |
| `NEXT_PUBLIC_SUPABASE_URL` | for accounts | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | for accounts | Publishable (anon) key. Safe in the browser because RLS protects the data |
| `SUPABASE_SERVICE_ROLE_KEY` | for forms and account deletion | **Server-only.** Never prefix with `NEXT_PUBLIC_` |

Put real values in `.env.local` (git-ignored) or your host's environment settings, never in committed files.

### Setting up Supabase

1. Create a project at [supabase.com](https://supabase.com) and copy the URL and keys into `.env.local`.
2. Apply the migrations in [`supabase/migrations`](supabase/migrations), in order, with `supabase db push` or by pasting them into the SQL editor.
3. **Authentication → URL Configuration:** set *Site URL* to your domain (or `http://localhost:3000`) and add `<site>/auth/confirm` to *Redirect URLs*.
4. **Authentication → Email Templates:** so links work across devices, point *Confirm signup* at `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` and *Reset password* at `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`.
5. For real email volume, configure your own SMTP provider: Supabase's built-in sender is heavily rate limited.

## Scripts

| Script | |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm test` | Unit tests (Vitest) |
| `npm run test:db` | Migration + RLS checks on in-process Postgres |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |

## Project structure

```
src/
  app/                 routes (pages, api/inbound, legal/[slug], sitemap, robots, OG image)
  components/
    layout/            header, footer, page header, smooth scroll
    sections/          homepage and shared page sections
    visuals/           SkillConstellation (canvas)
    motion/            Intro, LineReveal, Reveal
    forms/             contact + early-access forms, shared submit hook
    ui/                Logo, MagneticButton, EvidenceBadge, Accordion, EmptyState
  lib/
    evidence.ts        the evidence ladder (single source of truth)
    validation/        Zod schemas shared by client and server
    supabase/          browser, server and server-only admin clients
    auth/              data access layer (session checks), breached-password check
    data/              cached public reads and owner reads
    rate-limit.ts      in-memory limiter (swap for Redis/KV before launch)
supabase/migrations/   SQL migrations
```

## Roadmap

1. **Product foundation** (done): brand, design system, public site, contact and early access
2. **User infrastructure** (current): Supabase Auth, onboarding, profiles, dashboard, projects, skills
3. **Intelligence**: living skill graph, evidence, provider-independent AI assessment, roadmaps
4. **Opportunities**: marketplace, applications, Employer Studio, talent discovery
5. **Ecosystem**: collaboration, notifications, verification records, subscriptions
6. **Quality and launch**: security review, performance, accessibility audit, Playwright suite

## Known limitations

- Rate limiting is in-memory, so it is per instance. Use a shared store (Upstash Redis or Vercel KV) for production.
- The sign-up, upload and collaboration journeys have not yet been run end to end against a live Supabase project. The database rules are tested with `npm run test:db`, and the pages are tested without Supabase configured.
- Missing profiles and projects render the not-found page with `noindex`, but the HTTP status is 200 because the page shell streams before the lookup finishes.
- No Playwright suite yet. It is planned for Phase 6.

---

Project 02 of the 10-website journey · built by [Ciphercore](https://github.com/Ciphercoree)
