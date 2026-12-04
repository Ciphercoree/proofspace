# PROOFSPACE: Your Potential. Proven.

A proof-of-work platform for skills. People attach real work to every skill, get transparent feedback against open rubrics, and get discovered for what they have demonstrated rather than what a CV claims.

> **Status: Phase 1 of 6 (product foundation).** The public website, design system, motion system, and the contact and early-access backend are built. Accounts, profiles, the skill graph, assessments, opportunities and Employer Studio come in later phases (see [Roadmap](#roadmap)).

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

### Honesty rules this codebase follows

- No invented users, testimonials, numbers or verifications. Directory pages show real empty states until real data exists.
- Example content (the skill graph, the match card, the claim-to-proof card) is labelled **"Example · fictional"** on screen.
- Pricing is labelled **planned launch pricing**. Nothing is on sale.
- Legal pages carry a **draft for review** notice and must be reviewed by a qualified professional before launch.
- If Supabase is not configured, the forms say so (HTTP 503) instead of pretending to save.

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
| `NEXT_PUBLIC_SITE_URL` | production | Canonical URLs, sitemap, Open Graph |
| `SUPABASE_URL` | for forms | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | for forms | **Server-only.** Never prefix with `NEXT_PUBLIC_` |

### Database

Apply the migrations in [`supabase/migrations`](supabase/migrations) with the Supabase CLI (`supabase db push`), or paste them into the SQL editor.

## Scripts

| Script | |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm test` | Unit tests (Vitest) |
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
    supabase/admin.ts  server-only Supabase client
    rate-limit.ts      in-memory limiter (swap for Redis/KV before launch)
supabase/migrations/   SQL migrations
```

## Roadmap

1. **Product foundation** (current): brand, design system, public site, contact and early access
2. **User infrastructure**: Supabase Auth, onboarding, profiles, dashboard, projects, skills
3. **Intelligence**: living skill graph, evidence, provider-independent AI assessment, roadmaps
4. **Opportunities**: marketplace, applications, Employer Studio, talent discovery
5. **Ecosystem**: collaboration, notifications, verification records, subscriptions
6. **Quality and launch**: security review, performance, accessibility audit, Playwright suite

## Known limitations

- Rate limiting is in-memory, so it is per instance. Use a shared store (Upstash Redis or Vercel KV) for production.
- No end-to-end browser test suite yet. Playwright is planned for Phase 2, when there are user journeys to test.

---

Project 02 of the 10-website journey · built by [Ciphercore](https://github.com/Ciphercoree)
