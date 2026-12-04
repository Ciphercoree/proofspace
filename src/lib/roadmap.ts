/** The public build roadmap. Update `status` as phases ship. */
export const phases = [
  { n: 1, name: "Product foundation", items: "Brand, design system, public website, contact and early access", status: "in-progress" },
  { n: 2, name: "User infrastructure", items: "Accounts, onboarding, profiles, dashboard, projects, skills", status: "planned" },
  { n: 3, name: "Intelligence", items: "Living skill graph, evidence, AI assessment, roadmaps", status: "planned" },
  { n: 4, name: "Opportunities", items: "Marketplace, applications, Employer Studio, talent discovery", status: "planned" },
  { n: 5, name: "Ecosystem", items: "Collaboration, notifications, verification, subscriptions", status: "planned" },
  { n: 6, name: "Quality and launch", items: "Security review, performance, accessibility audit, launch", status: "planned" },
] as const;
