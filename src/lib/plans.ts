/**
 * What each member plan includes. The database enforces the human-review cap
 * and the assessment runner enforces the assessment caps; this file is the one
 * place their numbers are written down, so the pricing page can't drift from them.
 */
export type MemberPlan = "free" | "pro";

export const MEMBER_PLANS: Record<MemberPlan, { label: string; assessmentsPerMonth: number; humanReviewsPerMonth: number }> = {
  free: { label: "Free", assessmentsPerMonth: 3, humanReviewsPerMonth: 0 },
  pro: { label: "Pro", assessmentsPerMonth: 30, humanReviewsPerMonth: 5 },
};

/** A cost guard on top of the monthly allowance, for every plan. */
export const ASSESSMENTS_PER_DAY = 5;

export function startOfMonthUtc(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export function asMemberPlan(v: unknown): MemberPlan {
  return v === "pro" ? "pro" : "free";
}

/** Null when another assessment may run; otherwise the reason it can't. Pure, so it can be tested. */
export function assessmentBlock(plan: MemberPlan, usedToday: number, usedThisMonth: number): string | null {
  const monthly = MEMBER_PLANS[plan].assessmentsPerMonth;
  if (usedThisMonth >= monthly) {
    return plan === "free"
      ? `You’ve used this month’s ${monthly} free assessments. They reset on the 1st, or Pro raises the limit to ${MEMBER_PLANS.pro.assessmentsPerMonth}.`
      : `You’ve used this month’s ${monthly} assessments. They reset on the 1st.`;
  }
  if (usedToday >= ASSESSMENTS_PER_DAY) return `You can request ${ASSESSMENTS_PER_DAY} assessments a day. Please try again tomorrow.`;
  return null;
}
