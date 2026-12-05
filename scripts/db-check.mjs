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

console.log("phase 3: catalogue");
ok("skill relations seeded", (await q("select count(*)::int n from public.skill_relations"))[0].n >= 50);
ok("career roles seeded", (await q("select count(*)::int n from public.career_roles"))[0].n === 10);
ok("every role has core skills", (await q("select count(*)::int n from public.career_roles r where not exists (select 1 from public.role_skills s where s.role_id = r.id and s.importance = 'core')"))[0].n === 0);
const [rubric] = await q("select id, jsonb_array_length(criteria) n from public.assessment_rubrics where slug='demonstrated-skill'");
ok("rubric v1 seeded with 5 criteria", rubric?.n === 5);
ok("anon can read rubrics and roles", (await as("anon", () => q("select 1 from public.assessment_rubrics"))).length === 1 && (await as("anon", () => q("select 1 from public.career_roles"))).length === 10);

console.log("phase 3: evidence");
await as(A, () => q(`update public.user_skills set is_public=true where user_id='${A}'`));
const [usA] = await q(`select id from public.user_skills where user_id='${A}'`);
const [usB] = await q(`select id from public.user_skills where user_id='${B}'`);
const addEv = (who, us, extra) => as(who, () => throws(() => q(`insert into public.skill_evidence (user_skill_id, user_id, kind, title, url, note, project_id) values ('${us}', '${who}', ${extra})`)));
ok("owner adds a note", !(await addEv(A, usA.id, `'note', 'Wrote the checkout', null, 'Built and tested the checkout flow end to end.', null`)));
ok("owner adds a link", !(await addEv(A, usA.id, `'link', 'Talk', 'https://example.com/talk', null, null`)));
ok("non-https link rejected", await addEv(A, usA.id, `'link', 'Bad', 'http://example.com', null, null`));
ok("cannot attach evidence to someone else's skill", await addEv(A, usB.id, `'note', 'x', null, 'not mine at all here', null`));
ok("cannot cite a project you have no part in", await addEv(C, (await q(`insert into public.user_skills (user_id, skill_id) values ('${C}', '${ts.id}') returning id`))[0].id, `'project', 'Demo', null, null, '${pA.id}'`));
ok("accepted collaborator can cite the project", !(await addEv(B, usB.id, `'project', 'Demo', null, null, '${pA.id}'`)));
ok("user_id must be yourself", await as(A, () => throws(() => q(`insert into public.skill_evidence (user_skill_id, user_id, kind, title, note) values ('${usA.id}', '${B}', 'note', 'x', 'spoofing the author here')`))));
ok("anon sees evidence of a public skill", (await as("anon", () => q(`select 1 from public.skill_evidence where user_skill_id='${usA.id}'`))).length === 2);
ok("anon sees no evidence of a private profile", (await as("anon", () => q(`select 1 from public.skill_evidence where user_skill_id='${usB.id}'`))).length === 0);
ok("others cannot delete your evidence", (await as(B, () => q(`delete from public.skill_evidence where user_skill_id='${usA.id}' returning id`))).length === 0);

console.log("phase 3: assessments");
const fake = `insert into public.assessments (user_id, user_skill_id, skill_id, rubric_id, status, result, overall_level, sufficiency) values ('${A}', '${usA.id}', '${ts.id}', '${rubric.id}', 'completed', '{}', 4, 'strong')`;
ok("member cannot write an assessment", await as(A, () => throws(() => q(fake))));
ok("anon cannot write an assessment", await as("anon", () => throws(() => q(fake))));
await as("service", () => q(fake));
await as("service", () => q(`insert into public.assessments (user_id, user_skill_id, skill_id, rubric_id) values ('${A}', '${usA.id}', '${ts.id}', '${rubric.id}')`));
ok("completed assessment needs a result", await as("service", () => throws(() => q(`insert into public.assessments (user_id, user_skill_id, skill_id, rubric_id, status) values ('${A}', '${usA.id}', '${ts.id}', '${rubric.id}', 'completed')`))));
ok("owner reads own assessments", (await as(A, () => q("select 1 from public.assessments"))).length === 2);
ok("member cannot update an assessment", (await as(A, () => q(`update public.assessments set overall_level=1 returning id`))).length === 0);
ok("anon sees only completed assessments of public skills", (await as("anon", () => q("select status from public.assessments"))).every((r) => r.status === "completed"));
ok("other members can't see private-profile assessments", (await as(C, () => q(`select 1 from public.assessments where user_id='${B}'`))).length === 0);
ok("anon cannot call can_cite_project", await as("anon", () => throws(() => q(`select public.can_cite_project('${pA.id}')`))));

console.log("phase 3: roadmaps");
const [role] = await q("select id from public.career_roles where slug='frontend-developer'");
const [rmA] = await as(A, () => q(`insert into public.roadmaps (user_id, role_id) values ('${A}', ${role.id}) returning id`));
ok("only one active roadmap", await as(A, () => throws(() => q(`insert into public.roadmaps (user_id, role_id) values ('${A}', ${role.id})`))));
ok("cannot create a roadmap for someone else", await as(A, () => throws(() => q(`insert into public.roadmaps (user_id, role_id) values ('${B}', ${role.id})`))));
const [mA] = await as(A, () => q(`insert into public.roadmap_milestones (roadmap_id, user_id, kind, source, title) values ('${rmA.id}', '${A}', 'custom', 'custom', 'Step') returning id`));
await as(A, () => q(`update public.roadmap_milestones set status='done' where id='${mA.id}'`));
ok("done stamps completed_at", (await q(`select completed_at from public.roadmap_milestones where id='${mA.id}'`))[0].completed_at !== null);
await as(A, () => q(`update public.roadmap_milestones set status='todo' where id='${mA.id}'`));
ok("undoing clears completed_at", (await q(`select completed_at from public.roadmap_milestones where id='${mA.id}'`))[0].completed_at === null);
ok("cannot add steps to someone else's roadmap", await as(B, () => throws(() => q(`insert into public.roadmap_milestones (roadmap_id, user_id, kind, source, title) values ('${rmA.id}', '${B}', 'custom', 'custom', 'x')`))));
ok("roadmaps are private", (await as(B, () => q("select 1 from public.roadmaps"))).length === 0 && (await as("anon", () => q("select 1 from public.roadmap_milestones"))).length === 0);
ok("others cannot edit your steps", (await as(B, () => q(`update public.roadmap_milestones set status='done' returning id`))).length === 0);

console.log("account deletion");
await q(`delete from auth.users where id='${A}'`);
const left = await q(`select (select count(*) from public.profiles where id='${A}')::int p, (select count(*) from public.projects where owner_id='${A}')::int pr, (select count(*) from public.user_skills where user_id='${A}')::int s, (select count(*) from public.project_collaborators where project_id='${pA.id}')::int c`);
ok("deleting the auth user cascades everything", Object.values(left[0]).every((n) => n === 0));
ok("account deletion removes assessments and roadmaps", (await q(`select (select count(*) from public.assessments where user_id='${A}')::int + (select count(*) from public.roadmaps where user_id='${A}')::int n`))[0].n === 0);
ok("custom skill survives with author cleared", (await q("select created_by from public.skills where slug='a-skill'"))[0].created_by === null);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
