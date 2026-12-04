-- ════════════════════════════════════════════════════════════════════
-- PROOFSPACE Phase 2: profiles, skills, projects, collaborators, storage
-- Every table has Row Level Security. The browser only ever holds the
-- anon/publishable key, so these policies ARE the authorisation layer.
-- ════════════════════════════════════════════════════════════════════

create extension if not exists citext;

-- ── Enums ────────────────────────────────────────────────────────────
create type public.account_type as enum (
  'student', 'beginner', 'professional', 'freelancer', 'developer',
  'designer', 'recruiter', 'employer', 'organization'
);
-- Platform role: set by the platform only, never by the user.
create type public.app_role as enum ('member', 'employer', 'admin');
create type public.visibility as enum ('public', 'private');
create type public.proficiency as enum ('beginner', 'intermediate', 'advanced', 'expert');
-- The evidence ladder. Users can only ever hold 'self' directly; the other
-- levels are written by assessment/verification services (Phase 3+).
create type public.evidence_level as enum ('self', 'ai', 'review', 'verified');
create type public.project_status as enum ('draft', 'published');
create type public.collaborator_status as enum ('invited', 'accepted');

-- ── Helpers ──────────────────────────────────────────────────────────
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- True when the request runs with the service role (server-side jobs).
create or replace function public.is_service_role() returns boolean
language sql stable as $$
  select coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '') = 'service_role'
$$;

-- ── Profiles ─────────────────────────────────────────────────────────
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  username        citext unique check (username ~ '^[a-z0-9](?:[a-z0-9_-]{1,28}[a-z0-9])$'),
  display_name    text check (char_length(display_name) between 1 and 80),
  headline        text check (char_length(headline) <= 120),
  bio             text check (char_length(bio) <= 2000),
  location        text check (char_length(location) <= 80),
  website         text check (website ~ '^https://' and char_length(website) <= 300),
  github_username text check (github_username ~ '^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$'),
  avatar_path     text check (char_length(avatar_path) <= 300),
  account_type    public.account_type,
  role            public.app_role not null default 'member',
  visibility      public.visibility not null default 'private',
  open_to_work    boolean not null default false,
  onboarded_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index profiles_public_idx on public.profiles (created_at desc) where visibility = 'public' and onboarded_at is not null;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Users may not change their own platform role or id.
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if not public.is_service_role() then
    if tg_op = 'INSERT' then
      new.role := 'member';
    elsif new.role is distinct from old.role then
      raise exception 'role can only be changed by the platform' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.profiles_guard();

-- A profile row is created automatically for every new auth user.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80), ''));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;

create policy "profiles: public ones are readable by anyone"
  on public.profiles for select
  using (visibility = 'public' and onboarded_at is not null);

create policy "profiles: owners read their own"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles: owners update their own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
-- No insert policy (the trigger creates rows) and no delete policy
-- (deleting the auth user cascades).

-- ── Skill catalogue ──────────────────────────────────────────────────
create table public.skill_categories (
  id    smallint generated always as identity primary key,
  slug  text not null unique,
  name  text not null,
  sort  smallint not null default 0
);

create table public.skills (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name        text not null check (char_length(name) between 1 and 60),
  category_id smallint references public.skill_categories (id),
  -- null for the curated catalogue; set when a member adds a custom skill
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index skills_name_idx on public.skills (lower(name));

alter table public.skill_categories enable row level security;
alter table public.skills enable row level security;

create policy "skill categories: readable by anyone" on public.skill_categories for select using (true);
create policy "skills: readable by anyone" on public.skills for select using (true);
create policy "skills: members can add custom skills"
  on public.skills for insert to authenticated
  with check (created_by = (select auth.uid()));

-- ── User skills (self-reported proficiency + evidence level) ─────────
create table public.user_skills (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  skill_id       uuid not null references public.skills (id) on delete cascade,
  proficiency    public.proficiency not null default 'beginner',
  evidence_level public.evidence_level not null default 'self',
  is_public      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, skill_id)
);
create index user_skills_skill_idx on public.user_skills (skill_id);

