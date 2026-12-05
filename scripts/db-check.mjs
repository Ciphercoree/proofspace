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

console.log("phase 4: organizations");
const D = "00000000-0000-4000-8000-00000000000d";
const E = "00000000-0000-4000-8000-00000000000e";
await db.exec(`insert into auth.users (id, email) values ('${D}', 'd@x.test'), ('${E}', 'e@x.test')`);
await as(D, () => q(`update public.profiles set username='dee', onboarded_at=now() where id='${D}'`));
await as(E, () => q(`update public.profiles set username='eve', onboarded_at=now() where id='${E}'`));
const [org] = await as(D, () => q(`insert into public.organizations (slug, name, plan, verified_at) values ('acme', 'Acme', 'studio', now()) returning id, plan, verified_at, created_by`));
ok("org plan and verification can't be self-granted", org.plan === "early_access" && org.verified_at === null && org.created_by === D);
ok("creator becomes owner", (await q(`select role from public.org_members where org_id='${org.id}' and user_id='${D}'`))[0]?.role === "owner");
ok("one organization per person", await as(D, () => throws(() => q(`insert into public.organizations (slug, name) values ('acme2', 'Acme 2')`))));
ok("unfinished profiles can't create orgs", await as(C, () => throws(() => q(`insert into public.organizations (slug, name) values ('cco', 'C Co')`))));
ok("owner can't upgrade the plan", await as(D, () => throws(() => q(`update public.organizations set plan='studio' where id='${org.id}'`))));
ok("non-owner can't edit the org", (await as(A, () => q(`update public.organizations set name='Hacked' where id='${org.id}' returning id`))).length === 0);
ok("owners can't add people directly", await as(D, () => throws(() => q(`insert into public.org_members (org_id, user_id, role) values ('${org.id}', '${E}', 'recruiter')`))));
ok("outsiders can't join themselves", await as(A, () => throws(() => q(`insert into public.org_members (org_id, user_id, role) values ('${org.id}', '${A}', 'recruiter')`))));
ok("can't accept without an invitation", await as(E, () => throws(() => q(`select public.accept_org_invite('${org.id}')`))));
ok("outsiders can't invite", await as(A, () => throws(() => q(`insert into public.org_invites (org_id, user_id, invited_by) values ('${org.id}', '${B}', '${A}')`))));
await as(D, () => q(`insert into public.org_invites (org_id, user_id, invited_by) values ('${org.id}', '${E}', '${D}')`));
ok("invitee sees the invitation", (await as(E, () => q("select 1 from public.org_invites"))).length === 1 && (await as(B, () => q("select 1 from public.org_invites"))).length === 0);
await as(E, () => q(`select public.accept_org_invite('${org.id}')`));
ok("accepting joins as recruiter and clears the invite", (await q(`select role from public.org_members where user_id='${E}'`))[0]?.role === "recruiter" && (await q(`select 1 from public.org_invites where user_id='${E}'`)).length === 0);
ok("team names visible to the team only", (await as(E, () => q(`select * from public.org_team('${org.id}')`))).length === 2 && (await as(A, () => q(`select * from public.org_team('${org.id}')`))).length === 0);
ok("team list is private", (await as(A, () => q("select 1 from public.org_members"))).length === 0 && (await as(E, () => q("select 1 from public.org_members"))).length === 2);
{
  const extra = ["f", "a1", "b1", "c1"].map((x, i) => `00000000-0000-4000-8000-0000000000${(0xf0 + i).toString(16)}`);
  await db.exec(`insert into auth.users (id, email) values ${extra.map((id, i) => `('${id}', 's${i}@x.test')`).join(",")}`);
  for (const id of extra) {
    await q(`update public.profiles set onboarded_at=now() where id='${id}'`);
    await as(D, () => q(`insert into public.org_invites (org_id, user_id, invited_by) values ('${org.id}', '${id}', '${D}')`));
  }
  for (const id of extra.slice(0, 3)) await as(id, () => q(`select public.accept_org_invite('${org.id}')`));
  ok("early-access orgs have 5 seats", await as(extra[3], () => throws(() => q(`select public.accept_org_invite('${org.id}')`))));
  await as(D, () => q(`delete from public.org_members where user_id in ('${extra.slice(0, 3).join("','")}')`));
  ok("owners remove recruiters", (await q(`select count(*)::int n from public.org_members where org_id='${org.id}'`))[0].n === 2);
}
ok("anyone can read org profiles", (await as("anon", () => q("select name from public.organizations")))[0]?.name === "Acme");

