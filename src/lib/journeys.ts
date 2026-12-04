export const journeys = {
  people: {
    label: "For people",
    steps: [
      { title: "Build your identity", body: "A short onboarding, only what the platform needs: your name, what you do, what you want to do next." },
      { title: "Attach proof to skills", body: "Link repositories, demos, designs, documents and write-ups. Every skill points at real work." },
      { title: "Get transparent feedback", body: "Submit evidence for an assessment against an open rubric. See strengths, gaps and what to practise next." },
      { title: "Grow and get found", body: "Follow a roadmap that adapts as you add evidence, and discover opportunities matched to what you have shown." },
    ],
  },
  employers: {
    label: "For employers",
    steps: [
      { title: "Set up your organisation", body: "Create a verified organisation profile so candidates know exactly who they are talking to." },
      { title: "Publish opportunities", body: "Internships, roles, freelance briefs, challenges. State the skills that matter, not proxies for them." },
      { title: "Search by demonstrated skill", body: "Filter by evidence level and skill. Never by age, gender, ethnicity or any other protected characteristic." },
      { title: "Decide with context", body: "Review the actual work, the rubric behind each assessment and every verification record before you reach out." },
    ],
  },
} as const;
export type JourneyKey = keyof typeof journeys;
