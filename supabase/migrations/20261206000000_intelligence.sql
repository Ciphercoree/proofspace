-- ════════════════════════════════════════════════════════════════════
-- PROOFSPACE Phase 3: skill graph, evidence, AI assessment, roadmaps
--
-- Trust model: members write their own evidence and track their own
-- roadmap. Assessments are written ONLY by the server (service role):
-- there are no insert/update policies on them, so a member can never
-- fabricate a result or a score.
-- ════════════════════════════════════════════════════════════════════

-- ── Related skills (undirected; stored once as an ordered pair) ──────
create table public.skill_relations (
  skill_id   uuid not null references public.skills (id) on delete cascade,
  related_id uuid not null references public.skills (id) on delete cascade,
  primary key (skill_id, related_id),
  check (skill_id < related_id)
);
create index skill_relations_related_idx on public.skill_relations (related_id);
alter table public.skill_relations enable row level security;
create policy "skill relations: readable by anyone" on public.skill_relations for select using (true);

-- ── Evidence attached to a skill ─────────────────────────────────────
create table public.skill_evidence (
  id            uuid primary key default gen_random_uuid(),
  user_skill_id uuid not null references public.user_skills (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  kind          text not null check (kind in ('project', 'link', 'note')),
  project_id    uuid references public.projects (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 120),
  url           text check (url ~ '^https://' and char_length(url) <= 300),
  note          text check (char_length(note) <= 2000),
  created_at    timestamptz not null default now(),
  check ((kind = 'project') = (project_id is not null)),
  check (kind <> 'link' or url is not null),
  check (kind <> 'note' or note is not null),
  unique (user_skill_id, project_id)
);
create index skill_evidence_user_skill_idx on public.skill_evidence (user_skill_id);

-- May the current user cite this project? Owners and accepted collaborators.
create or replace function public.can_cite_project(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects where id = p and owner_id = (select auth.uid()))
      or exists (select 1 from public.project_collaborators where project_id = p and user_id = (select auth.uid()) and status = 'accepted')
$$;

create or replace function public.owns_user_skill(us uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_skills where id = us and user_id = (select auth.uid()))
$$;

-- Is this user skill shown publicly (public skill on a public, onboarded profile)?
create or replace function public.user_skill_is_public(us uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_skills s join public.profiles p on p.id = s.user_id
    where s.id = us and s.is_public and p.visibility = 'public' and p.onboarded_at is not null
  )
$$;

alter table public.skill_evidence enable row level security;
create policy "evidence: owners read" on public.skill_evidence for select to authenticated
  using (user_id = (select auth.uid()));
create policy "evidence: owners add" on public.skill_evidence for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.owns_user_skill(user_skill_id)
    and (project_id is null or public.can_cite_project(project_id))
  );
create policy "evidence: owners delete" on public.skill_evidence for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "evidence: public when the skill is public" on public.skill_evidence for select
  using (
    public.user_skill_is_public(user_skill_id)
    and (project_id is null or public.project_is_public(project_id))
  );

-- ── Rubrics (published, versioned, readable by anyone) ───────────────
create table public.assessment_rubrics (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  version     smallint not null check (version > 0),
  title       text not null,
  description text not null,
  -- [{ "id", "name", "description", "weight", "levels": [l1, l2, l3, l4] }]
  criteria    jsonb not null check (jsonb_typeof(criteria) = 'array' and jsonb_array_length(criteria) between 1 and 12),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (slug, version)
);
alter table public.assessment_rubrics enable row level security;
create policy "rubrics: readable by anyone" on public.assessment_rubrics for select using (true);

-- ── Assessments (written by the server only) ─────────────────────────
create type public.assessment_status as enum ('pending', 'completed', 'failed');

create table public.assessments (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  user_skill_id uuid not null references public.user_skills (id) on delete cascade,
  skill_id      uuid not null references public.skills (id),
  rubric_id     uuid not null references public.assessment_rubrics (id),
  -- 'ai' today; 'human' arrives with reviewer workflows in Phase 5.
  method        text not null default 'ai' check (method in ('ai', 'human')),
  provider      text check (char_length(provider) <= 40),
  model         text check (char_length(model) <= 80),
  status        public.assessment_status not null default 'pending',
  evidence      jsonb not null default '[]'::jsonb,   -- snapshot of exactly what was assessed
  result        jsonb,                                -- structured report (criteria, strengths, gaps…)
  overall_level smallint check (overall_level between 1 and 4),
  sufficiency   text check (sufficiency in ('insufficient', 'limited', 'adequate', 'strong')),
  promoted      boolean not null default false,       -- did this assessment move the skill to 'ai'?
  error         text check (char_length(error) <= 300),
  created_at    timestamptz not null default now(),
  completed_at  timestamptz,
  -- overall_level may stay null: too little of the rubric could be judged
  check (status <> 'completed' or (result is not null and sufficiency is not null))
);
create index assessments_user_skill_idx on public.assessments (user_skill_id, created_at desc);
create index assessments_user_recent_idx on public.assessments (user_id, created_at desc);