console.log("phase 4: opportunities");
const opp = (who, title, status = "draft") => as(who, () => q(`insert into public.opportunities (org_id, created_by, title, category, summary, status) values ('${org.id}', '${who}', '${title}', 'internship', 'A real summary for testing.', '${status}') returning id, published_at`));
const [o1] = await opp(D, "Frontend intern");
ok("drafts are private", (await as("anon", () => q("select 1 from public.opportunities"))).length === 0);
ok("outsiders can't post for the org", await as(A, () => throws(() => opp(A, "Fake job"))));
await as(D, () => q(`update public.opportunities set status='open' where id='${o1.id}'`));
ok("opening stamps published_at", (await q(`select published_at from public.opportunities where id='${o1.id}'`))[0].published_at !== null);
ok("anon sees open opportunities", (await as("anon", () => q("select 1 from public.opportunities"))).length === 1);
await opp(E, "Second", "open");
await opp(E, "Third", "open");
ok("early-access plan caps open listings at 3", await as(D, () => throws(() => opp(D, "Fourth", "open"))));
const [draft4] = await opp(D, "Fourth draft");
ok("drafts are still allowed past the cap", Boolean(draft4?.id));
{
  const [tmp] = await opp(D, "Throwaway draft");
  ok("unused drafts can be deleted", (await as(E, () => q(`delete from public.opportunities where id='${tmp.id}' returning id`))).length === 1);
}
ok("recruiter can edit listings", (await as(E, () => q(`update public.opportunities set summary='Updated summary text' where id='${o1.id}' returning id`))).length === 1);
ok("outsiders can't edit listings", (await as(A, () => q(`update public.opportunities set title='pwn' where id='${o1.id}' returning id`))).length === 0);
await as(D, () => q(`insert into public.opportunity_skills values ('${o1.id}', '${ts.id}', 'required')`));
ok("outsiders can't change required skills", await as(A, () => throws(() => q(`insert into public.opportunity_skills values ('${o1.id}', '${py.id}', 'nice')`))));
ok("anon reads skills of open listings", (await as("anon", () => q(`select 1 from public.opportunity_skills where opportunity_id='${o1.id}'`))).length === 1);
ok("anon can't read skills of drafts", (await as("anon", () => q(`select 1 from public.opportunity_skills where opportunity_id='${draft4.id}'`))).length === 0);
ok("members save open listings", !(await as(A, () => throws(() => q(`insert into public.saved_opportunities (user_id, opportunity_id) values ('${A}', '${o1.id}')`)))));
ok("can't save a draft", await as(A, () => throws(() => q(`insert into public.saved_opportunities (user_id, opportunity_id) values ('${A}', '${draft4.id}')`))));

