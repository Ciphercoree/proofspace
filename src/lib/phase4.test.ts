import { describe, expect, it } from "vitest";
import { matchOpportunity, matchStage, rankCandidates, type Candidate } from "@/lib/matching/match";

const ts = { skill_id: "ts", name: "TypeScript", importance: "required" as const };
const sql = { skill_id: "sql", name: "SQL", importance: "required" as const };
const figma = { skill_id: "figma", name: "Figma", importance: "nice" as const };

describe("matchStage", () => {
  it("reads the ladder without inferring anything", () => {
    expect(matchStage(undefined)).toBe("missing");
    expect(matchStage({ skill_id: "ts", evidence_level: "self", evidence_count: 0 })).toBe("claimed");
    expect(matchStage({ skill_id: "ts", evidence_level: "self", evidence_count: 2 })).toBe("evidenced");
    expect(matchStage({ skill_id: "ts", evidence_level: "ai", evidence_count: 0 })).toBe("assessed");
  });
});

describe("matchOpportunity", () => {
  it("returns null when a listing names no skills", () => {
    const m = matchOpportunity([], []);
    expect(m.score).toBeNull();
  });

  it("weights required skills double and explains every line", () => {
    const m = matchOpportunity([figma, ts, sql], [
      { skill_id: "ts", evidence_level: "ai", evidence_count: 1 },
      { skill_id: "figma", evidence_level: "self", evidence_count: 0 },
    ]);
    // earned: ts 2*1 + sql 0 + figma 1*.35 = 2.35 of 5
    expect(m.score).toBe(47);
    expect(m.requiredHeld).toBe(1);
    expect(m.requiredTotal).toBe(2);
    expect(m.summary).toBe("You have 1 of 2 required skills.");
    expect(m.lines.map((l) => l.name)).toEqual(["SQL", "TypeScript", "Figma"]);
    expect(m.lines.find((l) => l.name === "SQL")?.reason).toMatch(/not on your profile/);
  });

  it("scores 100 only when every skill is assessed", () => {
    const held = [ts, sql].map((s) => ({ skill_id: s.skill_id, evidence_level: "ai" as const, evidence_count: 1 }));
    expect(matchOpportunity([ts, sql], held).score).toBe(100);
    expect(matchOpportunity([ts, sql], held.map((h) => ({ ...h, evidence_level: "self" as const }))).score).toBe(65);
  });
});

describe("rankCandidates", () => {
  const q = [{ skill_id: "ts", name: "TypeScript" }, { skill_id: "sql", name: "SQL" }];
  const c = (username: string, skills: Candidate["skills"], projects = 0): Candidate => ({
    user_id: username, username, skills, projects_with_skills: projects,
  });

  it("orders by coverage, then evidence, then projects, then username", () => {
    const ranked = rankCandidates(q, [
      c("zed", [{ skill_id: "ts", evidence_level: "verified" }]),
      c("bob", [{ skill_id: "ts", evidence_level: "self" }, { skill_id: "sql", evidence_level: "self" }]),
      c("amy", [{ skill_id: "ts", evidence_level: "self" }, { skill_id: "sql", evidence_level: "self" }]),
      c("cat", [{ skill_id: "ts", evidence_level: "ai" }, { skill_id: "sql", evidence_level: "self" }]),
      c("dan", [{ skill_id: "ts", evidence_level: "self" }, { skill_id: "sql", evidence_level: "self" }], 2),
      c("nobody", [{ skill_id: "go", evidence_level: "verified" }]),
    ]);
    expect(ranked.map((r) => r.username)).toEqual(["cat", "dan", "amy", "bob", "zed"]);
  });

  it("respects a minimum evidence level and says why a skill didn't count", () => {
    const ranked = rankCandidates(q, [
      c("amy", [{ skill_id: "ts", evidence_level: "ai" }, { skill_id: "sql", evidence_level: "self" }]),
      c("bob", [{ skill_id: "ts", evidence_level: "self" }]),
    ], "ai");
    expect(ranked.map((r) => r.username)).toEqual(["amy"]);
    expect(ranked[0].matched).toBe(1);
    expect(ranked[0].reasons).toContain("SQL: Self-reported, below the minimum you set");
  });

  it("only ever reads skills, evidence and project counts", () => {
    // Extra fields on a candidate must not change the result.
    const base = c("amy", [{ skill_id: "ts", evidence_level: "ai" }]);
    const noisy = { ...base, age: 52, gender: "x", location: "Lagos" } as Candidate;
    expect(rankCandidates(q, [noisy])).toEqual(rankCandidates(q, [base]));
  });

  it("returns nothing for an empty search", () => {
    expect(rankCandidates([], [c("amy", [{ skill_id: "ts", evidence_level: "ai" }])])).toEqual([]);
  });
});

import { cleanSearch, isPastDeadline } from "@/lib/opportunities";

describe("cleanSearch", () => {
  it("strips characters PostgREST treats as filter syntax", () => {
    expect(cleanSearch("react),status.eq.draft,(title")).toBe("react status eq draft title");
    expect(cleanSearch("50%_off*")).toBe("50 off");
    expect(cleanSearch(null)).toBe("");
    expect(cleanSearch("a".repeat(200)).length).toBe(80);
  });
});

describe("isPastDeadline", () => {
  const today = new Date("2026-12-05T12:00:00Z");
  it("treats the deadline day itself as still open", () => {
    expect(isPastDeadline("2026-12-05", today)).toBe(false);
    expect(isPastDeadline("2026-12-04", today)).toBe(true);
    expect(isPastDeadline(null, today)).toBe(false);
  });
});
