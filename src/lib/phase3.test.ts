import { describe, expect, it } from "vitest";
import { renderAssessmentRequest } from "./ai/prompt";
import { AssessmentOutputSchema } from "./ai/types";
import { earnsAiLevel, normaliseScores, overallLevel, type Rubric } from "./assessment/rubric";
import { planRoadmap, readiness, stageOf, type RoleSkill } from "./growth/plan";

const rubric: Rubric = {
  id: "r", slug: "demonstrated-skill", version: 1, title: "Demonstrated skill", description: "",
  criteria: [
    { id: "relevance", name: "Relevance", description: "", weight: 2, levels: ["a", "b", "c", "d"] },
    { id: "craft", name: "Craft", description: "", weight: 3, levels: ["a", "b", "c", "d"] },
    { id: "depth", name: "Depth", description: "", weight: 2, levels: ["a", "b", "c", "d"] },
    { id: "ownership", name: "Ownership", description: "", weight: 1, levels: ["a", "b", "c", "d"] },
    { id: "communication", name: "Communication", description: "", weight: 1, levels: ["a", "b", "c", "d"] },
  ],
};

describe("overallLevel", () => {
  it("is the weighted mean, rounded", () => {
    // (3*2 + 4*3 + 2*2 + 3 + 3) / 9 = 28/9 = 3.1
    expect(overallLevel(rubric, [
      { criterion_id: "relevance", level: 3 }, { criterion_id: "craft", level: 4 }, { criterion_id: "depth", level: 2 },
      { criterion_id: "ownership", level: 3 }, { criterion_id: "communication", level: 3 },
    ])).toBe(3);
  });
  it("ignores unscored criteria but needs half the weight scored", () => {
    expect(overallLevel(rubric, [{ criterion_id: "craft", level: 2 }, { criterion_id: "relevance", level: 2 }])).toBe(2); // 5/9 weight
    expect(overallLevel(rubric, [{ criterion_id: "craft", level: 4 }])).toBeNull(); // 3/9 weight
    expect(overallLevel(rubric, [])).toBeNull();
  });
  it("ignores unknown criteria and out-of-range levels", () => {
    expect(overallLevel(rubric, [{ criterion_id: "made-up", level: 4 }, { criterion_id: "craft", level: 9 }])).toBeNull();
  });
});

describe("normaliseScores", () => {
  it("returns every rubric criterion, clamped, in rubric order", () => {
    const out = normaliseScores(rubric, [{ criterion_id: "craft", level: 7, rationale: "x" }, { criterion_id: "bogus", level: 2, rationale: "y" }]);
    expect(out.map((o) => o.criterion_id)).toEqual(["relevance", "craft", "depth", "ownership", "communication"]);
    expect(out[1].level).toBe(4);
    expect(out[0].level).toBeNull();
  });
});

describe("earnsAiLevel", () => {
  it("requires adequate evidence and at least Developing", () => {
    expect(earnsAiLevel("adequate", 2)).toBe(true);
    expect(earnsAiLevel("strong", 4)).toBe(true);
    expect(earnsAiLevel("limited", 4)).toBe(false);
    expect(earnsAiLevel("insufficient", 3)).toBe(false);
    expect(earnsAiLevel("strong", 1)).toBe(false);
    expect(earnsAiLevel("strong", null)).toBe(false);
  });
});

describe("assessment output schema", () => {
  it("accepts a well-formed report and rejects a wrong sufficiency", () => {
    const ok = {
      sufficiency: "adequate", summary: "s",
      criteria: [{ criterion_id: "craft", level: 3, rationale: "r", evidence_refs: ["E1"] }],
      strengths: [], gaps: [], recommendations: [], challenges: [{ title: "t", brief: "b", difficulty: "starter" }], limitations: "",
    };
    expect(AssessmentOutputSchema.safeParse(ok).success).toBe(true);
    expect(AssessmentOutputSchema.safeParse({ ...ok, sufficiency: "certified" }).success).toBe(false);
  });
});