console.log("phase 4: applications");
ok("can't insert applications directly", await as(A, () => throws(() => q(`insert into public.applications (opportunity_id, applicant_id, snapshot) values ('${o1.id}', '${A}', '{"skills":[{"name":"Fake","evidence_level":"verified"}]}')`))));
ok("anon can't apply", await as("anon", () => throws(() => q(`select public.apply_to_opportunity('${o1.id}', 'hi')`))));
ok("members can't build snapshots directly", await as(A, () => throws(() => q(`select public.application_snapshot('${B}')`))));
const [{ apply_to_opportunity: appA }] = await as(A, () => q(`select public.apply_to_opportunity('${o1.id}', 'I would love to join.')`));
const [snap] = await q(`select snapshot, status from public.applications where id='${appA}'`);
ok("snapshot is built from real records", snap.snapshot.profile.username === "ada" && snap.snapshot.skills.some((s) => s.name === "TypeScript" && s.evidence_level === "ai") && snap.snapshot.projects.some((p) => p.title === "Demo"));
ok("snapshot carries the latest assessment", snap.snapshot.skills.find((s) => s.name === "TypeScript")?.assessment?.level === 4);
ok("new applications start as submitted", snap.status === "submitted");
ok("can't apply twice", await as(A, () => throws(() => q(`select public.apply_to_opportunity('${o1.id}', null)`))));
ok("can't apply to a draft", await as(A, () => throws(() => q(`select public.apply_to_opportunity('${draft4.id}', null)`))));
ok("can't apply to your own org", await as(E, () => throws(() => q(`select public.apply_to_opportunity('${o1.id}', null)`))));
ok("unfinished profiles can't apply", await as(C, () => throws(() => q(`select public.apply_to_opportunity('${o1.id}', null)`))));
const [{ apply_to_opportunity: appB }] = await as(B, () => q(`select public.apply_to_opportunity('${o1.id}', null)`));
ok("applicants only see their own", (await as(B, () => q("select id from public.applications"))).every((r) => r.id === appB));
ok("the team sees every application", (await as(E, () => q("select 1 from public.applications"))).length === 2);
ok("other members see none", (await as(C, () => q("select 1 from public.applications"))).length === 0);
await as(D, () => q(`update public.applications set status='shortlisted' where id='${appA}'`));
ok("team moves the pipeline", (await q(`select status from public.applications where id='${appA}'`))[0].status === "shortlisted");
ok("applicant can't promote themselves", await as(A, () => throws(() => q(`update public.applications set status='hired' where id='${appA}'`))));
ok("snapshot can't be edited", await as(D, () => throws(() => q(`update public.applications set snapshot='{}' where id='${appA}'`))));
ok("team can't mark someone withdrawn", await as(D, () => throws(() => q(`update public.applications set status='withdrawn' where id='${appB}'`))));
await as(B, () => q(`update public.applications set status='withdrawn' where id='${appB}'`));
ok("applicant can withdraw", (await q(`select status from public.applications where id='${appB}'`))[0].status === "withdrawn");
ok("withdrawn applications are frozen", await as(D, () => throws(() => q(`update public.applications set status='reviewing' where id='${appB}'`))));
ok("listings with applications can't be deleted", (await as(D, () => q(`update public.opportunities set status='draft' where id='${o1.id}'`)), (await as(D, () => q(`delete from public.opportunities where id='${o1.id}' returning id`))).length === 0));
ok("applicants still see a listing moved back to draft", (await as(A, () => q(`select 1 from public.opportunities where id='${o1.id}'`))).length === 1 && (await as(C, () => q(`select 1 from public.opportunities where id='${o1.id}'`))).length === 0);
await as(D, () => q(`update public.opportunities set status='open' where id='${o1.id}'`));
ok("outsiders can't touch applications", (await as(C, () => q(`update public.applications set status='hired' returning id`))).length === 0);

console.log("phase 4: notes and messages");
await as(D, () => q(`insert into public.application_notes (application_id, author_id, body) values ('${appA}', '${D}', 'Strong portfolio')`));
ok("team notes are hidden from the applicant", (await as(A, () => q("select 1 from public.application_notes"))).length === 0 && (await as(E, () => q("select 1 from public.application_notes"))).length === 1);
ok("applicant can't write team notes", await as(A, () => throws(() => q(`insert into public.application_notes (application_id, author_id, body) values ('${appA}', '${A}', 'I am great')`))));
await as(D, () => q(`insert into public.application_messages (application_id, sender_id, body) values ('${appA}', '${D}', 'Can we talk?')`));
await as(A, () => q(`insert into public.application_messages (application_id, sender_id, body) values ('${appA}', '${A}', 'Yes!')`));
ok("applicant and team share the thread", (await as(A, () => q("select 1 from public.application_messages"))).length === 2 && (await as(E, () => q("select 1 from public.application_messages"))).length === 2);
ok("others can't read or post", (await as(B, () => q(`select 1 from public.application_messages where application_id='${appA}'`))).length === 0 && (await as(B, () => throws(() => q(`insert into public.application_messages (application_id, sender_id, body) values ('${appA}', '${B}', 'hi')`)))));
ok("can't post as someone else", await as(A, () => throws(() => q(`insert into public.application_messages (application_id, sender_id, body) values ('${appA}', '${D}', 'spoof')`))));

