import type { ReactionKind, ReportReason, ReportTarget } from "@/lib/db/types";

export const REACTIONS: Record<ReactionKind, string> = {
  useful: "Useful",
  well_built: "Well built",
  learned: "Learned something",
};
export const REACTION_KEYS = Object.keys(REACTIONS) as ReactionKind[];

export const REPORT_REASONS: Record<ReportReason, string> = {
  spam: "Spam or advertising",
  harassment: "Harassment or abuse",
  misleading: "Misleading or fake claims",
  impersonation: "Pretending to be someone else",
  inappropriate: "Inappropriate content",
  other: "Something else",
};
export const REPORT_REASON_KEYS = Object.keys(REPORT_REASONS) as ReportReason[];
export const REPORT_TARGETS: ReportTarget[] = ["profile", "project", "comment", "opportunity", "organization"];