alter table public.assessments enable row level security;
create policy "assessments: owners read" on public.assessments for select to authenticated
  using (user_id = (select auth.uid()));
create policy "assessments: completed ones on public skills are readable" on public.assessments for select
  using (status = 'completed' and public.user_skill_is_public(user_skill_id));
-- No insert, update or delete policies: only the service role writes here.

-- ── Career roles and the skills they need ────────────────────────────
create table public.career_roles (
  id      smallint generated always as identity primary key,
  slug    text not null unique,
  title   text not null,
  summary text not null,
  sort    smallint not null default 0
);
create table public.role_skills (
  role_id    smallint not null references public.career_roles (id) on delete cascade,
  skill_id   uuid not null references public.skills (id) on delete cascade,
  importance text not null check (importance in ('core', 'supporting')),
  target     public.proficiency not null default 'intermediate',
  primary key (role_id, skill_id)
);
alter table public.career_roles enable row level security;
alter table public.role_skills enable row level security;
create policy "roles: readable by anyone" on public.career_roles for select using (true);
create policy "role skills: readable by anyone" on public.role_skills for select using (true);

-- ── Roadmaps (private to their owner) ────────────────────────────────
create table public.roadmaps (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  role_id      smallint not null references public.career_roles (id),
  goal         text check (char_length(goal) <= 280),
  status       text not null default 'active' check (status in ('active', 'archived')),
  refreshed_at timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index roadmaps_one_active on public.roadmaps (user_id) where status = 'active';
create trigger roadmaps_touch before update on public.roadmaps
  for each row execute function public.touch_updated_at();

create table public.roadmap_milestones (
  id            uuid primary key default gen_random_uuid(),
  roadmap_id    uuid not null references public.roadmaps (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  skill_id      uuid references public.skills (id) on delete cascade,
  kind          text not null check (kind in ('learn', 'build', 'assess', 'challenge', 'custom')),
  source        text not null check (source in ('gap', 'assessment', 'custom')),
  title         text not null check (char_length(title) between 1 and 160),
  detail        text check (char_length(detail) <= 1000),
  position      integer not null default 0,
  -- The member's own progress. Whether a gap milestone is MET is computed
  -- live from their skills and evidence, never stored, so it can't be faked.
  status        text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  assessment_id uuid references public.assessments (id) on delete set null,
  completed_at  timestamptz,
  created_at    timestamptz not null default now()
);
create index roadmap_milestones_roadmap_idx on public.roadmap_milestones (roadmap_id, position);
-- one generated gap milestone per skill and kind, so refreshes are idempotent
create unique index roadmap_milestones_gap_unique on public.roadmap_milestones (roadmap_id, skill_id, kind) where source = 'gap';

create or replace function public.owns_roadmap(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.roadmaps where id = r and user_id = (select auth.uid()))
$$;

create or replace function public.milestones_stamp() returns trigger
language plpgsql as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then
    new.completed_at := now();
  elsif new.status <> 'done' then
    new.completed_at := null;
  end if;
  return new;
end $$;
create trigger milestones_stamp before insert or update on public.roadmap_milestones
  for each row execute function public.milestones_stamp();

alter table public.roadmaps enable row level security;
alter table public.roadmap_milestones enable row level security;
create policy "roadmaps: owners manage" on public.roadmaps for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "milestones: owners manage" on public.roadmap_milestones for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_roadmap(roadmap_id));

revoke execute on function public.can_cite_project(uuid) from public, anon;
grant execute on function public.can_cite_project(uuid) to authenticated;

-- ── Seed: the general rubric (v1) ────────────────────────────────────
insert into public.assessment_rubrics (slug, version, title, description, criteria) values (
  'demonstrated-skill', 1, 'Demonstrated skill',
  'A general rubric for judging how well submitted work demonstrates a named skill. Each criterion is scored from 1 to 4, or left unscored when the evidence says nothing about it.',
  '[
    {"id":"relevance","name":"Relevance","weight":2,"description":"How directly the evidence exercises the named skill, rather than neighbouring ones.","levels":["The skill is mentioned but not visibly used.","The skill is used in a minor or supporting way.","The skill is central to at least one substantial piece of work.","The skill is central across several pieces of work, in different contexts."]},
    {"id":"craft","name":"Quality of execution","weight":3,"description":"Correctness, care and conventions visible in the described work.","levels":["Little sign of working results, or obvious errors.","Works for the main case; rough edges or shortcuts are evident.","Solid and careful; follows recognised good practice.","Exemplary: thoughtful trade-offs, handles edge cases, others could learn from it."]},
    {"id":"depth","name":"Depth and complexity","weight":2,"description":"How demanding the problems solved were.","levels":["Tutorial-level or heavily guided work.","Small independent work with limited scope.","Non-trivial problems with real constraints.","Complex problems requiring deep understanding of the skill."]},
    {"id":"ownership","name":"Ownership","weight":1,"description":"How clearly the evidence shows the member''s own contribution and decisions.","levels":["Unclear what the member personally did.","Contribution is stated but thinly described.","Clear personal contribution with explained decisions.","Led the work; explains decisions, alternatives and outcomes."]},
    {"id":"communication","name":"Communication","weight":1,"description":"How well the work is explained so someone else could understand and verify it.","levels":["Minimal or no explanation.","Basic description of what was built.","Clear write-up of problem, approach and result.","Excellent write-up: context, trade-offs, results and lessons learned."]}
  ]'::jsonb
) on conflict (slug, version) do nothing;