console.log("phase 4: talent discovery");
ok("team saves public profiles", !(await as(D, () => throws(() => q(`insert into public.saved_candidates (org_id, user_id, saved_by) values ('${org.id}', '${A}', '${D}')`)))));
ok("can't save private profiles", await as(D, () => throws(() => q(`insert into public.saved_candidates (org_id, user_id, saved_by) values ('${org.id}', '${B}', '${D}')`))));
ok("saved list is private to the team", (await as(A, () => q("select 1 from public.saved_candidates"))).length === 0 && (await as(E, () => q("select 1 from public.saved_candidates"))).length === 1);
ok("team invites public profiles", !(await as(E, () => throws(() => q(`insert into public.opportunity_invites (opportunity_id, user_id, invited_by, message) values ('${o1.id}', '${A}', '${E}', 'Apply?')`)))));
ok("can't invite private profiles", await as(E, () => throws(() => q(`insert into public.opportunity_invites (opportunity_id, user_id, invited_by) values ('${o1.id}', '${B}', '${E}')`))));
ok("can't invite to a draft", await as(E, () => throws(() => q(`insert into public.opportunity_invites (opportunity_id, user_id, invited_by) values ('${draft4.id}', '${A}', '${E}')`))));
ok("outsiders can't send invites", await as(C, () => throws(() => q(`insert into public.opportunity_invites (opportunity_id, user_id, invited_by) values ('${o1.id}', '${A}', '${C}')`))));
ok("invitee sees the invite", (await as(A, () => q("select 1 from public.opportunity_invites"))).length === 1 && (await as(B, () => q("select 1 from public.opportunity_invites"))).length === 0);
ok("invitee can dismiss", (await as(A, () => q(`delete from public.opportunity_invites where user_id='${A}' returning id`))).length === 1);

console.log("phase 4: storage");
ok("owner uploads a logo", !(await ins(D, "org-logos", `${org.id}/logo.png`)));
ok("recruiters and outsiders can't", (await ins(E, "org-logos", `${org.id}/x.png`)) && (await ins(A, "org-logos", `${org.id}/y.png`)));

console.log("phase 5: notifications");
{
  const mine = await as(A, () => q("select kind, title, href from public.notifications order by created_at"));
  ok("applicants are notified of status changes", mine.some((n) => n.kind === "application_status" && n.title.startsWith("Update") && n.href === `/dashboard/applications/${appA}`));
  ok("applicants are notified of team messages", mine.some((n) => n.kind === "message"));
  ok("the team is notified of new applications", (await as(E, () => q("select 1 from public.notifications where kind='application_received'"))).length >= 1);
  ok("the team hears about withdrawals", (await as(D, () => q("select 1 from public.notifications where kind='application_withdrawn'"))).length === 1);
  ok("nobody is notified of their own actions", (await as(D, () => q("select 1 from public.notifications where kind='message'"))).length === 1);
  ok("invitees are notified", (await as(E, () => q("select 1 from public.notifications where kind='team_invite'"))).length === 1);
}
ok("members can't create notifications", await as(A, () => throws(() => q(`insert into public.notifications (user_id, kind, title) values ('${A}', 'verification', 'You are verified')`))));
ok("notifications are private", (await as(B, () => q(`select 1 from public.notifications where user_id='${A}'`))).length === 0);
await as(A, () => q("update public.notifications set read_at=now()"));
ok("owners mark notifications read", (await as(A, () => q("select 1 from public.notifications where read_at is null"))).length === 0);
ok("owners can't rewrite notifications", await as(A, () => throws(() => q("update public.notifications set title='Hired!'"))));
ok("members can't claim the email queue", await as(A, () => throws(() => q("select * from public.claim_email_batch(10)"))));
{
  const first = await as("service", () => q("select id from public.claim_email_batch(500)"));
  const again = await as("service", () => q("select id from public.claim_email_batch(500)"));
  ok("the email queue hands each notification out once", first.length > 0 && again.length === 0);
}
ok("every profile has notification settings", (await as(A, () => q("select email_enabled from public.notification_settings"))).length === 1);
ok("unsubscribe tokens can't be changed by members", await as(A, () => throws(() => q(`update public.notification_settings set unsubscribe_token=gen_random_uuid() where user_id='${A}'`))));
await as(A, () => q(`update public.notification_settings set email_messages=false where user_id='${A}'`));
ok("members choose their emails", (await as(A, () => q("select email_messages from public.notification_settings")))[0].email_messages === false);

