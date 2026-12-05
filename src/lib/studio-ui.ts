import "server-only";
import { redirect } from "next/navigation";
import { getStudio } from "@/lib/data/studio";

/** For Studio pages that need an organisation: sends people without one to set it up. */
export async function needOrg(next: string) {
  const s = await getStudio(next);
  if (!s.member) redirect("/studio");
  return { ...s, member: s.member, org: s.member.org, isOwner: s.member.role === "owner" };
}
