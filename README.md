# PROOFSPACE: Your Potential. Proven.

A proof-of-work platform for skills. People attach real work to every skill, get transparent feedback against open rubrics, and get discovered for what they have demonstrated rather than what a CV claims.

> **Status: Phase 6 of 6 (quality and launch), in progress.** Every product area is built: the public site, accounts, the skill intelligence layer, the opportunity marketplace with Employer Studio, and the ecosystem (verification records, notifications, community, subscriptions). Phase 6 adds a security review with fixes, an accessibility and performance pass, and a Playwright browser suite. The critical journeys have passed end to end against a real Supabase development project (2026-12-05), except the AI assessment step, which needs an `ANTHROPIC_API_KEY`. It is deployed at **https://proofspace-pearl.vercel.app** (2026-12-05), but not launched to the public: the legal pages need professional review, and email (Resend), payments (Stripe) and AI assessments (Anthropic) are switched off until their keys are added (see [Known limitations](#known-limitations)).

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

## What is built (Phase 3)

| Area | Details |
|---|---|
| **Skill graph** | `/dashboard/graph` and public profiles. Skills are nodes, linked by shared projects (solid) and related skills (dashed), clustered by category. Hollow = self-reported, filled = assessed. Node size shows how much evidence backs it. Filter by evidence level, select a node for its projects, assessments and related skills. Every node is a keyboard button, and a list view gives a table alternative. Layout by `d3-force`, computed once and deterministic. |
| **Evidence** | Each skill's page (`/dashboard/skills/<id>`) collects its evidence: projects that list the skill, plus projects you own or collaborated on, links and written notes attached there. The database checks you may cite each project. |
| **AI assessment** | Scores a skill's written evidence against a published, versioned rubric (5 weighted criteria, levels 1 to 4). The model only scores criteria. The overall level (a weighted mean) and whether the skill becomes **AI-assessed** (evidence at least adequate *and* level at least Developing) are computed by fixed rules in [`rubric.ts`](src/lib/assessment/rubric.ts). Reports show every criterion, score and reason, strengths, gaps, next steps, challenges, limits, the model and the rubric version. They always say it's automated guidance, not a credential. 5 a day per member. |
| **Provider-independent AI** | The app talks to an `AssessmentProvider` interface ([`src/lib/ai`](src/lib/ai)). The default adapter uses Claude through Anthropic's official SDK with schema-checked structured output. `AI_PROVIDER` selects the adapter, so adding another vendor means adding one file. Keys stay server-side. Evidence is treated as untrusted input, so instructions inside it are ignored. |
| **Roadmaps** | Pick one of 10 career roles. The roadmap gives each skill the role needs three stages (on your profile → backed by evidence → assessed), with core skills first, and a coverage score. Whether a stage is **met is computed live from your data**, never stored, so it adapts as you add evidence and can't be faked. You also track your own progress, add your own steps, and add challenges from assessment reports. |

**Trust model.** Members can't write assessments at all: there are no insert or update policies, so only the server's service role records results and moves a skill from self-reported to AI-assessed. It never touches human-reviewed or verified skills (Phase 5).

## What is built (Phase 4)