create trigger user_skills_touch before update on public.user_skills
  for each row execute function public.touch_updated_at();

-- Only platform services may raise a skill above 'self'.
create or replace function public.user_skills_guard() returns trigger
language plpgsql as $$
begin
  if not public.is_service_role() then
    if tg_op = 'INSERT' then
      new.evidence_level := 'self';
    elsif new.evidence_level is distinct from old.evidence_level then
      raise exception 'evidence level is set by assessments and verifications only' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger user_skills_guard before insert or update on public.user_skills
  for each row execute function public.user_skills_guard();

alter table public.user_skills enable row level security;

create policy "user skills: owners manage their own"
  on public.user_skills for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "user skills: public skills on public profiles are readable"
  on public.user_skills for select
  using (
    is_public and exists (
      select 1 from public.profiles p
      where p.id = user_id and p.visibility = 'public' and p.onboarded_at is not null
    )
  );

-- ── Projects ─────────────────────────────────────────────────────────
create table public.projects (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references public.profiles (id) on delete cascade,
  slug         text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title        text not null check (char_length(title) between 1 and 120),
  summary      text check (char_length(summary) <= 280),
  description  text check (char_length(description) <= 20000),
  my_role      text check (char_length(my_role) <= 120),
  repo_url     text check (repo_url ~ '^https://' and char_length(repo_url) <= 300),
  demo_url     text check (demo_url ~ '^https://' and char_length(demo_url) <= 300),
  video_url    text check (video_url ~ '^https://' and char_length(video_url) <= 300),
  technologies text[] not null default '{}' check (cardinality(technologies) <= 20),
  cover_path   text check (char_length(cover_path) <= 300),
  status       public.project_status not null default 'draft',
  started_on   date,
  completed_on date check (completed_on is null or started_on is null or completed_on >= started_on),
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (owner_id, slug)
);
create index projects_owner_idx on public.projects (owner_id, updated_at desc);
create index projects_published_idx on public.projects (published_at desc) where status = 'published';

create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();

-- Stamp published_at the first time a project is published.
create or replace function public.projects_publish_stamp() returns trigger
language plpgsql as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger projects_publish_stamp before insert or update on public.projects
  for each row execute function public.projects_publish_stamp();

-- ── Project ↔ skills (which skills a project demonstrates) ───────────
create table public.project_skills (
  project_id uuid not null references public.projects (id) on delete cascade,
  skill_id   uuid not null references public.skills (id) on delete cascade,
  primary key (project_id, skill_id)
);
create index project_skills_skill_idx on public.project_skills (skill_id);

-- ── Project assets (images and documents in storage) ─────────────────
create table public.project_assets (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects (id) on delete cascade,
  kind         text not null check (kind in ('image', 'document')),
  storage_path text not null unique check (char_length(storage_path) <= 300),
  file_name    text not null check (char_length(file_name) <= 200),
  mime_type    text not null check (mime_type in ('image/png','image/jpeg','image/webp','image/gif','application/pdf')),
  size_bytes   integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  caption      text check (char_length(caption) <= 200),
  created_at   timestamptz not null default now()
);
create index project_assets_project_idx on public.project_assets (project_id);

