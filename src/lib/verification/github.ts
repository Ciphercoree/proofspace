/** Repository-control checks. Pure helpers, so they can be tested without the network. */

export const VERIFY_FILE = "proofspace-verification.txt";

const REPO = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/;

/** Owner and repository from a project's GitHub link, or null for anything else. */
export function parseRepo(url: string | null | undefined): { owner: string; repo: string } | null {
  const m = url ? REPO.exec(url) : null;
  if (!m || m[2] === "." || m[2] === "..") return null;
  return { owner: m[1], repo: m[2] };
}

/** The only URL the server ever fetches for a check: a fixed file on GitHub's raw host. */
export function rawFileUrl(r: { owner: string; repo: string }) {
  return `https://raw.githubusercontent.com/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.repo)}/HEAD/${VERIFY_FILE}`;
}

/** The file must contain the code and nothing else (surrounding whitespace is ignored). */
export function fileMatches(content: string, challenge: string) {
  return challenge.length > 20 && content.trim() === challenge;
}

/** A record only counts while the project still points at the repository that was checked. */
export function repoCheckStillApplies(evidenceRef: string | null, currentRepoUrl: string | null) {
  const a = parseRepo(evidenceRef);
  const b = parseRepo(currentRepoUrl);
  return Boolean(a && b && a.owner.toLowerCase() === b.owner.toLowerCase() && a.repo.toLowerCase() === b.repo.toLowerCase());
}
