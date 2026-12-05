import Link from "next/link";
import { Trash2 } from "lucide-react";
import { deleteComment, toggleReaction } from "@/app/community/actions";
import { CommentForm } from "@/components/community/CommentForm";
import { ReportForm } from "@/components/community/ReportForm";
import { Avatar } from "@/components/ui/Avatar";
import { PendingButton } from "@/components/ui/PendingButton";
import { getProfile, getUser } from "@/lib/auth/dal";
import { REACTIONS, REACTION_KEYS } from "@/lib/community";
import type { ReactionKind } from "@/lib/db/types";
import { avatarUrl, supabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

type CommentRow = {
  id: string; author_id: string; body: string; created_at: string; edited_at: string | null;
  username: string; display_name: string | null; avatar_path: string | null; author_public: boolean;
};

const fmt = (d: string) => new Date(d).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });

/**
 * Reactions and comments on a public project, for the current visitor. Reaction
 * counts are shown only to the author; comments from people the visitor blocked are hidden.
 */
export async function ProjectCommunity({ projectId, ownerId, allowComments, ownerUsername }: { projectId: string; ownerId: string; allowComments: boolean; ownerUsername: string }) {
  if (!supabaseConfigured) return null;
  const [user, db] = await Promise.all([getUser(), createClient()]);
  const me = user ? await getProfile() : null;
  const isOwner = user?.id === ownerId;
  const canEngage = Boolean(user && me?.onboarded_at && !isOwner);

  const [{ data: commentData }, { data: reactionData }, { data: blockData }] = await Promise.all([
    db.rpc("project_comment_list", { p: projectId }),
    user ? db.from("project_reactions").select("user_id, kind").eq("project_id", projectId) : Promise.resolve({ data: [] }),
    user ? db.from("blocks").select("blocked_id").eq("blocker_id", user.id) : Promise.resolve({ data: [] }),
  ]);
  const blocked = new Set(((blockData ?? []) as { blocked_id: string }[]).map((b) => b.blocked_id));
  const comments = ((commentData ?? []) as CommentRow[]).filter((c) => !blocked.has(c.author_id));
  const reactions = (reactionData ?? []) as { user_id: string; kind: ReactionKind }[];
  const mine = new Set(reactions.filter((r) => r.user_id === user?.id).map((r) => r.kind));
  const counts = Object.fromEntries(REACTION_KEYS.map((k) => [k, reactions.filter((r) => r.kind === k).length])) as Record<ReactionKind, number>;

  return (
    <section id="comments" className="mt-20 scroll-mt-28 border-t border-line pt-12" aria-labelledby="feedback-h">
      <h2 id="feedback-h" className="text-2xl font-bold tracking-tight">Feedback</h2>

      <div className="mt-6">
        {isOwner ? (
          <div>
            <ul className="flex flex-wrap gap-2 text-sm">
              {REACTION_KEYS.map((k) => (
                <li key={k} className="rounded-full border border-line px-3.5 py-2 text-fg-muted">{REACTIONS[k]} · {counts[k]}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-fg-faint">Only you see these counts. Visitors can leave a reaction but never see totals.</p>
          </div>
        ) : canEngage ? (
          <div>
            <ul className="flex flex-wrap gap-2">
              {REACTION_KEYS.map((k) => (
                <li key={k}>
                  <form action={toggleReaction}>
                    <input type="hidden" name="project_id" value={projectId} />
                    <input type="hidden" name="kind" value={k} />
                    <input type="hidden" name="on" value={mine.has(k) ? "1" : "0"} />
                    <PendingButton
                      aria-pressed={mine.has(k)}
                      className={`rounded-full border px-3.5 py-2 text-sm transition-colors ${mine.has(k) ? "border-volt bg-volt/15 text-fg" : "border-line text-fg-muted hover:text-fg"}`}
                    >
                      {REACTIONS[k]}
                    </PendingButton>
                  </form>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-fg-faint">Reactions go privately to the author. There are no public counts.</p>
          </div>
        ) : !user ? (
          <p className="text-sm text-fg-muted">
            <Link href={`/login?next=/u/${ownerUsername}`} className="text-volt-bright underline-offset-4 hover:underline">Log in</Link> to leave feedback.
          </p>
        ) : null}
      </div>

      <div className="mt-10">
        <h3 className="text-lg font-bold">Comments{comments.length ? ` (${comments.length})` : ""}</h3>
        {comments.length ? (
          <ul className="mt-5 space-y-5">
            {comments.map((c) => {
              const name = c.display_name ?? `@${c.username}`;
              const canDelete = user && (user.id === c.author_id || isOwner);
              return (
                <li key={c.id} className="flex gap-3">
                  <Avatar name={name} src={avatarUrl(c.avatar_path)} className="size-9 text-xs" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      {c.author_public ? <Link href={`/u/${c.username}`} className="font-semibold hover:text-volt-bright">{name}</Link> : <span className="font-semibold">{name}</span>}
                      {c.author_id === ownerId && <span className="ml-2 rounded-full bg-fg/[0.07] px-2 py-0.5 text-[0.65rem] text-fg-muted">Author</span>}
                      <span className="ml-2 text-xs text-fg-faint">{fmt(c.created_at)}{c.edited_at ? " · edited" : ""}</span>
                    </p>
                    <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-fg-muted">{c.body}</p>
                    <div className="mt-2 flex flex-wrap items-start gap-4">
                      {canDelete && (
                        <form action={deleteComment}>
                          <input type="hidden" name="id" value={c.id} />
                          <PendingButton className="inline-flex items-center gap-1.5 text-xs text-fg-faint hover:text-danger">
                            <Trash2 className="size-3.5" aria-hidden /> Delete
                          </PendingButton>
                        </form>
                      )}
                      {user && user.id !== c.author_id && <ReportForm targetType="comment" targetId={c.id} />}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-fg-faint">No comments yet.</p>
        )}
        <div className="mt-8">
          {!allowComments ? (
            <p className="text-sm text-fg-faint">The author has turned comments off for this project.</p>
          ) : canEngage ? (
            <CommentForm projectId={projectId} />
          ) : null}
        </div>
      </div>

      {user && !isOwner && (
        <div className="mt-10">
          <ReportForm targetType="project" targetId={projectId} label="Report this project" />
        </div>
      )}
    </section>
  );
}