-- ── Collaborators ────────────────────────────────────────────────────
create table public.project_collaborators (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       text check (char_length(role) <= 80),
  status     public.collaborator_status not null default 'invited',
  invited_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index project_collaborators_user_idx on public.project_collaborators (user_id);

-- Collaborators may only flip their own row from invited → accepted.
create or replace function public.collaborators_guard() returns trigger
language plpgsql as $$
declare is_owner boolean;
begin
  select exists (select 1 from public.projects where id = new.project_id and owner_id = (select auth.uid())) into is_owner;
  if tg_op = 'INSERT' then
    new.status := 'invited';
    if new.user_id = (select auth.uid()) then
      raise exception 'you cannot invite yourself' using errcode = '22023';
    end if;
  elsif not is_owner and not public.is_service_role() then
    if new.project_id <> old.project_id or new.user_id <> old.user_id or new.role is distinct from old.role then
      raise exception 'collaborators can only accept an invitation' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger collaborators_guard before insert or update on public.project_collaborators
  for each row execute function public.collaborators_guard();

-- Owner check used by several policies. security definer avoids RLS
-- recursion between projects and project_collaborators.
create or replace function public.owns_project(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects where id = p and owner_id = (select auth.uid()))
$$;

create or replace function public.project_is_public(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.projects pr join public.profiles pf on pf.id = pr.owner_id
    where pr.id = p and pr.status = 'published' and pf.visibility = 'public' and pf.onboarded_at is not null
  )
$$;

create or replace function public.collaborates_on(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.project_collaborators where project_id = p and user_id = (select auth.uid()))
$$;

alter table public.projects enable row level security;
alter table public.project_skills enable row level security;
alter table public.project_assets enable row level security;
alter table public.project_collaborators enable row level security;

-- projects
create policy "projects: owners manage their own" on public.projects for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "projects: published projects on public profiles are readable" on public.projects for select
  using (public.project_is_public(id));
create policy "projects: collaborators can read" on public.projects for select to authenticated
  using (public.collaborates_on(id));

-- project_skills
create policy "project skills: owners manage" on public.project_skills for all to authenticated
  using (public.owns_project(project_id)) with check (public.owns_project(project_id));
create policy "project skills: readable when project is public" on public.project_skills for select
  using (public.project_is_public(project_id));

-- project_assets
create policy "project assets: owners manage" on public.project_assets for all to authenticated
  using (public.owns_project(project_id)) with check (public.owns_project(project_id));
create policy "project assets: readable when project is public" on public.project_assets for select
  using (public.project_is_public(project_id));

-- project_collaborators
create policy "collaborators: owners manage" on public.project_collaborators for all to authenticated
  using (public.owns_project(project_id)) with check (public.owns_project(project_id));
create policy "collaborators: invitees see and answer their invitations" on public.project_collaborators for select to authenticated
  using (user_id = (select auth.uid()));
create policy "collaborators: invitees accept" on public.project_collaborators for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "collaborators: invitees can decline (delete)" on public.project_collaborators for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "collaborators: accepted ones on public projects are readable" on public.project_collaborators for select
  using (status = 'accepted' and public.project_is_public(project_id));

-- ── Storage buckets ──────────────────────────────────────────────────
-- Avatars are public by nature. Project media is private: it is served
-- through short-lived signed URLs, so drafts never leak.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2097152, array['image/png','image/jpeg','image/webp']),
  ('project-media', 'project-media', false, 10485760, array['image/png','image/jpeg','image/webp','image/gif','application/pdf'])
on conflict (id) do nothing;