describe("renderAssessmentRequest", () => {
  it("tags evidence with refs, caps long text and lists rubric levels", () => {
    const text = renderAssessmentRequest({
      skill: { name: "React", category: "Software engineering" }, selfRating: "advanced", rubric,
      evidence: [{ ref: "E1", kind: "project", title: "Shop", description: "x".repeat(6000), links: ["https://github.com/a/b"] }],
    });
    expect(text).toContain('<evidence ref="E1" kind="project">');
    expect(text).toContain("[truncated]");
    expect(text).toContain("links (not opened): https://github.com/a/b");
    expect(text).toContain('<criterion id="craft" weight="3">');
  });
});

describe("roadmap planning", () => {
  const role: RoleSkill[] = [
    { skill_id: "css", name: "HTML & CSS", importance: "supporting", target: "intermediate" },
    { skill_id: "react", name: "React", importance: "core", target: "intermediate" },
  ];
  it("puts core skills first with learn → build → assess", () => {
    const plan = planRoadmap(role, []);
    expect(plan.map((m) => `${m.skill_id}:${m.kind}`)).toEqual([
      "react:learn", "react:build", "react:assess", "css:learn", "css:build", "css:assess",
    ]);
    expect(plan.every((m) => !m.met)).toBe(true);
  });
  it("marks stages met only from real data", () => {
    const plan = planRoadmap(role, [{ skill_id: "react", proficiency: "advanced", evidence_level: "self", evidence_count: 1 }]);
    const react = plan.filter((m) => m.skill_id === "react").map((m) => m.met);
    expect(react).toEqual([true, true, false]); // a high self-rating does not count as assessed
  });
  it("computes stages and readiness", () => {
    expect(stageOf(undefined)).toBe(0);
    expect(stageOf({ skill_id: "x", proficiency: "beginner", evidence_level: "ai", evidence_count: 0 })).toBe(3);
    const r = readiness(role, [{ skill_id: "react", proficiency: "beginner", evidence_level: "ai", evidence_count: 2 }]);
    expect(r).toMatchObject({ total: 2, onProfile: 1, evidenced: 1, assessed: 1 });
    expect(r.percent).toBe(67); // core weight 2*3=6 of 9
  });
});

import { buildGraph } from "./graph/build";
describe("buildGraph", () => {
  const skills = [
    { id: "us1", skill_id: "react", name: "React", category: "Eng", proficiency: "advanced", evidence_level: "self" as const, updated_at: "2026-01-01" },
    { id: "us2", skill_id: "ts", name: "TypeScript", category: "Eng", proficiency: "intermediate", evidence_level: "ai" as const, updated_at: "2026-01-02" },
    { id: "us3", skill_id: "figma", name: "Figma", category: "Design", proficiency: "beginner", evidence_level: "self" as const, updated_at: "2026-01-03" },
  ];
  it("links skills by catalogue relations and shared projects, and counts evidence", () => {
    const g = buildGraph({
      skills,
      projectSkills: [
        { project_id: "p1", skill_id: "react", title: "Shop" },
        { project_id: "p1", skill_id: "figma", title: "Shop" },
        { project_id: "p2", skill_id: "elsewhere", title: "Not mine" },
      ],
      evidenceCounts: { us2: 2 },
      assessments: { us2: { level: 3, sufficiency: "adequate", completed_at: "2026-02-01" } },
      relations: [
        { a: "react", b: "ts", a_name: "React", b_name: "TypeScript" },
        { a: "react", b: "nextjs", a_name: "React", b_name: "Next.js" },
      ],
    });
    expect(g.edges).toHaveLength(2);
    expect(g.edges.find((e) => e.kind === "project")).toMatchObject({ weight: 1 });
    const react = g.nodes.find((n) => n.id === "us1")!;
    expect(react.projects).toEqual([{ id: "p1", title: "Shop", href: undefined }]);
    expect(react.related.map((r) => `${r.name}:${r.held}`)).toEqual(["TypeScript:true", "Next.js:false"]);
    expect(g.nodes.find((n) => n.id === "us2")).toMatchObject({ evidence_count: 2, assessment: { level: 3 } });
  });
});
