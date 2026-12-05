/** The public build roadmap. Update `status` as phases ship. */
export const phases = [
  { n: 1, name: "Product foundation", items: "Brand, design system, public website, contact and early access", status: "built" },
  { n: 2, name: "User infrastructure", items: "Accounts, onboarding, profiles, dashboard, projects, skills", status: "built" },
  { n: 3, name: "Intelligence", items: "Living skill graph, evidence, AI assessment, roadmaps", status: "built" },
  { n: 4, name: "Opportunities", items: "Marketplace, applications, Employer Studio, talent discovery", status: "built" },
  { n: 5, name: "Ecosystem", items: "Following, feedback and moderation, notifications, verification, subscriptions", status: "in-progress" },
  { n: 6, name: "Quality and launch", items: "Security review, performance, accessibility audit, launch", status: "planned" },
] as const;