-- Paths are always "<user id>/<...>", so ownership is the first folder.
create policy "avatars: owners write their folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: owners update their folder" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: owners read their folder" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: owners delete their folder" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "project media: owners write their folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'project-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "project media: owners delete their folder" on storage.objects for delete to authenticated
  using (bucket_id = 'project-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "project media: owners read their folder" on storage.objects for select to authenticated
  using (bucket_id = 'project-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Anyone may read media that belongs to a public project (path: <uid>/<project id>/<file>).
create policy "project media: public project files are readable" on storage.objects for select
  using (
    bucket_id = 'project-media'
    and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$'
    and public.project_is_public(((storage.foldername(name))[2])::uuid)
  );

-- ── Seed: skill catalogue ────────────────────────────────────────────
insert into public.skill_categories (slug, name, sort) values
  ('engineering', 'Software engineering', 1),
  ('data', 'Data & AI', 2),
  ('design', 'Design', 3),
  ('product', 'Product & business', 4),
  ('communication', 'Communication', 5),
  ('infrastructure', 'Infrastructure & security', 6)
on conflict (slug) do nothing;

insert into public.skills (slug, name, category_id)
select s.slug, s.name, c.id
from (values
  ('javascript','JavaScript','engineering'), ('typescript','TypeScript','engineering'), ('react','React','engineering'),
  ('nextjs','Next.js','engineering'), ('vue','Vue','engineering'), ('svelte','Svelte','engineering'),
  ('html-css','HTML & CSS','engineering'), ('nodejs','Node.js','engineering'), ('python','Python','engineering'),
  ('java','Java','engineering'), ('csharp','C#','engineering'), ('go','Go','engineering'), ('rust','Rust','engineering'),
  ('cpp','C++','engineering'), ('c','C','engineering'), ('php','PHP','engineering'), ('ruby','Ruby','engineering'),
  ('kotlin','Kotlin','engineering'), ('swift','Swift','engineering'), ('flutter','Flutter','engineering'),
  ('react-native','React Native','engineering'), ('rest-apis','REST APIs','engineering'), ('graphql','GraphQL','engineering'),
  ('testing','Software testing','engineering'), ('system-design','System design','engineering'),
  ('accessibility','Accessibility','engineering'), ('git','Git','engineering'), ('algorithms','Algorithms & data structures','engineering'),
  ('sql','SQL','data'), ('postgresql','PostgreSQL','data'), ('data-analysis','Data analysis','data'),
  ('data-visualization','Data visualisation','data'), ('machine-learning','Machine learning','data'),
  ('deep-learning','Deep learning','data'), ('llm-apps','LLM application development','data'),
  ('statistics','Statistics','data'), ('excel','Spreadsheets & Excel','data'),
  ('ui-design','UI design','design'), ('ux-research','UX research','design'), ('interaction-design','Interaction design','design'),
  ('figma','Figma','design'), ('motion-design','Motion design','design'), ('graphic-design','Graphic design','design'),
  ('brand-identity','Brand identity','design'), ('illustration','Illustration','design'), ('3d-design','3D design','design'),
  ('product-management','Product management','product'), ('product-strategy','Product strategy','product'),
  ('project-management','Project management','product'), ('marketing','Marketing','product'), ('seo','SEO','product'),
  ('entrepreneurship','Entrepreneurship','product'), ('finance','Finance','product'),
  ('technical-writing','Technical writing','communication'), ('copywriting','Copywriting','communication'),
  ('public-speaking','Public speaking','communication'), ('teaching','Teaching & mentoring','communication'),
  ('video-editing','Video editing','communication'),
  ('devops','DevOps','infrastructure'), ('docker','Docker','infrastructure'), ('kubernetes','Kubernetes','infrastructure'),
  ('aws','AWS','infrastructure'), ('cloud','Cloud architecture','infrastructure'), ('linux','Linux','infrastructure'),
  ('networking','Networking','infrastructure'), ('cybersecurity','Cybersecurity','infrastructure'),
  ('ci-cd','CI/CD','infrastructure')
) as s(slug, name, cat)
join public.skill_categories c on c.slug = s.cat
on conflict (slug) do nothing;

-- ── Lookups that must work across private profiles ───────────────────
-- Inviting a collaborator by username: returns only the public handle,
-- never private profile details.
create or replace function public.find_member(handle text)
-- (search_path is empty here, so no citext: compare lowercase text instead.)
returns table (id uuid, username text, display_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username::text, p.display_name
  from public.profiles p
  where lower(p.username::text) = lower(handle) and p.onboarded_at is not null and (select auth.uid()) is not null
  limit 1
$$;

-- Collaborators of a project, visible to its owner, its collaborators,
-- or anyone when the project is public (accepted collaborators only).
create or replace function public.project_collaborator_list(p uuid)
returns table (user_id uuid, username text, display_name text, role text, status public.collaborator_status)
language sql stable security definer set search_path = '' as $$
  select c.user_id, pf.username::text, pf.display_name, c.role, c.status
  from public.project_collaborators c
  join public.profiles pf on pf.id = c.user_id
  where c.project_id = p
    and (
      public.owns_project(p)
      or public.collaborates_on(p)
      or (c.status = 'accepted' and public.project_is_public(p))
    )
  order by c.invited_at
$$;

-- Functions are executable by PUBLIC by default, so revoke from PUBLIC too.
revoke execute on function public.find_member(text) from public, anon;
grant execute on function public.find_member(text) to authenticated;
grant execute on function public.project_collaborator_list(uuid) to anon, authenticated;
