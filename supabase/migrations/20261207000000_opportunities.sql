-- ════════════════════════════════════════════════════════════════════
-- PROOFSPACE Phase 4: organizations, opportunities, applications,
-- employer pipelines and talent discovery.
--
-- Privacy model:
-- * Employers only ever see what members chose to make public, EXCEPT for
--   people who apply: applying shares a snapshot built by the database
--   from real records (so it can't be doctored), and nothing more.
-- * Talent discovery reads public profiles only.
-- ════════════════════════════════════════════════════════════════════

create type public.opportunity_category as enum (
  'internship', 'full_time', 'part_time', 'freelance', 'open_source',
  'competition', 'hackathon', 'mentorship', 'collaboration', 'sponsored_challenge'
);
create type public.work_mode as enum ('remote', 'hybrid', 'onsite');
create type public.opportunity_status as enum ('draft', 'open', 'closed');
create type public.application_status as enum (
  'submitted', 'reviewing', 'shortlisted', 'interviewing', 'offered', 'hired', 'rejected', 'withdrawn'
);

-- ── Organizations ────────────────────────────────────────────────────
create table public.organizations (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$'),
  name        text not null check (char_length(name) between 2 and 80),
  tagline     text check (char_length(tagline) <= 140),
  about       text check (char_length(about) <= 4000),
  website     text check (website ~ '^https://' and char_length(website) <= 300),
  location    text check (char_length(location) <= 80),
  size        text check (size in ('1-10', '11-50', '51-200', '201-1000', '1000+')),
  logo_path   text check (char_length(logo_path) <= 300),
  -- Set by the platform only. Free "early access" during development.
  plan        text not null default 'early_access' check (plan in ('early_access', 'studio')),
  -- Organisation verification arrives with Phase 5; never set by members.
  verified_at timestamptz,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger organizations_touch before update on public.organizations
  for each row execute function public.touch_updated_at();

create table public.org_members (
  org_id   uuid not null references public.organizations (id) on delete cascade,
  user_id  uuid not null unique references public.profiles (id) on delete cascade, -- one organization per person
  role     text not null check (role in ('owner', 'recruiter')),
  added_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

create or replace function public.is_org_member(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.org_members where org_id = o and user_id = (select auth.uid()))
$$;
create or replace function public.is_org_owner(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.org_members where org_id = o and user_id = (select auth.uid()) and role = 'owner')
$$;
create or replace function public.my_org_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.org_members where user_id = (select auth.uid())
$$;

create or replace function public.organizations_guard() returns trigger
language plpgsql as $$
begin
  if not public.is_service_role() then
    if tg_op = 'INSERT' then
      new.plan := 'early_access';
      new.verified_at := null;
      new.created_by := (select auth.uid());
    elsif new.plan is distinct from old.plan or new.verified_at is distinct from old.verified_at or (new.created_by is distinct from old.created_by and new.created_by is not null) then
      raise exception 'plan, verification and creator are set by the platform' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger organizations_guard before insert or update on public.organizations
  for each row execute function public.organizations_guard();

-- The creator becomes the first owner.
create or replace function public.organizations_add_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.org_members (org_id, user_id, role) values (new.id, new.created_by, 'owner');
  return new;
end $$;
create trigger organizations_add_owner after insert on public.organizations
  for each row execute function public.organizations_add_owner();

alter table public.organizations enable row level security;
alter table public.org_members enable row level security;

create policy "orgs: profiles are public" on public.organizations for select using (true);
create policy "orgs: onboarded members without an org can create one" on public.organizations for insert to authenticated
  with check (
    public.my_org_id() is null
    and exists (select 1 from public.profiles where id = (select auth.uid()) and onboarded_at is not null)
  );
create policy "orgs: owners update" on public.organizations for update to authenticated
  using (public.is_org_owner(id)) with check (public.is_org_owner(id));
create policy "orgs: owners delete" on public.organizations for delete to authenticated
  using (public.is_org_owner(id));

create policy "org members: visible to the team" on public.org_members for select to authenticated
  using (public.is_org_member(org_id));
-- No insert policy: owners invite, and people join only by accepting (accept_org_invite).
create policy "org members: owners remove recruiters, anyone can leave as recruiter" on public.org_members for delete to authenticated
  using ((public.is_org_owner(org_id) and role = 'recruiter') or (user_id = (select auth.uid()) and role = 'recruiter'));

-- Team invitations. Joining ties a person to one organisation, so it needs their consent.
create table public.org_invites (
  org_id     uuid not null references public.organizations (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
alter table public.org_invites enable row level security;
create policy "org invites: owners and the invitee read" on public.org_invites for select to authenticated
  using (public.is_org_owner(org_id) or user_id = (select auth.uid()));
create policy "org invites: owners invite" on public.org_invites for insert to authenticated
  with check (public.is_org_owner(org_id) and invited_by = (select auth.uid()) and user_id <> (select auth.uid()));
create policy "org invites: owners cancel, the invitee declines" on public.org_invites for delete to authenticated
  using (public.is_org_owner(org_id) or user_id = (select auth.uid()));

create or replace function public.accept_org_invite(o uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'sign in first' using errcode = '42501'; end if;
  if not exists (select 1 from public.org_invites where org_id = o and user_id = me) then
    raise exception 'no invitation' using errcode = '42501';
  end if;
  if exists (select 1 from public.org_members where user_id = me) then
    raise exception 'you already belong to an organization' using errcode = 'P0001';
  end if;
  insert into public.org_members (org_id, user_id, role) values (o, me, 'recruiter');
  delete from public.org_invites where user_id = me;
end $$;
revoke execute on function public.accept_org_invite(uuid) from public, anon;
grant execute on function public.accept_org_invite(uuid) to authenticated;

-- Names of your own team (and of people you've invited), including private profiles.
create or replace function public.org_team(o uuid)
returns table (user_id uuid, role text, added_at timestamptz, username text, display_name text)
language sql stable security definer set search_path = '' as $$
  select m.user_id, m.role, m.added_at, p.username::text, p.display_name
  from public.org_members m join public.profiles p on p.id = m.user_id
  where m.org_id = o and exists (select 1 from public.org_members me where me.org_id = o and me.user_id = (select auth.uid()))
  union all
  select i.user_id, 'invited', i.created_at, p.username::text, p.display_name
  from public.org_invites i join public.profiles p on p.id = i.user_id
  where i.org_id = o and exists (select 1 from public.org_members me where me.org_id = o and me.user_id = (select auth.uid()) and me.role = 'owner')
  order by 3
$$;
revoke execute on function public.org_team(uuid) from public, anon;
grant execute on function public.org_team(uuid) to authenticated;

-- ── Opportunities ────────────────────────────────────────────────────
-- Early-access organisations have up to 5 seats (owner included).
create or replace function public.org_members_seats() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select plan from public.organizations where id = new.org_id) = 'early_access'
     and (select count(*) from public.org_members where org_id = new.org_id) >= 5 then
    raise exception 'early-access organizations have 5 seats' using errcode = 'P0001', hint = 'plan_limit';
  end if;
  return new;
end $$;
revoke execute on function public.org_members_seats() from public, anon, authenticated;
create trigger org_members_seats before insert on public.org_members
  for each row execute function public.org_members_seats();

create table public.opportunities (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organizations (id) on delete cascade,
  created_by   uuid references public.profiles (id) on delete set null,
  title        text not null check (char_length(title) between 3 and 120),
  category     public.opportunity_category not null,
  summary      text not null check (char_length(summary) between 10 and 280),
  description  text check (char_length(description) <= 10000),
  location     text check (char_length(location) <= 80),
  work_mode    public.work_mode not null default 'remote',
  compensation text check (char_length(compensation) <= 120),
  deadline     date,
  status       public.opportunity_status not null default 'draft',
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index opportunities_open_idx on public.opportunities (published_at desc) where status = 'open';
create index opportunities_org_idx on public.opportunities (org_id, updated_at desc);
create trigger opportunities_touch before update on public.opportunities
  for each row execute function public.touch_updated_at();

-- Open-listing limit per plan, enforced here so no client can bypass it.
create or replace function public.opportunities_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  org_plan text;
  open_count int;
begin
  if tg_op = 'UPDATE' and new.org_id <> old.org_id then
    raise exception 'opportunities cannot move between organizations' using errcode = '42501';
  end if;
  if new.status = 'open' then
    if new.published_at is null then new.published_at := now(); end if;
    if tg_op = 'INSERT' or old.status <> 'open' then
      select plan into org_plan from public.organizations where id = new.org_id;
      select count(*) into open_count from public.opportunities where org_id = new.org_id and status = 'open' and id <> new.id;
      if org_plan = 'early_access' and open_count >= 3 then
        raise exception 'early-access organizations can have 3 open opportunities' using errcode = 'P0001', hint = 'plan_limit';
      end if;
    end if;
  end if;
  return new;
end $$;
create trigger opportunities_guard before insert or update on public.opportunities
  for each row execute function public.opportunities_guard();

create table public.opportunity_skills (
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  skill_id       uuid not null references public.skills (id) on delete cascade,
  importance     text not null check (importance in ('required', 'nice')),
  primary key (opportunity_id, skill_id)
);
create index opportunity_skills_skill_idx on public.opportunity_skills (skill_id);

create or replace function public.opportunity_is_listed(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.opportunities where id = o and status in ('open', 'closed'))
$$;
create or replace function public.manages_opportunity(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.opportunities op join public.org_members m on m.org_id = op.org_id
    where op.id = o and m.user_id = (select auth.uid())
  )
$$;

alter table public.opportunities enable row level security;
alter table public.opportunity_skills enable row level security;

create policy "opportunities: listed ones are public" on public.opportunities for select
  using (status in ('open', 'closed'));
create policy "opportunities: the team sees all of theirs" on public.opportunities for select to authenticated
  using (public.is_org_member(org_id));
create policy "opportunities: the team creates" on public.opportunities for insert to authenticated
  with check (public.is_org_member(org_id) and created_by = (select auth.uid()));
create policy "opportunities: the team updates" on public.opportunities for update to authenticated
  using (public.is_org_member(org_id)) with check (public.is_org_member(org_id));

create policy "opportunity skills: public with the listing" on public.opportunity_skills for select
  using (public.opportunity_is_listed(opportunity_id));
create policy "opportunity skills: the team manages" on public.opportunity_skills for all to authenticated
  using (public.manages_opportunity(opportunity_id)) with check (public.manages_opportunity(opportunity_id));

-- ── Saved opportunities (members) ────────────────────────────────────
create table public.saved_opportunities (
  user_id        uuid not null references public.profiles (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);
alter table public.saved_opportunities enable row level security;
create policy "saved opportunities: owners manage" on public.saved_opportunities for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.opportunity_is_listed(opportunity_id));

-- ── Applications ─────────────────────────────────────────────────────
create table public.applications (
  id             uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  applicant_id   uuid not null references public.profiles (id) on delete cascade,
  status         public.application_status not null default 'submitted',
  cover_note     text check (char_length(cover_note) <= 3000),
  -- What the applicant shared, built by apply_to_opportunity() from real rows.
  snapshot       jsonb not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (opportunity_id, applicant_id)
);
create index applications_applicant_idx on public.applications (applicant_id, created_at desc);
create or replace function public.has_applications(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applications where opportunity_id = o)
$$;
create or replace function public.applied_to(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applications where opportunity_id = o and applicant_id = (select auth.uid()))
$$;

-- Only drafts nobody has applied to can be deleted, so applicants never lose their records.
create policy "opportunities: the team deletes unused drafts" on public.opportunities for delete to authenticated
  using (public.is_org_member(org_id) and status = 'draft' and not public.has_applications(id));
-- Applicants keep seeing what they applied to, even if it is later moved back to draft.
create policy "opportunities: applicants see what they applied to" on public.opportunities for select to authenticated
  using (public.applied_to(id));


create trigger applications_touch before update on public.applications
  for each row execute function public.touch_updated_at();

-- The team moves applications through the pipeline; applicants can only withdraw.
create or replace function public.applications_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare manager boolean;
begin
  if public.is_service_role() then return new; end if;
  if new.opportunity_id <> old.opportunity_id or new.applicant_id <> old.applicant_id
     or new.snapshot is distinct from old.snapshot or new.created_at <> old.created_at then
    raise exception 'only the status of an application can change' using errcode = '42501';
  end if;
  manager := public.manages_opportunity(old.opportunity_id);
  if old.applicant_id = (select auth.uid()) and not manager then
    if new.status <> 'withdrawn' or new.cover_note is distinct from old.cover_note then
      raise exception 'applicants can only withdraw' using errcode = '42501';
    end if;
  elsif manager then
    if old.status = 'withdrawn' then
      raise exception 'withdrawn applications are closed to changes' using errcode = '42501';
    elsif new.status = 'withdrawn' then
      raise exception 'only the applicant can withdraw' using errcode = '42501';
    elsif new.cover_note is distinct from old.cover_note then
      raise exception 'only the status of an application can change' using errcode = '42501';
    end if;
  else
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger applications_guard before update on public.applications
  for each row execute function public.applications_guard();

alter table public.applications enable row level security;
create policy "applications: applicants read theirs" on public.applications for select to authenticated
  using (applicant_id = (select auth.uid()));
create policy "applications: the team reads its applications" on public.applications for select to authenticated
  using (public.manages_opportunity(opportunity_id));
create policy "applications: applicants and the team update (guarded)" on public.applications for update to authenticated
  using (applicant_id = (select auth.uid()) or public.manages_opportunity(opportunity_id));
-- No insert policy: applying goes through apply_to_opportunity().

-- Builds the profile an applicant shares, from real records only.
create or replace function public.application_snapshot(uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'profile', (
      select jsonb_build_object('username', p.username::text, 'display_name', p.display_name, 'headline', p.headline, 'bio', p.bio,
        'location', p.location, 'website', p.website, 'github_username', p.github_username, 'avatar_path', p.avatar_path,
        'visibility', p.visibility)
      from public.profiles p where p.id = uid
    ),
    'skills', coalesce((
      select jsonb_agg(jsonb_build_object(
        'skill_id', s.id, 'name', s.name, 'proficiency', us.proficiency, 'evidence_level', us.evidence_level,
        'assessment', (
          select jsonb_build_object('level', a.overall_level, 'sufficiency', a.sufficiency, 'summary', a.result ->> 'summary', 'completed_at', a.completed_at)
          from public.assessments a where a.user_skill_id = us.id and a.status = 'completed'
          order by a.completed_at desc limit 1
        )
      ) order by s.name)
      from public.user_skills us join public.skills s on s.id = us.skill_id
      where us.user_id = uid and us.is_public
    ), '[]'::jsonb),
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object('id', pr.id, 'slug', pr.slug, 'title', pr.title, 'summary', pr.summary,
        'technologies', pr.technologies, 'repo_url', pr.repo_url, 'demo_url', pr.demo_url,
        'skills', (select coalesce(jsonb_agg(ps.skill_id), '[]'::jsonb) from public.project_skills ps where ps.project_id = pr.id)
      ) order by pr.published_at desc)
      from public.projects pr where pr.owner_id = uid and pr.status = 'published'
    ), '[]'::jsonb),
    'shared_at', now()
  )
$$;
revoke execute on function public.application_snapshot(uuid) from public, anon, authenticated;

create or replace function public.apply_to_opportunity(opp uuid, note text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  o public.opportunities;
  new_id uuid;
begin
  if me is null then raise exception 'sign in to apply' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = me and onboarded_at is not null) then
    raise exception 'finish setting up your profile first' using errcode = '42501';
  end if;
  select * into o from public.opportunities where id = opp;
  if o.id is null or o.status <> 'open' then raise exception 'this opportunity is not open' using errcode = 'P0001'; end if;
  if o.deadline is not null and o.deadline < current_date then raise exception 'the deadline has passed' using errcode = 'P0001'; end if;
  if exists (select 1 from public.org_members where org_id = o.org_id and user_id = me) then
    raise exception 'you cannot apply to your own organization' using errcode = 'P0001';
  end if;
  if note is not null and char_length(note) > 3000 then raise exception 'note too long' using errcode = '22001'; end if;
  insert into public.applications (opportunity_id, applicant_id, cover_note, snapshot)
  values (opp, me, nullif(btrim(note), ''), public.application_snapshot(me))
  returning id into new_id;
  return new_id;
end $$;
revoke execute on function public.apply_to_opportunity(uuid, text) from public, anon;
grant execute on function public.apply_to_opportunity(uuid, text) to authenticated;

-- ── Private team notes, and messages between applicant and team ──────
create table public.application_notes (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  author_id      uuid references public.profiles (id) on delete set null,
  body           text not null check (char_length(body) between 1 and 2000),
  created_at     timestamptz not null default now()
);
create index application_notes_app_idx on public.application_notes (application_id, created_at);

create or replace function public.manages_application(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.applications ap
    join public.opportunities op on op.id = ap.opportunity_id
    join public.org_members m on m.org_id = op.org_id
    where ap.id = a and m.user_id = (select auth.uid())
  )
$$;
create or replace function public.is_applicant(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applications where id = a and applicant_id = (select auth.uid()))
$$;

alter table public.application_notes enable row level security;
create policy "notes: the team only" on public.application_notes for select to authenticated
  using (public.manages_application(application_id));
create policy "notes: the team writes" on public.application_notes for insert to authenticated
  with check (public.manages_application(application_id) and author_id = (select auth.uid()));
create policy "notes: authors delete" on public.application_notes for delete to authenticated
  using (author_id = (select auth.uid()) and public.manages_application(application_id));

create table public.application_messages (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  sender_id      uuid references public.profiles (id) on delete set null,
  body           text not null check (char_length(body) between 1 and 2000),
  created_at     timestamptz not null default now()
);
create index application_messages_app_idx on public.application_messages (application_id, created_at);
alter table public.application_messages enable row level security;
create policy "messages: applicant and team read" on public.application_messages for select to authenticated
  using (public.is_applicant(application_id) or public.manages_application(application_id));
create policy "messages: applicant and team write" on public.application_messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and (public.is_applicant(application_id) or public.manages_application(application_id)));

-- ── Talent discovery: saved candidates and invitations ───────────────
create or replace function public.profile_is_public(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = u and visibility = 'public' and onboarded_at is not null)
$$;

create table public.saved_candidates (
  org_id     uuid not null references public.organizations (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  saved_by   uuid references public.profiles (id) on delete set null,
  note       text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
alter table public.saved_candidates enable row level security;
create policy "saved candidates: the team reads" on public.saved_candidates for select to authenticated
  using (public.is_org_member(org_id));
create policy "saved candidates: the team saves public profiles" on public.saved_candidates for insert to authenticated
  with check (public.is_org_member(org_id) and saved_by = (select auth.uid()) and public.profile_is_public(user_id));
create policy "saved candidates: the team edits notes" on public.saved_candidates for update to authenticated
  using (public.is_org_member(org_id)) with check (public.is_org_member(org_id));
create policy "saved candidates: the team removes" on public.saved_candidates for delete to authenticated
  using (public.is_org_member(org_id));

create table public.opportunity_invites (
  id             uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  invited_by     uuid references public.profiles (id) on delete set null,
  message        text check (char_length(message) <= 1000),
  created_at     timestamptz not null default now(),
  unique (opportunity_id, user_id)
);
create index opportunity_invites_user_idx on public.opportunity_invites (user_id, created_at desc);
alter table public.opportunity_invites enable row level security;
create policy "invites: the invitee and the team read" on public.opportunity_invites for select to authenticated
  using (user_id = (select auth.uid()) or public.manages_opportunity(opportunity_id));
create policy "invites: the team invites public profiles to open opportunities" on public.opportunity_invites for insert to authenticated
  with check (
    invited_by = (select auth.uid())
    and public.manages_opportunity(opportunity_id)
    and public.profile_is_public(user_id)
    and exists (select 1 from public.opportunities where id = opportunity_id and status = 'open')
  );
create policy "invites: the invitee dismisses, the team withdraws" on public.opportunity_invites for delete to authenticated
  using (user_id = (select auth.uid()) or public.manages_opportunity(opportunity_id));

-- ── Storage: organization logos (public) ─────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('org-logos', 'org-logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;
-- Path: "<org id>/<file>"; only that organization's owners may write.
create policy "org logos: owners write" on storage.objects for insert to authenticated
  with check (bucket_id = 'org-logos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' and public.is_org_owner(((storage.foldername(name))[1])::uuid));
create policy "org logos: owners read" on storage.objects for select to authenticated
  using (bucket_id = 'org-logos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' and public.is_org_owner(((storage.foldername(name))[1])::uuid));
create policy "org logos: owners delete" on storage.objects for delete to authenticated
  using (bucket_id = 'org-logos' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$' and public.is_org_owner(((storage.foldername(name))[1])::uuid));
