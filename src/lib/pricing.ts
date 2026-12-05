/**
 * Pricing, shown on /pricing and in-app. Features list only what is built.
 * The pricing page adds a notice for whether paid plans are on sale (see billingMode).
 * Keep these numbers equal to the Stripe prices configured in the environment.
 */
export type Plan = {
  id: string;
  name: string;
  audience: string;
  monthly: number | null; // null = custom
  yearly: number | null; // per month, billed yearly
  unit?: string;
  cta: { href: string; label: string };
  featured?: boolean;
  features: string[];
};

export const plans: Plan[] = [
  {
    id: "free",
    name: "Free",
    audience: "Everything you need to build a profile backed by evidence.",
    monthly: 0,
    yearly: 0,
    cta: { href: "/join", label: "Join early access" },
    features: [
      "Public profile and living skill graph",
      "Unlimited projects and evidence",
      "3 AI assessments a month",
      "A personal development roadmap",
      "Repository checks and organisation credentials",
      "Browse and apply to opportunities",
      "Export or delete your data any time",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    audience: "For people actively growing or job-hunting.",
    monthly: 9,
    yearly: 7,
    featured: true,
    cta: { href: "/join?plan=pro", label: "Join the Pro waitlist" },
    features: [
      "Everything in Free",
      "30 AI assessments a month",
      "5 human reviews of your evidence a month",
      "Cancel any time from the billing portal",
    ],
  },
  {
    id: "studio",
    name: "Employer Studio",
    audience: "For teams hiring on demonstrated skill.",
    monthly: 79,
    yearly: 65,
    unit: "per seat",
    cta: { href: "/contact?topic=employer", label: "Talk to us" },
    features: [
      "Unlimited open opportunities",
      "Choose your number of seats",
      "Search talent by skill and evidence level",
      "Pipelines, shortlists and messages with applicants",
      "Explainable match reasons on every candidate",
      "Issue credentials to members",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    audience: "Planned, for institutions and large organisations. Tell us what you need.",
    monthly: null,
    yearly: null,
    cta: { href: "/contact?topic=enterprise", label: "Contact us" },
    features: [
      "Everything in Employer Studio",
      "Planned: API access and integrations",
      "Planned: custom verification workflows",
      "Planned: reporting",
      "Planned: single sign-on",
    ],
  },
];

export function planPrice(id: "pro" | "studio") {
  const p = plans.find((x) => x.id === id)!;
  return { monthly: p.monthly ?? 0, yearly: p.yearly ?? 0 };
}
