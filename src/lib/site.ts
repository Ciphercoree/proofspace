export const site = {
  name: "PROOFSPACE",
  shortName: "ProofSpace",
  tagline: "Your Potential. Proven.",
  description:
    "PROOFSPACE is a proof-of-work platform for skills: show what you can actually do, get transparent feedback on your work, and find opportunities that match demonstrated ability.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  github: "https://github.com/Ciphercoree",
} as const;

export const navLinks = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/talent", label: "Talent" },
  { href: "/projects", label: "Projects" },
  { href: "/opportunities", label: "Opportunities" },
  { href: "/pricing", label: "Pricing" },
] as const;

export const footerLinks = {
  Product: [
    { href: "/how-it-works", label: "How it works" },
    { href: "/talent", label: "Explore talent" },
    { href: "/projects", label: "Explore projects" },
    { href: "/opportunities", label: "Opportunities" },
    { href: "/pricing", label: "Pricing" },
  ],
  Company: [
    { href: "/about", label: "About" },
    { href: "/contact", label: "Contact" },
    { href: "/join", label: "Early access" },
  ],
  Legal: [
    { href: "/legal/privacy", label: "Privacy policy" },
    { href: "/legal/terms", label: "Terms of service" },
    { href: "/legal/cookies", label: "Cookie policy" },
    { href: "/legal/community", label: "Community guidelines" },
  ],
} as const;
