/**
 * Planned launch pricing. Paid plans are not on sale yet: the page says so.
 * Change the numbers here and every place that shows them updates.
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
      "Request human review of evidence",
      "Adaptive roadmaps for several target roles",
      "Application tracking and reminders",
      "Profile insights: which skills get viewed",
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
      "Verified organisation profile",
      "Publish opportunities and challenges",
      "Search talent by skill and evidence level",
      "Shortlists and recruitment pipelines",
      "Explainable match reasons on every candidate",
      "Message candidates who opt in",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    audience: "For institutions and large organisations.",
    monthly: null,
    yearly: null,
    cta: { href: "/contact?topic=enterprise", label: "Contact us" },
    features: [
      "Everything in Employer Studio",
      "API access and integrations",
      "Custom verification workflows",
      "Issue credentials as an organisation",
      "Enterprise reporting",
      "Single sign-on and dedicated support",
    ],
  },
];
