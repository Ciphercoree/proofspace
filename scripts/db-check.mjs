// Usage: npm run test:db  (no Docker or Supabase account needed)
// Applies the PROOFSPACE migrations to PGlite with a minimal Supabase stand-in
// (roles, auth.users/auth.uid(), storage.buckets/objects/foldername) and
// exercises the RLS policies and guard triggers.
import { PGlite } from "@electric-sql/pglite";
import { citext } from "@electric-sql/pglite/contrib/citext";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = process.argv[2] ?? fileURLToPath(new URL("../supabase/migrations", import.meta.url));
const db = new PGlite({ extensions: { citext } });

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner uuid);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant execute on all functions in schema auth, storage to anon, authenticated, service_role;
  grant all on all tables in schema storage to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);

for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  await db.exec(readFileSync(join(dir, f), "utf8"));
  console.log("applied", f);
}

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) pass++; else fail++; console.log(cond ? "  PASS" : "  FAIL", name); };

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";

async function as(who, fn) {
  const role = who === "anon" ? "anon" : who === "service" ? "service_role" : "authenticated";
  const claims = who === "anon" ? { role: "anon" } : who === "service" ? { role: "service_role" } : { sub: who, role: "authenticated" };
  await db.exec(`reset role; select set_config('request.jwt.claims', '${JSON.stringify(claims)}', false); set role ${role};`);
  try { return await fn(); } finally { await db.exec("reset role;"); }
}
const q = async (sql, params) => (await db.query(sql, params)).rows;
const throws = async (fn) => { try { await fn(); return false; } catch { return true; } };