console.log("phase 5: community");
await as(A, () => q(`update public.projects set status='published', repo_url=null where id='${pA.id}'`));
ok("follow public profiles", !(await as(B, () => throws(() => q(`insert into public.follows values ('${B}', '${A}')`)))));
ok("followees are notified", (await as(A, () => q("select 1 from public.notifications where kind='follow'"))).length === 1);
ok("can't follow private profiles", await as(A, () => throws(() => q(`insert into public.follows values ('${A}', '${B}')`))));
ok("unfinished profiles can't follow", await as(C, () => throws(() => q(`insert into public.follows values ('${C}', '${A}')`))));
ok("follows are private to the two people", (await as(E, () => q("select 1 from public.follows"))).length === 0 && (await as(A, () => q("select 1 from public.follows"))).length === 1);
const [cm] = await as(E, () => q(`insert into public.project_comments (project_id, author_id, body) values ('${pA.id}', '${E}', 'Clear write-up of the trade-offs.') returning id, hidden_at`));
ok("members comment on public projects", Boolean(cm?.id));
ok("owners are notified of comments", (await as(A, () => q("select href from public.notifications where kind='comment'")))[0]?.href === "/u/ada/demo#comments");
ok("anyone reads visible comments", (await as("anon", () => q("select 1 from public.project_comments"))).length === 1);
ok("comment lists name the author", (await as("anon", () => q(`select username, author_public from public.project_comment_list('${pA.id}')`)))[0]?.username === "eve");
ok("no comment list for private work", (await as("anon", () => q(`select 1 from public.project_comment_list('${pB.id}')`))).length === 0);
ok("can't comment on private work", await as(E, () => throws(() => q(`insert into public.project_comments (project_id, author_id, body) values ('${pB.id}', '${E}', 'hi')`))));
ok("authors can't hide or unhide comments", await as(E, () => throws(() => q(`update public.project_comments set hidden_at=now() where id='${cm.id}'`))));
await as(E, () => q(`update public.project_comments set body='Edited.' where id='${cm.id}'`));
ok("edits are marked", (await q(`select edited_at from public.project_comments where id='${cm.id}'`))[0].edited_at !== null);
ok("others can't edit comments", (await as(B, () => q(`update public.project_comments set body='pwn' where id='${cm.id}' returning id`))).length === 0);
await as("service", () => q(`update public.project_comments set hidden_at=now(), hidden_reason='test' where id='${cm.id}'`));
ok("moderators hide comments from the public", (await as("anon", () => q("select 1 from public.project_comments"))).length === 0 && (await as(E, () => q("select 1 from public.project_comments"))).length === 1);
ok("hidden comments leave the list", (await as("anon", () => q(`select 1 from public.project_comment_list('${pA.id}')`))).length === 0);
ok("owners delete comments on their work", (await as(A, () => q(`delete from public.project_comments where id='${cm.id}' returning id`))).length === 1);
ok("members react to others' work", !(await as(E, () => throws(() => q(`insert into public.project_reactions values ('${pA.id}', '${E}', 'useful')`)))));
ok("no reacting to your own work", await as(A, () => throws(() => q(`insert into public.project_reactions values ('${pA.id}', '${A}', 'useful')`))));
ok("nobody else sees who reacted", (await as("anon", () => q(`select 1 from public.project_reactions where project_id='${pA.id}'`))).length === 0 && (await as(B, () => q(`select 1 from public.project_reactions where project_id='${pA.id}'`))).length === 0);
ok("the project owner sees reactions to their work", (await as(A, () => q(`select 1 from public.project_reactions where project_id='${pA.id}'`))).length === 1);
ok("only the three professional reactions", await as(E, () => throws(() => q(`insert into public.project_reactions values ('${pA.id}', '${E}', 'love')`))));
await as(A, () => q(`update public.projects set allow_comments=false where id='${pA.id}'`));
ok("owners can turn comments off", await as(E, () => throws(() => q(`insert into public.project_comments (project_id, author_id, body) values ('${pA.id}', '${E}', 'hi')`))));
await as(A, () => q(`update public.projects set allow_comments=true where id='${pA.id}'`));

await as(A, () => q(`insert into public.blocks values ('${A}', '${E}')`));
ok("blocking removes reactions on your work", (await q(`select 1 from public.project_reactions where user_id='${E}'`)).length === 0);
ok("blocked people can't comment, react or follow", await as(E, () => throws(() => q(`insert into public.project_comments (project_id, author_id, body) values ('${pA.id}', '${E}', 'hi')`))) && await as(E, () => throws(() => q(`insert into public.project_reactions values ('${pA.id}', '${E}', 'useful')`))) && await as(E, () => throws(() => q(`insert into public.follows values ('${E}', '${A}')`))));
ok("block lists are private", (await as(E, () => q("select 1 from public.blocks"))).length === 0);
await as(A, () => q(`insert into public.blocks values ('${A}', '${B}')`));
ok("blocking removes follows both ways", (await q(`select 1 from public.follows where follower_id='${B}'`)).length === 0);
await as(A, () => q(`delete from public.blocks where blocker_id='${A}'`));