-- ── Seed: related skills ─────────────────────────────────────────────
insert into public.skill_relations (skill_id, related_id)
select least(a.id, b.id), greatest(a.id, b.id)
from (values
  ('javascript','typescript'), ('javascript','react'), ('javascript','nodejs'), ('javascript','vue'), ('javascript','svelte'),
  ('javascript','html-css'), ('typescript','react'), ('typescript','nodejs'), ('typescript','nextjs'), ('react','nextjs'),
  ('react','react-native'), ('react','html-css'), ('html-css','accessibility'), ('html-css','ui-design'),
  ('nodejs','rest-apis'), ('rest-apis','graphql'), ('rest-apis','system-design'), ('python','data-analysis'),
  ('python','machine-learning'), ('sql','postgresql'), ('sql','data-analysis'),
  ('data-analysis','data-visualization'), ('data-analysis','statistics'), ('data-analysis','excel'),
  ('machine-learning','deep-learning'), ('machine-learning','statistics'), ('machine-learning','llm-apps'),
  ('python','llm-apps'), ('kotlin','java'), ('swift','react-native'), ('flutter','react-native'),
  ('cpp','c'), ('rust','cpp'), ('go','system-design'), ('algorithms','system-design'), ('testing','ci-cd'),
  ('git','ci-cd'), ('docker','kubernetes'), ('docker','devops'), ('devops','ci-cd'), ('devops','linux'),
  ('aws','cloud'), ('kubernetes','cloud'), ('linux','networking'), ('networking','cybersecurity'),
  ('linux','cybersecurity'), ('ui-design','figma'), ('ui-design','interaction-design'), ('ux-research','interaction-design'),
  ('ux-research','product-management'), ('figma','interaction-design'), ('motion-design','interaction-design'),
  ('graphic-design','brand-identity'), ('graphic-design','illustration'), ('illustration','3d-design'),
  ('product-management','product-strategy'), ('product-management','project-management'), ('product-strategy','entrepreneurship'),
  ('marketing','seo'), ('marketing','copywriting'), ('copywriting','technical-writing'), ('public-speaking','teaching'),
  ('technical-writing','teaching'), ('video-editing','motion-design'), ('entrepreneurship','finance'),
  ('postgresql','system-design'), ('accessibility','ux-research')
) as r(a, b)
join public.skills a on a.slug = r.a
join public.skills b on b.slug = r.b
on conflict do nothing;

-- ── Seed: career roles and the skills each one needs ─────────────────
insert into public.career_roles (slug, title, summary, sort) values
  ('frontend-developer', 'Frontend developer', 'Builds the parts of web products people see and use.', 1),
  ('backend-developer', 'Backend developer', 'Builds the services, APIs and data layers behind products.', 2),
  ('full-stack-developer', 'Full-stack developer', 'Works across the interface, the server and the database.', 3),
  ('mobile-developer', 'Mobile developer', 'Builds apps for phones and tablets.', 4),
  ('data-analyst', 'Data analyst', 'Turns data into answers and decisions.', 5),
  ('ml-engineer', 'Machine learning engineer', 'Builds and ships systems that learn from data.', 6),
  ('product-designer', 'Product designer', 'Designs how products look, feel and work, grounded in research.', 7),
  ('product-manager', 'Product manager', 'Decides what to build and why, and gets it shipped.', 8),
  ('devops-engineer', 'DevOps engineer', 'Builds the pipelines and infrastructure that ship and run software.', 9),
  ('security-analyst', 'Security analyst', 'Finds and fixes weaknesses before attackers do.', 10)