| Area | Details |
|---|---|
| **Marketplace** | `/opportunities`: search titles and summaries, filter by category (internships, full-time, part-time, freelance, open source, competitions, hackathons, mentorship, collaborations, sponsored challenges), remote/hybrid/on-site, location and skill. Listings past their deadline drop off. Only listings organisations publish themselves appear: nothing is scraped or republished. Each listing has a detail page, and each organisation a public page (`/orgs/<slug>`). |
| **Explainable matching** | [`match.ts`](src/lib/matching/match.ts), pure and unit-tested. A member's match for a listing counts each skill by how far along it is on their profile (missing, claimed, evidenced, assessed), with required skills counting double, and shows the reason for every line. Signed-in members see it on cards, on the detail page and as "Matched opportunities" on their dashboard. |
| **Applications** | Applying goes through a database function, `apply_to_opportunity`, which checks the listing is open, the deadline hasn't passed and you're not in the organisation. It then stores a **snapshot** built from your real records: profile, public skills with evidence level and latest assessment, published projects. Before applying you see exactly what's shared and tick to agree. Your email is never included. `/dashboard/applications` lists applications with their status, saved listings and invitations. Each application has a message thread with the team, and you can withdraw. |
| **Employer Studio** | `/studio`. Create an organisation (one per person). Owners edit the profile and logo and invite teammates by username. People join only by accepting, and join as recruiters. The team drafts, publishes, closes and edits opportunities with required and nice-to-have skills. The **pipeline** is a board by stage. Each application shows the snapshot, a skill match worded for the team, private team notes, the message thread and stage controls. |
| **Talent discovery** | `/studio/talent`: search public profiles by skills, with a minimum evidence level and an "open to work" filter. Ranking: number of searched skills shown at or above the minimum, then evidence points (self 1, AI 2, review 3, verified 4), then related published projects, then username. Every result lists its reasons. **No personal characteristics are read**, and a unit test checks that extra fields can't change the order. Save candidates, and invite them to apply to an open listing. |
| **Plan boundaries** | Organisations start on free **early access**: 3 open listings and 5 seats, enforced in the database, not only in the UI. The paid Studio plan isn't on sale, and the plan can only be changed by the platform. "Verified organisation" appears only when the platform sets it. |