const [rp] = await as(E, () => q(`insert into public.reports (reporter_id, target_type, target_id, reason) values ('${E}', 'project', '${pA.id}', 'spam') returning id`));
ok("members report content", Boolean(rp?.id));
ok("reports start open", await as(E, () => throws(() => q(`insert into public.reports (reporter_id, target_type, target_id, reason, status) values ('${E}', 'profile', '${A}', 'spam', 'dismissed')`))));
ok("reports are private to the reporter", (await as(A, () => q("select 1 from public.reports"))).length === 0 && (await as(E, () => q("select 1 from public.reports"))).length === 1);
ok("reporters can't resolve reports", (await as(E, () => q(`update public.reports set status='actioned' returning id`))).length === 0);

console.log("phase 5: subscriptions");
ok("members can't grant themselves a plan", await as(A, () => throws(() => q(`insert into public.subscriptions (stripe_subscription_id, stripe_customer_id, user_id, plan, status) values ('sub_x', 'cus_x', '${A}', 'pro', 'active')`))));
ok("free by default", (await as(A, () => q("select public.my_plan() p")))[0].p === "free");
ok("nobody can look up someone else's plan", await as(B, () => throws(() => q(`select public.user_plan('${A}')`))));
await as("service", () => q(`insert into public.subscriptions (stripe_subscription_id, stripe_customer_id, user_id, plan, status) values ('sub_pro', 'cus_a', '${A}', 'pro', 'active')`));
ok("an active subscription makes a member Pro", (await as(A, () => q("select public.my_plan() p")))[0].p === "pro");
ok("members read their own subscription only", (await as(A, () => q("select 1 from public.subscriptions"))).length === 1 && (await as(B, () => q("select 1 from public.subscriptions"))).length === 0);
await as("service", () => q(`insert into public.billing_customers (stripe_customer_id, user_id) values ('cus_a', '${A}')`));
ok("billing customer ids stay server-side", (await as(A, () => q("select 1 from public.billing_customers"))).length === 0);
await as("service", () => q(`insert into public.subscriptions (stripe_subscription_id, stripe_customer_id, org_id, plan, status, quantity) values ('sub_studio', 'cus_o', '${org.id}', 'studio', 'active', 7)`));
ok("a Studio subscription upgrades the organisation", (await q(`select plan from public.organizations where id='${org.id}'`))[0].plan === "studio");
ok("Studio lifts the open-listing cap", Boolean((await opp(D, "Fourth open", "open"))[0]?.id));
ok("Studio seats follow the purchased quantity", (await q(`select public.org_seat_limit('${org.id}') n`))[0].n === 7);
await as("service", () => q(`update public.subscriptions set status='canceled' where stripe_subscription_id='sub_studio'`));
ok("cancelling returns the organisation to early access", (await q(`select plan from public.organizations where id='${org.id}'`))[0].plan === "early_access");

console.log("phase 5: verification");
const [usTs] = await q(`select id from public.user_skills where user_id='${A}' and skill_id='${ts.id}'`);
await as(A, () => q(`update public.user_skills set is_public=true where id='${usTs.id}'`));
ok("repository checks need a GitHub link", await as(A, () => throws(() => q(`insert into public.verifications (user_id, method, title, project_id) values ('${A}', 'github_repo', 'x', '${pA.id}')`))));
await as(A, () => q(`update public.projects set repo_url='https://github.com/ada/demo' where id='${pA.id}'`));
const [gv] = await as(A, () => q(`insert into public.verifications (user_id, method, title, project_id, challenge, status) values ('${A}', 'github_repo', 'x', '${pA.id}', 'my-own-code', 'verified') returning id, challenge, status, evidence_ref`));
ok("the platform sets the challenge and status", gv.challenge.startsWith("proofspace-verify-") && gv.challenge.length > 40 && gv.status === "pending" && gv.evidence_ref === "https://github.com/ada/demo");
ok("can't request checks on others' projects", await as(B, () => throws(() => q(`insert into public.verifications (user_id, method, title, project_id) values ('${B}', 'github_repo', 'x', '${pA.id}')`))));
ok("members can't mark themselves verified", await as(A, () => throws(() => q(`update public.verifications set status='verified' where id='${gv.id}'`))));
ok("one open check per project", await as(A, () => throws(() => q(`insert into public.verifications (user_id, method, title, project_id) values ('${A}', 'github_repo', 'x', '${pA.id}')`))));
ok("pending records aren't public", (await as("anon", () => q("select 1 from public.verifications"))).length === 0);
await as("service", () => q(`update public.verifications set status='verified', decided_at=now() where id='${gv.id}'`));
ok("verified records on public work are public", (await as("anon", () => q("select method from public.verifications")))[0]?.method === "github_repo");
ok("the subject is told", (await as(A, () => q("select 1 from public.notifications where kind='verification'"))).length === 1);