// Sign-ups create profiles
await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values
  ('${A}', 'a@x.test', '{"display_name":"Ada"}'), ('${B}', 'b@x.test', '{}'), ('${C}', 'c@x.test', '{}')`);
ok("trigger creates a profile per auth user", (await q("select count(*)::int n from public.profiles"))[0].n === 3);
ok("display name copied from sign-up metadata", (await q(`select display_name from public.profiles where id='${A}'`))[0].display_name === "Ada");
ok("skill catalogue seeded", (await q("select count(*)::int n from public.skills"))[0].n >= 60);

console.log("profiles");
await as(A, () => q(`update public.profiles set username='ada', visibility='public', onboarded_at=now() where id='${A}'`));
await as(B, () => q(`update public.profiles set username='bob', onboarded_at=now() where id='${B}'`)); // stays private
await as(C, () => q(`update public.profiles set username='cyd' where id='${C}'`)); // not onboarded
ok("user cannot promote own role", await as(A, () => throws(() => q(`update public.profiles set role='admin' where id='${A}'`))));
await as(A, () => q(`update public.profiles set display_name='hacked' where id='${B}'`));
ok("user cannot edit someone else's profile", (await q(`select display_name from public.profiles where id='${B}'`))[0].display_name === null);
const anonProfiles = await as("anon", () => q("select username from public.profiles"));
ok("anon sees only public onboarded profiles", anonProfiles.length === 1 && anonProfiles[0].username === "ada");
ok("member sees own private profile", (await as(B, () => q("select username from public.profiles"))).some((r) => r.username === "bob"));
ok("invalid username rejected by db", await as(A, () => throws(() => q(`update public.profiles set username='-bad' where id='${A}'`))));
ok("non-https website rejected by db", await as(A, () => throws(() => q(`update public.profiles set website='javascript:alert(1)' where id='${A}'`))));
ok("anon cannot update profiles", (await as("anon", () => q(`update public.profiles set display_name='x' returning id`))).length === 0);

console.log("skills");
const [ts] = await q("select id from public.skills where slug='typescript'");
const [py] = await q("select id from public.skills where slug='python'");
await as(A, () => q(`insert into public.user_skills (user_id, skill_id, evidence_level) values ('${A}', '${ts.id}', 'verified')`));
ok("self-insert of 'verified' is forced to 'self'", (await q(`select evidence_level from public.user_skills where user_id='${A}'`))[0].evidence_level === "self");
ok("user cannot raise evidence level", await as(A, () => throws(() => q(`update public.user_skills set evidence_level='ai' where user_id='${A}'`))));
ok("user cannot add skills to another user", await as(A, () => throws(() => q(`insert into public.user_skills (user_id, skill_id) values ('${B}', '${py.id}')`))));
await as("service", () => q(`update public.user_skills set evidence_level='ai' where user_id='${A}'`));
ok("service role can record an assessment", (await q(`select evidence_level from public.user_skills where user_id='${A}'`))[0].evidence_level === "ai");
await as(B, () => q(`insert into public.user_skills (user_id, skill_id) values ('${B}', '${py.id}')`));
ok("anon sees skills of public profiles only", (await as("anon", () => q("select user_id from public.user_skills"))).every((r) => r.user_id === A));
await as(A, () => q(`update public.user_skills set is_public=false where user_id='${A}'`));
ok("hidden skill not visible to anon", (await as("anon", () => q("select 1 from public.user_skills"))).length === 0);
ok("custom skill must be attributed to self", await as(A, () => throws(() => q(`insert into public.skills (slug, name, created_by) values ('x-skill','X', '${B}')`))));
ok("custom skill insert works", (await as(A, () => q(`insert into public.skills (slug, name, created_by) values ('a-skill','A skill', '${A}') returning id`))).length === 1);
ok("anon cannot add skills", await as("anon", () => throws(() => q(`insert into public.skills (slug, name) values ('anon-skill','Anon')`))));

console.log("projects");
const [pA] = await as(A, () => q(`insert into public.projects (owner_id, slug, title) values ('${A}', 'demo', 'Demo') returning id, published_at`));
ok("draft has no published_at", pA.published_at === null);
ok("anon cannot see drafts", (await as("anon", () => q("select 1 from public.projects"))).length === 0);
ok("cannot create a project for someone else", await as(A, () => throws(() => q(`insert into public.projects (owner_id, slug, title) values ('${B}', 'x', 'X')`))));
await as(A, () => q(`update public.projects set status='published' where id='${pA.id}'`));
ok("publishing stamps published_at", (await q(`select published_at from public.projects where id='${pA.id}'`))[0].published_at !== null);
ok("anon sees published project of public profile", (await as("anon", () => q("select id from public.projects"))).length === 1);
const [pB] = await as(B, () => q(`insert into public.projects (owner_id, slug, title, status) values ('${B}', 'secret', 'Secret', 'published') returning id`));
ok("published project of private profile stays hidden", !(await as("anon", () => q("select id from public.projects"))).some((r) => r.id === pB.id));
ok("other member cannot edit project", (await as(B, () => q(`update public.projects set title='pwn' where id='${pA.id}' returning id`))).length === 0);
ok("other member cannot delete project", (await as(B, () => q(`delete from public.projects where id='${pA.id}' returning id`))).length === 0);
ok("end before start rejected", await as(A, () => throws(() => q(`update public.projects set started_on='2026-05-01', completed_on='2026-01-01' where id='${pA.id}'`))));
await as(A, () => q(`insert into public.project_skills values ('${pA.id}', '${ts.id}')`));
ok("non-owner cannot link skills", await as(B, () => throws(() => q(`insert into public.project_skills values ('${pA.id}', '${py.id}')`))));
ok("anon reads skills of public project", (await as("anon", () => q("select 1 from public.project_skills"))).length === 1);
await as(A, () => q(`insert into public.project_assets (project_id, kind, storage_path, file_name, mime_type, size_bytes) values ('${pA.id}', 'image', '${A}/${pA.id}/f.png', 'f.png', 'image/png', 10)`));
ok("bad mime type rejected", await as(A, () => throws(() => q(`insert into public.project_assets (project_id, kind, storage_path, file_name, mime_type, size_bytes) values ('${pA.id}', 'image', '${A}/${pA.id}/g.svg', 'g.svg', 'image/svg+xml', 10)`))));
ok("non-owner cannot add assets", await as(B, () => throws(() => q(`insert into public.project_assets (project_id, kind, storage_path, file_name, mime_type, size_bytes) values ('${pA.id}', 'image', '${B}/${pA.id}/h.png', 'h.png', 'image/png', 10)`))));

console.log("collaborators");
ok("cannot invite yourself", await as(A, () => throws(() => q(`insert into public.project_collaborators (project_id, user_id) values ('${pA.id}', '${A}')`))));
ok("non-owner cannot invite", await as(C, () => throws(() => q(`insert into public.project_collaborators (project_id, user_id) values ('${pA.id}', '${C}')`))));
await as(A, () => q(`insert into public.project_collaborators (project_id, user_id, role, status) values ('${pA.id}', '${B}', 'Designer', 'accepted')`));
ok("invite always starts as 'invited'", (await q(`select status from public.project_collaborators`))[0].status === "invited");
ok("invitee sees the invitation", (await as(B, () => q("select 1 from public.project_collaborators"))).length === 1);
ok("invitee cannot change own role", await as(B, () => throws(() => q(`update public.project_collaborators set role='Lead' where user_id='${B}'`))));
ok("anon does not see pending invitations", (await as("anon", () => q(`select * from public.project_collaborator_list('${pA.id}')`))).length === 0);
await as(B, () => q(`update public.project_collaborators set status='accepted' where user_id='${B}'`));
ok("invitee can accept", (await q(`select status from public.project_collaborators`))[0].status === "accepted");
ok("anon sees accepted collaborator on public project", (await as("anon", () => q(`select username from public.project_collaborator_list('${pA.id}')`)))[0]?.username === "bob");
ok("anon sees no collaborators of a hidden project", (await as("anon", () => q(`select * from public.project_collaborator_list('${pB.id}')`))).length === 0);
ok("anon cannot call find_member", await as("anon", () => throws(() => q(`select * from public.find_member('bob')`))));
ok("member can find onboarded member", (await as(A, () => q(`select username from public.find_member('BOB')`)))[0]?.username === "bob");
ok("find_member skips unfinished profiles", (await as(A, () => q(`select * from public.find_member('cyd')`))).length === 0);
ok("find_member exposes no private fields", Object.keys((await as(A, () => q(`select * from public.find_member('bob')`)))[0]).join() === "id,username,display_name");

console.log("storage");
const ins = (who, bucket, name) => as(who, () => throws(() => q(`insert into storage.objects (bucket_id, name) values ('${bucket}', '${name}')`)));
ok("owner can upload avatar to own folder", !(await ins(A, "avatars", `${A}/me.png`)));
ok("cannot upload into another user's avatar folder", await ins(A, "avatars", `${B}/me.png`));
ok("owner can upload project media", !(await ins(A, "project-media", `${A}/${pA.id}/f.png`)));
ok("cannot upload media into another user's folder", await ins(B, "project-media", `${A}/${pA.id}/x.png`));
ok("anon cannot upload", await ins("anon", "avatars", `${A}/y.png`));
await ins(B, "project-media", `${B}/${pB.id}/s.png`);
const anonFiles = await as("anon", () => q("select name from storage.objects where bucket_id='project-media'"));
ok("anon reads public project media only", anonFiles.length === 1 && anonFiles[0].name.startsWith(A));
ok("odd paths don't break the public-media policy", !(await ins(A, "project-media", `${A}/not-a-uuid/z.png`)) && (await as("anon", () => q("select 1 from storage.objects"))).length >= 1);

console.log("account deletion");
await q(`delete from auth.users where id='${A}'`);
const left = await q(`select (select count(*) from public.profiles where id='${A}')::int p, (select count(*) from public.projects where owner_id='${A}')::int pr, (select count(*) from public.user_skills where user_id='${A}')::int s, (select count(*) from public.project_collaborators where project_id='${pA.id}')::int c`);
ok("deleting the auth user cascades everything", Object.values(left[0]).every((n) => n === 0));
ok("custom skill survives with author cleared", (await q("select created_by from public.skills where slug='a-skill'"))[0].created_by === null);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