on conflict (slug) do nothing;

insert into public.role_skills (role_id, skill_id, importance, target)
select r.id, s.id, v.importance, v.target::public.proficiency
from (values
  ('frontend-developer','html-css','core','advanced'), ('frontend-developer','javascript','core','advanced'),
  ('frontend-developer','typescript','core','intermediate'), ('frontend-developer','react','core','intermediate'),
  ('frontend-developer','accessibility','core','intermediate'), ('frontend-developer','testing','supporting','intermediate'),
  ('frontend-developer','git','supporting','intermediate'), ('frontend-developer','ui-design','supporting','beginner'),
  ('backend-developer','nodejs','core','intermediate'), ('backend-developer','sql','core','intermediate'),
  ('backend-developer','rest-apis','core','advanced'), ('backend-developer','postgresql','core','intermediate'),
  ('backend-developer','system-design','core','intermediate'), ('backend-developer','testing','supporting','intermediate'),
  ('backend-developer','docker','supporting','beginner'), ('backend-developer','git','supporting','intermediate'),
  ('full-stack-developer','javascript','core','advanced'), ('full-stack-developer','typescript','core','intermediate'),
  ('full-stack-developer','react','core','intermediate'), ('full-stack-developer','nodejs','core','intermediate'),
  ('full-stack-developer','sql','core','intermediate'), ('full-stack-developer','rest-apis','core','intermediate'),
  ('full-stack-developer','html-css','supporting','intermediate'), ('full-stack-developer','git','supporting','intermediate'),
  ('full-stack-developer','testing','supporting','beginner'),
  ('mobile-developer','react-native','core','intermediate'), ('mobile-developer','javascript','core','intermediate'),
  ('mobile-developer','rest-apis','core','beginner'), ('mobile-developer','ui-design','supporting','beginner'),
  ('mobile-developer','testing','supporting','beginner'), ('mobile-developer','git','supporting','intermediate'),
  ('data-analyst','sql','core','advanced'), ('data-analyst','data-analysis','core','advanced'),
  ('data-analyst','excel','core','intermediate'), ('data-analyst','data-visualization','core','intermediate'),
  ('data-analyst','statistics','core','intermediate'), ('data-analyst','python','supporting','beginner'),
  ('data-analyst','technical-writing','supporting','beginner'),
  ('ml-engineer','python','core','advanced'), ('ml-engineer','machine-learning','core','advanced'),
  ('ml-engineer','statistics','core','intermediate'), ('ml-engineer','deep-learning','core','intermediate'),
  ('ml-engineer','sql','supporting','intermediate'), ('ml-engineer','llm-apps','supporting','intermediate'),
  ('ml-engineer','docker','supporting','beginner'), ('ml-engineer','git','supporting','intermediate'),
  ('product-designer','ui-design','core','advanced'), ('product-designer','ux-research','core','intermediate'),
  ('product-designer','interaction-design','core','intermediate'), ('product-designer','figma','core','advanced'),
  ('product-designer','accessibility','supporting','intermediate'), ('product-designer','motion-design','supporting','beginner'),
  ('product-designer','public-speaking','supporting','beginner'),
  ('product-manager','product-management','core','advanced'), ('product-manager','product-strategy','core','intermediate'),
  ('product-manager','ux-research','core','intermediate'), ('product-manager','data-analysis','core','intermediate'),
  ('product-manager','project-management','supporting','intermediate'), ('product-manager','public-speaking','supporting','intermediate'),
  ('product-manager','technical-writing','supporting','intermediate'),
  ('devops-engineer','linux','core','advanced'), ('devops-engineer','docker','core','advanced'),
  ('devops-engineer','ci-cd','core','advanced'), ('devops-engineer','kubernetes','core','intermediate'),
  ('devops-engineer','cloud','core','intermediate'), ('devops-engineer','networking','supporting','intermediate'),
  ('devops-engineer','git','supporting','advanced'), ('devops-engineer','python','supporting','beginner'),
  ('security-analyst','cybersecurity','core','advanced'), ('security-analyst','networking','core','advanced'),
  ('security-analyst','linux','core','intermediate'), ('security-analyst','python','supporting','intermediate'),
  ('security-analyst','cloud','supporting','beginner'), ('security-analyst','technical-writing','supporting','intermediate')
) as v(role, skill, importance, target)
join public.career_roles r on r.slug = v.role
join public.skills s on s.slug = v.skill
on conflict do nothing;