ok("free members can't request human review", await as(B, () => throws(() => q(`insert into public.verifications (user_id, method, title, user_skill_id) select '${B}', 'human_review', 'x', id from public.user_skills where user_id='${B}'`))));
const [hr] = await as(A, () => q(`insert into public.verifications (user_id, method, title, user_skill_id) values ('${A}', 'human_review', 'x', '${usTs.id}') returning id, title`));
ok("Pro members request human review", hr?.title === "Human review: TypeScript");
ok("one pending review per skill", await as(A, () => throws(() => q(`insert into public.verifications (user_id, method, title, user_skill_id) values ('${A}', 'human_review', 'x', '${usTs.id}')`))));
await as("service", () => q(`update public.verifications set status='verified', decided_at=now(), issuer_name='Reviewer' where id='${hr.id}'`));
const level = async () => (await q(`select evidence_level from public.user_skills where id='${usTs.id}'`))[0].evidence_level;
ok("an approved review raises the skill to human-reviewed", (await level()) === "review");

ok("recruiters can't credential themselves", await as(E, () => throws(() => q(`insert into public.verifications (user_id, method, title, issuer_org_id, issuer_user_id) values ('${E}', 'org_credential', 'Self award', '${org.id}', '${E}')`))));
ok("outsiders can't issue for an organisation", await as(B, () => throws(() => q(`insert into public.verifications (user_id, method, title, issuer_org_id, issuer_user_id) values ('${A}', 'org_credential', 'Fake', '${org.id}', '${B}')`))));
const [cr] = await as(E, () => q(`insert into public.verifications (user_id, method, title, issuer_org_id, issuer_user_id, skill_id, status) values ('${A}', 'org_credential', 'Completed the Acme TypeScript track', '${org.id}', '${E}', '${ts.id}', 'verified') returning id, status, issuer_name`));
ok("credentials start as offers the subject must accept", cr.status === "pending" && cr.issuer_name === "Acme");
ok("the subject is offered the credential", (await as(A, () => q("select 1 from public.notifications where kind='credential_offer'"))).length === 1);
ok("the issuer can't accept on the subject's behalf", await as(E, () => throws(() => q(`update public.verifications set status='verified' where id='${cr.id}'`))));
await as(A, () => q(`update public.verifications set status='verified' where id='${cr.id}'`));
ok("accepting records the decision", (await q(`select decided_at from public.verifications where id='${cr.id}'`))[0].decided_at !== null);
ok("credentials from unverified organisations don't make a skill verified", (await level()) === "review");
await as("service", () => q(`update public.organizations set verified_at=now() where id='${org.id}'`));
ok("organisations can't record their own verification method", await as(D, () => throws(() => q(`update public.organizations set verification_method='registry' where id='${org.id}'`))));
ok("once the organisation is verified, its credential counts", (await level()) === "verified");
ok("issuers can't edit a credential", await as(E, () => throws(() => q(`update public.verifications set title='Changed' where id='${cr.id}'`))));
ok("subjects can't revoke into a different state", await as(A, () => throws(() => q(`update public.verifications set status='pending' where id='${cr.id}'`))));
await as(E, () => q(`update public.verifications set status='revoked', revocation_reason='Issued in error' where id='${cr.id}'`));
ok("revoking records when and why", (await q(`select revoked_at, revocation_reason from public.verifications where id='${cr.id}'`))[0].revoked_at !== null);
ok("revoking lowers the level again", (await level()) === "review");
ok("the issuing team lists its credentials with names", (await as(E, () => q(`select username, status from public.issued_credentials('${org.id}')`))).some((r) => r.username === "ada" && r.status === "revoked"));
ok("outsiders can't list an organisation's credentials", (await as(B, () => q(`select 1 from public.issued_credentials('${org.id}')`))).length === 0);
ok("names aren't looked up for anyone who asks", await as(B, () => throws(() => q(`select public.display_name_of('${A}')`))));
ok("revoked records leave the public profile", (await as("anon", () => q(`select 1 from public.verifications where id='${cr.id}'`))).length === 0);
ok("subjects can remove records from their profile", (await as(A, () => q(`delete from public.verifications where id='${hr.id}' returning id`))).length === 1 && (await level()) !== "review");