- [`20261205010000_core_schema.sql`](supabase/migrations/20261205010000_core_schema.sql): profiles, skills, user skills, projects, project skills, assets, collaborators and the two storage buckets, with RLS on every table.
- [`20261206000000_intelligence.sql`](supabase/migrations/20261206000000_intelligence.sql): skill relations, skill evidence, assessment rubrics (seeded v1), assessments (written by the server only), career roles with the skills each needs, roadmaps and milestones.
- [`20261208000000_ecosystem.sql`](supabase/migrations/20261208000000_ecosystem.sql): blocks, follows, comments, reactions, reports, notifications and email settings, billing customers and subscriptions, verification records and the evidence recompute, organisation verification method. Server-only functions are revoked from `anon` and `authenticated`.
- [`20261207000000_opportunities.sql`](supabase/migrations/20261207000000_opportunities.sql): organisations, members and team invitations, opportunities and their skills, saved listings, applications (inserted only by `apply_to_opportunity`; only the status can change afterwards, applicants can only withdraw, and the team can't touch withdrawn ones), team notes, message threads, saved candidates, invitations to apply, and the public `org-logos` bucket. Drafts are private. Listings that have applications can't be deleted, and applicants keep seeing what they applied to.
- Triggers stop users from changing their own `role` or raising `evidence_level`. Invitations always start as `invited`, and invitees can only accept or decline.
- Avatars are public. Project media is private and served through short-lived signed URLs, so drafts never leak.
- `npm run test:db` applies the migrations to an in-process Postgres ([PGlite](https://pglite.dev)) with a stand-in for Supabase's `auth` and `storage` schemas, then runs 245 checks of the policies, triggers and constraints. It needs no Docker and no Supabase account. It is a stand-in, not the real service, so also test against a Supabase project before launch.

## What is built (Phase 5)

| Area | Details |
|---|---|
| **Notifications** | Database triggers record a notification for messages, applications and status changes, withdrawals, invitations (to apply, to a team, to a project), credential offers, verification decisions, follows and comments. No notification goes to yourself or across a block. `/dashboard/notifications` lists them, with an unread count by the account menu and an Activity panel on the dashboard. |
| **Email (optional)** | With `RESEND_API_KEY` and `EMAIL_FROM` set, notifications are emailed after the action that caused them (Next.js `after()`), with a daily cron as a safety net. Per-category preferences live in Settings (follows and comments are off by default). Every email has a one-click unsubscribe link and `List-Unsubscribe` headers. Unconfirmed email addresses are skipped. Without the keys, nothing is sent and Settings says so. |
| **Community** | Follow public profiles, see a feed of new work at `/dashboard/following`, and remove followers. There are **no public follower or reaction counts**. Comments on public projects (owners can turn them off and delete any comment on their work). Three professional reactions ("Useful", "Well built", "Learned something") that only the author sees totals for. Block (silent: removes follows and reactions, stops comments, follows and notifications) and report profiles, projects, comments, opportunities and organisations. |
| **Verification records** | Every record stores its method, issuer, status, date, evidence reference and expiry or revocation. Three methods: a **repository check** (the member commits a one-time code to the linked GitHub repository and the server fetches exactly that file from `raw.githubusercontent.com`; it proves control of the repository, not authorship, and stops showing if the project's link changes); a **human review** of a skill's evidence by a named PROOFSPACE reviewer, who must write a judgement (Pro, 5 a month); and **organisation credentials**, which the member must accept and the organisation can revoke with a reason. Only credentials from organisations PROOFSPACE has verified make a skill "Verified". Members see and can remove all records at `/dashboard/credentials`; active ones appear on public profiles and projects with an explanation of what they do and don't show. |
| **Moderation** | `/admin` (staff only: a 404 for everyone else, with nothing in the static shell): open reports with the reported content, hide comments, unpublish projects, mark reports actioned or dismissed; the human-review queue (reviewers can't decide their own requests); and organisation verification, which records how it was checked. |
| **Plans and billing (optional)** | Stripe Checkout and the customer portal, in **test mode** by default. Pro: 30 AI assessments and 5 human reviews a month (Free: 3 assessments). Studio: per-seat, no listing cap. Subscriptions are written only by the signed webhook (`/api/stripe/webhook`), never by the browser. A live key is refused unless `STRIPE_ALLOW_LIVE=true`. Without keys, paid plans are off and pages say they aren't on sale. Verification can't be bought. |
| **Data rights** | The data export now includes follows, comments, reactions, reports, verification records, notification settings, notifications and subscriptions. |

## What is built (Phase 6)

| Area | Details |
|---|---|
| **Security review** | Fixed: an open-redirect bypass in post-login redirects (`/	/evil.example` was normalised by URL parsers into `//evil.example`; control characters and backslashes are now refused, and the login form applies the same check); verification evidence links can no longer be stored as `javascript:` URLs through the database API (a `check` constraint requires `https://`); follow notifications are de-duplicated per person per day and no longer link to private profiles; the cron secret comparison checks length before `timingSafeEqual`; the CSP now restricts where forms can post (`form-action`). Added database-level rate limits (comments, reports, follows, verification requests) that apply whichever client calls the API, with friendly messages in the app. `npm audit`: 0 known vulnerabilities at the time of the review. |
| **Accessibility** | Automated axe-core scans (WCAG 2.0/2.1/2.2 A and AA rules) pass on every public page. Fixed: the faint text colour failed contrast in both themes, white text on the blue buttons was 4.1:1 (buttons now use a deeper fill, 5.1:1), evidence-level colours on light surfaces, links inside sentences now underlined, and an ARIA label on an element without a role. Tests also check the skip link, visible focus, labelled form fields and that the opening animation is off with reduced motion. Automated checks find only part of WCAG problems; a manual screen-reader pass is still recommended. |
| **Performance** | Lab measurements on the production build (`npm run e2e:vitals`): LCP under 2.5 s and CLS under 0.1 on the home, how-it-works, pricing, opportunities and login pages. Fixed a layout shift on the home page (the claim-to-proof card grew as you scrolled; CLS 0.09 → 0.006). These are numbers from one machine, not field data. |
| **Browser tests** | Playwright with the Chrome already installed: every public page (status, one `h1`, title, no console errors, no horizontal overflow on desktop and a Pixel 7 viewport), private areas redirect to log in, honest pricing, server-side form validation, security headers, credential-protected endpoints, open-redirect attempts and `robots.txt`. `e2e/journeys.spec.ts` runs the 11 critical journeys against a real Supabase project: 10 pass; the AI-assessment step is skipped without an Anthropic key (see below). Running them found and fixed a real bug: the Supabase client read the clock during prerendering on every signed-in page (`Date.now()` errors in the server log); it now calls `io()` first. |

### Honesty rules this codebase follows

- No invented users, testimonials, numbers or verifications. Directory pages show real empty states until real data exists.
- Example content (the skill graph, the match card, the claim-to-proof card) is labelled **"Example · fictional"** on screen.
- The pricing page says whether paid plans are on sale, in Stripe test mode, or live, and lists only built features (planned ones are marked "Planned").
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
| `SUPABASE_SERVICE_ROLE_KEY` | for forms, account deletion and assessments | **Server-only.** Never prefix with `NEXT_PUBLIC_` |
| `ANTHROPIC_API_KEY` | for AI assessment | **Server-only.** Without it, assessments are switched off and the UI says so |
| `AI_PROVIDER` / `AI_MODEL` | optional | Assessment adapter (default `anthropic`) and model (default `claude-opus-5-5`) |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | for paid plans | **Server-only.** Test keys (`sk_test_…`) by default |
| `STRIPE_PRICE_PRO_MONTHLY` / `_YEARLY`, `STRIPE_PRICE_STUDIO_MONTHLY` / `_YEARLY` | for paid plans | Recurring `price_…` ids. Studio prices are per seat |
| `STRIPE_ALLOW_LIVE` | to go live | Must be `true` before a live key is accepted |
| `RESEND_API_KEY` / `EMAIL_FROM` | for email | **Server-only.** Sender must be on a domain verified in Resend |
| `CRON_SECRET` | production | Protects `/api/cron/daily` (sent by Vercel Cron as a Bearer token) |

Put real values in `.env.local` (git-ignored) or your host's environment settings, never in committed files.

### Setting up Supabase

1. Create a project at [supabase.com](https://supabase.com) and copy the URL and keys into `.env.local`.
2. Apply the migrations in [`supabase/migrations`](supabase/migrations), in order, with `supabase db push` or by pasting them into the SQL editor.
3. **Authentication → URL Configuration:** set *Site URL* to your domain (or `http://localhost:3000`) and add `<site>/auth/confirm` to *Redirect URLs*.
4. **Authentication → Email Templates:** so links work across devices, point *Confirm signup* at `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` and *Reset password* at `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`.
5. For real email volume, configure your own SMTP provider: Supabase's built-in sender is heavily rate limited.

### Paid plans in Stripe test mode

1. In the Stripe dashboard (test mode), create two products with monthly and yearly recurring prices matching [`pricing.ts`](src/lib/pricing.ts) (Pro $9 / $84 a year; Studio $79 / $780 a year **per seat**), and copy the `price_…` ids into `.env.local`.
2. Add a webhook endpoint for `<site>/api/stripe/webhook` with the events `checkout.session.completed` and `customer.subscription.created`, `.updated`, `.deleted`, and copy its signing secret. Locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
3. Turn on the customer portal (Settings → Billing → Customer portal) so members can cancel and change seats.
4. Pay with one of Stripe's published test cards. The plan updates when the webhook arrives.

The pricing page is prerendered, so redeploy after changing billing keys.

### Email and the daily job

Set `RESEND_API_KEY` and `EMAIL_FROM` (a sender on a domain verified in Resend). [`vercel.json`](vercel.json) runs `/api/cron/daily` at 06:00 UTC: it sends any emails that didn't go out straight away and lowers evidence levels whose credentials have expired. Set `CRON_SECRET` so only Vercel can call it.

### Making someone a moderator

Roles can only be changed by the platform. In the Supabase SQL editor (which runs as the service role):

```sql
update public.profiles set role = 'admin' where username = 'their-username';
```

## Scripts

| Script | |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm test` | Unit tests (Vitest) |
| `npm run test:db` | Migration + RLS checks on in-process Postgres |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run e2e` | Playwright browser tests against the production build (run `npm run build` first) |
| `npm run e2e:vitals` | LCP and CLS measurements, one page at a time |

### Testing

- **Unit tests** (`npm test`) and **database checks** (`npm run test:db`, migrations and row-level security on in-process Postgres) need no services.
- **Browser tests** (`npm run e2e`) start `next start` on port 3200 and use your installed Chrome (`PW_CHANNEL=msedge` for Edge, `PW_BASE_URL` to test a running deployment). No services are needed: without Supabase the forms must say they can't save, and the tests check that they do.
- **Critical journeys** (`e2e/journeys.spec.ts`): register, create a profile, add skills, submit evidence, receive an assessment, build a roadmap, create an employer account and organisation, publish an opportunity, discover it, apply, and discover talent. They run only with `E2E_JOURNEYS=1` and Supabase keys in `.env.local`, against a **development or staging** project: the suite creates two throwaway accounts at `example.com` with random passwords and deletes them afterwards. **Turn off "Confirm email"** (Authentication → Sign In / Providers) on that project, or every run emails addresses that bounce. The assessment step also needs `ANTHROPIC_API_KEY`. In PowerShell:

  ```powershell
  $env:E2E_JOURNEYS = "1"; npm run e2e -- e2e/journeys.spec.ts --project=desktop
  ```

  Last run (2026-12-05, against a development project): register, profile, skills, evidence, roadmap, employer account and organisation, publish, discover, apply and talent discovery passed; the AI assessment was skipped because no `ANTHROPIC_API_KEY` was set.
- **Deploying:** the live site is https://proofspace-pearl.vercel.app (Vercel project `proofspace`, auto-deploys from `main`). After `npx vercel login` and `npx vercel link --yes --project proofspace`, `scripts/push-vercel-env.ps1 -SiteUrl <live address>` copies the settings from `.env.local` into Vercel's Production environment without printing them (secrets are stored as Sensitive) and generates `CRON_SECRET`.
- **Filling in the Supabase keys:** after `npx supabase login`, `scripts/fill-supabase-keys.ps1` fetches the project's publishable and secret keys and writes them into `.env.local` without printing them.
- With Supabase connected, the contact-form browser test saves one real message (`test@example.com`) to the inbox each run; delete it from `inbound_messages` if it bothers you.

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
    ai/                provider interface, prompt, adapters (Claude)
    assessment/        rubric scoring rules, assessment runner
    graph/ growth/     skill-graph builder, roadmap planner (pure, unit-tested)
    matching/          opportunity matching and talent ranking (pure, unit-tested)
    rate-limit.ts      in-memory limiter (swap for Redis/KV before launch)
supabase/migrations/   SQL migrations (database rate limits in *_hardening.sql)
e2e/                   Playwright: public, a11y, security, vitals, journeys
```

## Roadmap

1. **Product foundation** (done): brand, design system, public site, contact and early access
2. **User infrastructure** (done): Supabase Auth, onboarding, profiles, dashboard, projects, skills
3. **Intelligence** (done): living skill graph, evidence, provider-independent AI assessment, roadmaps
4. **Opportunities** (done): marketplace, applications, Employer Studio, talent discovery
5. **Ecosystem** (done): following, feedback and moderation, notifications, verification records, subscriptions
6. **Quality and launch** (current): security review, performance, accessibility audit, Playwright suite, journey run against a real project (done); deployment to Vercel (done); legal review (to do)

## Known limitations

- Stripe, Resend and the Phase 5 journeys (notifications, follows, comments, reports, repository checks, human reviews, credentials, checkout and webhooks) have not been run end to end against live services: that needs your own Supabase, Stripe test and Resend keys. The database rules are covered by `npm run test:db`, the webhook's signature checks by unit tests with Stripe's own test-header helper, and the pages by a local render with placeholder data.
- Discussion spaces and community challenges are deferred. People who are unpublished or have a comment hidden by a moderator aren't notified yet.
- The repository check reads the default branch of public repositories only.
- Rate limiting is in-memory, so it is per instance. Use a shared store (Upstash Redis or Vercel KV) for production.
- No real AI assessment has been run yet: that needs your own `ANTHROPIC_API_KEY`. Uploads and project collaboration are not covered by the journey suite.
- Assessments read written evidence only. They don't open links, read repositories or view images yet.
- The rubric and the career-role skill lists are a curated starting point, not industry standards. Review and version them before launch. The database rules are tested with `npm run test:db`, and the pages are tested without Supabase configured.
- Missing profiles and projects render the not-found page with `noindex`, but the HTTP status is 200 because the page shell streams before the lookup finishes.
- Stripe checkout and webhooks and Resend email are not covered by browser tests.
- The Content Security Policy allows inline scripts (`'unsafe-inline'`), which Next.js needs for its streaming payload without per-request nonces. Nonces would force every page to render dynamically, losing the static shells. Other directives are strict (`frame-ancestors 'none'`, `object-src 'none'`, `form-action`, `base-uri`).
- Under heavy parallel load an axe scan has occasionally failed and then passed when re-run; if it happens, re-run before chasing it.
- Accessibility has been checked with automated tools and keyboard tests, not with a screen reader by a person.

---

Project 02 of the 10-website journey · built by [Ciphercore](https://github.com/Ciphercoree)