await as(B, () => q(`insert into public.blocks (blocker_id, blocked_id) values ('${B}', '${A}')`));
ok("members see their own block list with names", (await as(B, () => q("select username from public.my_blocked()")))[0]?.username === "ada");
ok("block lists are private", (await as(A, () => q("select 1 from public.my_blocked()"))).length === 0);
await as(B, () => q(`delete from public.blocks where blocker_id='${B}'`));

ok("organisations can ask for verification through the contact form", !(await as("service", () => throws(() => q(`insert into public.inbound_messages (kind, name, email, topic, message) values ('contact', 'Acme', 'ops@example.com', 'verification', 'Please verify us')`)))));

console.log("phase 6: hardening");
ok("evidence links must be https", await as("service", () => throws(() => q(`insert into public.verifications (user_id, method, status, title, issuer_org_id, issuer_name, evidence_ref) values ('${A}', 'org_credential', 'pending', 'Bad link', '${org.id}', 'Acme', 'javascript:alert(1)')`))));
// Following, unfollowing and following again doesn't repeat the notification.
await as(E, () => q(`delete from public.blocks where blocker_id='${A}'`));
await as(A, () => q(`delete from public.blocks where blocker_id='${A}'`));
const followNotes = async () => (await as(A, () => q(`select 1 from public.notifications where kind='follow' and actor_id='${E}'`))).length;
await as(E, () => q(`insert into public.follows values ('${E}', '${A}')`));
await as(E, () => q(`delete from public.follows where follower_id='${E}'`));
await as(E, () => q(`insert into public.follows values ('${E}', '${A}')`));
ok("follow notifications aren't repeated within a day", (await followNotes()) === 1);
// Comment flooding is refused by the database itself, not only by the app.
let commentErr = "";
for (let i = 0; i < 21; i++) {
  try { await as(E, () => q(`insert into public.project_comments (project_id, author_id, body) values ('${pA.id}', '${E}', 'note ${i}')`)); }
  catch (e) { commentErr = e.message; break; }
}
ok("the database limits comment bursts", commentErr.includes("too many"));
ok("the server role isn't rate limited", !(await as("service", () => throws(() => q(`insert into public.project_comments (project_id, author_id, body) values ('${pA.id}', '${E}', 'from the server')`)))));
let reportErr = "";
for (let i = 0; i < 21; i++) {
  try { await as(E, () => q(`insert into public.reports (reporter_id, target_type, target_id, reason) values ('${E}', 'project', gen_random_uuid(), 'spam')`)); }
  catch (e) { reportErr = e.message; break; }
}
ok("the database limits report bursts", reportErr.includes("too many"));

console.log("account deletion");
await q(`delete from auth.users where id='${A}'`);
const left = await q(`select (select count(*) from public.profiles where id='${A}')::int p, (select count(*) from public.projects where owner_id='${A}')::int pr, (select count(*) from public.user_skills where user_id='${A}')::int s, (select count(*) from public.project_collaborators where project_id='${pA.id}')::int c`);
ok("deleting the auth user cascades everything", Object.values(left[0]).every((n) => n === 0));
ok("account deletion removes assessments and roadmaps", (await q(`select (select count(*) from public.assessments where user_id='${A}')::int + (select count(*) from public.roadmaps where user_id='${A}')::int n`))[0].n === 0);
ok("applications go with the account", (await q(`select count(*)::int n from public.applications where applicant_id='${A}'`))[0].n === 0);
await q(`delete from auth.users where id='${D}'`);
ok("org survives its creator's account deletion", (await q(`select created_by from public.organizations where id='${org.id}'`))[0]?.created_by === null);
ok("custom skill survives with author cleared", (await q("select created_by from public.skills where slug='a-skill'"))[0].created_by === null);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
