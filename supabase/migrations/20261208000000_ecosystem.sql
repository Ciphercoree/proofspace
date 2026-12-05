-- PROOFSPACE Phase 5: ecosystem.
-- Community (follows, comments, reactions, blocks, reports), notifications,
-- verification records, and subscriptions (written only by the Stripe webhook).
--
-- Rules this file enforces:
--   * Nobody can write a notification, a verified record or a subscription for
--     themselves. Triggers and the server (service role) create them.
--   * A skill's evidence level is recomputed from real records only:
--     verified  ← an accepted credential from an organisation PROOFSPACE has verified
--     review    ← a human review that was approved
--     ai        ← an assessment that earned the AI-assessed label
--   * Blocking someone removes follows both ways and stops them following,
--     commenting on or reacting to your work.

-- ── Helpers ──────────────────────────────────────────────────────────
create or replace function public.is_onboarded(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = u and onboarded_at is not null)
$$;

-- ── Blocks ───────────────────────────────────────────────────────────
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;
create policy "blocks: owners read" on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "blocks: owners block" on public.blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "blocks: owners unblock" on public.blocks for delete to authenticated using (blocker_id = (select auth.uid()));

create or replace function public.blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  )
$$;

-- The caller's own block list, with names, even for private profiles they blocked.
create or replace function public.my_blocked()
returns table (id uuid, username text, display_name text, avatar_path text, blocked_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username::text, p.display_name, p.avatar_path, b.created_at
  from public.blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = (select auth.uid())
  order by b.created_at desc
$$;
revoke execute on function public.my_blocked() from public, anon;
grant execute on function public.my_blocked() to authenticated;


-- ── Follows ──────────────────────────────────────────────────────────
-- No public follower counts: following is for keeping up with work, not for status.
create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id);
alter table public.follows enable row level security;
create policy "follows: the two people involved read" on public.follows for select to authenticated
  using (follower_id = (select auth.uid()) or followee_id = (select auth.uid()));
create policy "follows: follow public profiles" on public.follows for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and public.is_onboarded(follower_id)
    and public.profile_is_public(followee_id)
    and not public.blocked_between(follower_id, followee_id)
  );
create policy "follows: unfollow, or remove a follower" on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()) or followee_id = (select auth.uid()));

create or replace function public.blocks_cleanup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and followee_id = new.blocked_id)
     or (follower_id = new.blocked_id and followee_id = new.blocker_id);
  delete from public.project_reactions r using public.projects p
  where r.project_id = p.id and p.owner_id = new.blocker_id and r.user_id = new.blocked_id;
  return new;
end $$;

-- ── Comments and reactions on public projects ────────────────────────
alter table public.projects add column allow_comments boolean not null default true;

create or replace function public.project_owner(p uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select owner_id from public.projects where id = p
$$;

create or replace function public.can_engage(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.project_is_public(p)
    and public.is_onboarded((select auth.uid()))
    and not public.blocked_between((select auth.uid()), public.project_owner(p))
$$;

create table public.project_comments (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  hidden_at  timestamptz,
  hidden_reason text check (char_length(hidden_reason) <= 300),
  created_at timestamptz not null default now(),
  edited_at  timestamptz
);
create index project_comments_project_idx on public.project_comments (project_id, created_at);
alter table public.project_comments enable row level security;
create policy "comments: visible with the project" on public.project_comments for select
  using (public.project_is_public(project_id) and hidden_at is null);
create policy "comments: authors and project owners see all" on public.project_comments for select to authenticated
  using (author_id = (select auth.uid()) or public.owns_project(project_id));
create policy "comments: members comment where allowed" on public.project_comments for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and public.can_engage(project_id)
    and exists (select 1 from public.projects where id = project_id and allow_comments)
  );
create policy "comments: authors edit" on public.project_comments for update to authenticated
  using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));
create policy "comments: authors and project owners delete" on public.project_comments for delete to authenticated
  using (author_id = (select auth.uid()) or public.owns_project(project_id));

-- Authors may only change the text. Hiding is for moderators (service role).
create or replace function public.project_comments_guard() returns trigger
language plpgsql as $$
begin
  if public.is_service_role() then return new; end if;
  if tg_op = 'INSERT' then
    new.hidden_at := null; new.hidden_reason := null; new.edited_at := null; new.created_at := now();
  elsif new.project_id <> old.project_id or new.author_id <> old.author_id or new.created_at <> old.created_at
     or new.hidden_at is distinct from old.hidden_at or new.hidden_reason is distinct from old.hidden_reason then
    raise exception 'only the text of a comment can change' using errcode = '42501';
  else
    new.edited_at := now();
  end if;
  return new;
end $$;
create trigger project_comments_guard before insert or update on public.project_comments
  for each row execute function public.project_comments_guard();

create table public.project_reactions (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('useful', 'well_built', 'learned')),
  created_at timestamptz not null default now(),
  primary key (project_id, user_id, kind)
);
alter table public.project_reactions enable row level security;
-- Reactions are quiet feedback for the author: no public counts, and nobody else sees who reacted.
create policy "reactions: the reactor and the project owner read" on public.project_reactions for select to authenticated
  using (user_id = (select auth.uid()) or public.owns_project(project_id));
create policy "reactions: members react to others' work" on public.project_reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_engage(project_id) and public.project_owner(project_id) <> (select auth.uid()));
create policy "reactions: take back your own" on public.project_reactions for delete to authenticated
  using (user_id = (select auth.uid()));

-- Visible comments on a public project, with the author's name. Authors with
-- private profiles are named but not linked (author_public is false).
create or replace function public.project_comment_list(p uuid)
returns table (id uuid, author_id uuid, body text, created_at timestamptz, edited_at timestamptz,
               username text, display_name text, avatar_path text, author_public boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.author_id, c.body, c.created_at, c.edited_at, pr.username::text, pr.display_name,
         case when pr.visibility = 'public' then pr.avatar_path end, pr.visibility = 'public'
  from public.project_comments c join public.profiles pr on pr.id = c.author_id
  where c.project_id = p and c.hidden_at is null and public.project_is_public(p)
  order by c.created_at
  limit 300
$$;
grant execute on function public.project_comment_list(uuid) to anon, authenticated;

create trigger blocks_cleanup after insert on public.blocks
  for each row execute function public.blocks_cleanup();

-- ── Reports (moderation) ─────────────────────────────────────────────
create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  target_type text not null check (target_type in ('profile', 'project', 'comment', 'opportunity', 'organization')),
  target_id   uuid not null,
  reason      text not null check (reason in ('spam', 'harassment', 'misleading', 'impersonation', 'inappropriate', 'other')),
  details     text check (char_length(details) <= 1000),
  status      text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  resolution  text check (char_length(resolution) <= 1000),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
create index reports_open_idx on public.reports (created_at) where status = 'open';
alter table public.reports enable row level security;
create policy "reports: reporters read theirs" on public.reports for select to authenticated using (reporter_id = (select auth.uid()));
create policy "reports: members report" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open' and resolved_by is null and resolved_at is null and resolution is null);
-- Moderators work through the server (service role); members can't update reports.

-- ── Notifications ────────────────────────────────────────────────────
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in (
               'message', 'application_received', 'application_status', 'application_withdrawn',
               'opportunity_invite', 'team_invite', 'project_invite', 'credential_offer',
               'follow', 'comment', 'verification')),
  title      text not null check (char_length(title) <= 200),
  body       text check (char_length(body) <= 500),
  href       text check (href ~ '^/[^/]'),
  actor_id   uuid references public.profiles (id) on delete set null,
  read_at    timestamptz,
  email_status text check (email_status in ('sending', 'sent', 'skipped', 'failed')),
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_email_idx on public.notifications (created_at) where email_status is null;
alter table public.notifications enable row level security;
create policy "notifications: owners read" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: owners mark read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications: owners clear" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
-- No insert policy: only the triggers below create notifications.

create or replace function public.notifications_guard() returns trigger
language plpgsql as $$
begin
  if public.is_service_role() then return new; end if;
  if new.user_id <> old.user_id or new.kind <> old.kind or new.title <> old.title or new.body is distinct from old.body
     or new.href is distinct from old.href or (new.actor_id is distinct from old.actor_id and new.actor_id is not null) or new.created_at <> old.created_at
     or new.email_status is distinct from old.email_status or new.emailed_at is distinct from old.emailed_at then
    raise exception 'you can only mark notifications as read' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger notifications_guard before update on public.notifications
  for each row execute function public.notifications_guard();

create or replace function public.notify(recipient uuid, k text, t text, b text, link text, actor uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if recipient is null or recipient = actor then return; end if;
  if actor is not null and public.blocked_between(recipient, actor) then return; end if;
  insert into public.notifications (user_id, kind, title, body, href, actor_id)
  values (recipient, k, left(t, 200), left(b, 500), link, actor);
end $$;
revoke execute on function public.notify(uuid, text, text, text, text, uuid) from public, anon, authenticated;

create or replace function public.display_name_of(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(display_name, '@' || username::text, 'Someone') from public.profiles where id = u
$$;

create table public.notification_settings (
  user_id            uuid primary key references public.profiles (id) on delete cascade,
  email_enabled      boolean not null default true,
  email_messages     boolean not null default true,
  email_applications boolean not null default true,
  email_invitations  boolean not null default true,
  email_verification boolean not null default true,
  email_community    boolean not null default false,
  unsubscribe_token  uuid not null unique default gen_random_uuid(),
  updated_at         timestamptz not null default now()
);
alter table public.notification_settings enable row level security;
create policy "notification settings: owners read" on public.notification_settings for select to authenticated using (user_id = (select auth.uid()));
create policy "notification settings: owners create" on public.notification_settings for insert to authenticated with check (user_id = (select auth.uid()));
create policy "notification settings: owners update" on public.notification_settings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create or replace function public.notification_settings_guard() returns trigger
language plpgsql as $$
begin
  if not public.is_service_role() then
    if tg_op = 'INSERT' then new.unsubscribe_token := gen_random_uuid();
    elsif new.unsubscribe_token <> old.unsubscribe_token then
      raise exception 'the unsubscribe token is set by the platform' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger notification_settings_guard before insert or update on public.notification_settings
  for each row execute function public.notification_settings_guard();

create or replace function public.profiles_settings_row() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notification_settings (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger profiles_settings_row after insert on public.profiles
  for each row execute function public.profiles_settings_row();
insert into public.notification_settings (user_id) select id from public.profiles on conflict do nothing;

-- Claims a batch of unsent notifications for the email dispatcher, so two
-- dispatchers can never send the same email. Server (service role) only.
create or replace function public.claim_email_batch(n int) returns setof public.notifications
language sql security definer set search_path = '' as $$
  update public.notifications set email_status = 'sending', emailed_at = now()
  where id in (
    select id from public.notifications
    where email_status is null and created_at > now() - interval '2 days'
    order by created_at limit least(n, 100)
    for update skip locked
  )
  returning *
$$;
revoke execute on function public.claim_email_batch(int) from public, anon, authenticated;

-- ── Notification triggers ────────────────────────────────────────────
create or replace function public.notify_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a public.applications; o public.opportunities; m record;
begin
  select * into a from public.applications where id = new.application_id;
  select * into o from public.opportunities where id = a.opportunity_id;
  if new.sender_id = a.applicant_id then
    for m in select user_id from public.org_members where org_id = o.org_id loop
      perform public.notify(m.user_id, 'message', public.display_name_of(new.sender_id) || ' sent a message', o.title,
        '/studio/applications/' || a.id, new.sender_id);
    end loop;
  else
    perform public.notify(a.applicant_id, 'message', 'New message about ' || o.title, left(new.body, 200),
      '/dashboard/applications/' || a.id, new.sender_id);
  end if;
  return new;
end $$;
create trigger notify_message after insert on public.application_messages
  for each row execute function public.notify_message();

create or replace function public.status_label(s public.application_status) returns text
language sql immutable as $$
  select case s
    when 'submitted' then 'Submitted' when 'reviewing' then 'Reviewing' when 'shortlisted' then 'Shortlisted'
    when 'interviewing' then 'Interviewing' when 'offered' then 'Offered' when 'hired' then 'Hired'
    when 'rejected' then 'Not progressing' when 'withdrawn' then 'Withdrawn' end
$$;

create or replace function public.notify_application() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.opportunities; m record;
begin
  select * into o from public.opportunities where id = new.opportunity_id;
  if tg_op = 'INSERT' then
    for m in select user_id from public.org_members where org_id = o.org_id loop
      perform public.notify(m.user_id, 'application_received', 'New application for ' || o.title,
        public.display_name_of(new.applicant_id) || ' applied.', '/studio/applications/' || new.id, new.applicant_id);
    end loop;
  elsif new.status is distinct from old.status then
    if new.status = 'withdrawn' then
      for m in select user_id from public.org_members where org_id = o.org_id loop
        perform public.notify(m.user_id, 'application_withdrawn', public.display_name_of(new.applicant_id) || ' withdrew',
          o.title, '/studio/applications/' || new.id, new.applicant_id);
      end loop;
    else
      perform public.notify(new.applicant_id, 'application_status', 'Update on your application',
        o.title || ': ' || public.status_label(new.status), '/dashboard/applications/' || new.id, (select auth.uid()));
    end if;
  end if;
  return new;
end $$;
create trigger notify_application after insert or update of status on public.applications
  for each row execute function public.notify_application();

create or replace function public.notify_opportunity_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.opportunities; org text;
begin
  select * into o from public.opportunities where id = new.opportunity_id;
  select name into org from public.organizations where id = o.org_id;
  perform public.notify(new.user_id, 'opportunity_invite', org || ' invited you to apply', o.title,
    '/opportunities/' || o.id, new.invited_by);
  return new;
end $$;
create trigger notify_opportunity_invite after insert on public.opportunity_invites
  for each row execute function public.notify_opportunity_invite();

create or replace function public.notify_team_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify(new.user_id, 'team_invite', (select name from public.organizations where id = new.org_id) || ' invited you to their team',
    'Accept or decline in Employer Studio.', '/studio', new.invited_by);
  return new;
end $$;
create trigger notify_team_invite after insert on public.org_invites
  for each row execute function public.notify_team_invite();

create or replace function public.notify_project_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.projects;
begin
  if new.status <> 'invited' then return new; end if;
  select * into p from public.projects where id = new.project_id;
  perform public.notify(new.user_id, 'project_invite', public.display_name_of(p.owner_id) || ' added you as a collaborator',
    p.title, '/dashboard', p.owner_id);
  return new;
end $$;
create trigger notify_project_invite after insert on public.project_collaborators
  for each row execute function public.notify_project_invite();

create or replace function public.notify_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify(new.followee_id, 'follow', public.display_name_of(new.follower_id) || ' followed you', null,
    '/u/' || (select username::text from public.profiles where id = new.follower_id), new.follower_id);
  return new;
end $$;
create trigger notify_follow after insert on public.follows
  for each row execute function public.notify_follow();

create or replace function public.notify_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.projects; owner_name text;
begin
  select * into p from public.projects where id = new.project_id;
  select username::text into owner_name from public.profiles where id = p.owner_id;
  perform public.notify(p.owner_id, 'comment', public.display_name_of(new.author_id) || ' commented on ' || p.title,
    left(new.body, 200), '/u/' || owner_name || '/' || p.slug || '#comments', new.author_id);
  return new;
end $$;
create trigger notify_comment after insert on public.project_comments
  for each row execute function public.notify_comment();

-- ── Subscriptions (Stripe) ───────────────────────────────────────────
-- Written only by the Stripe webhook through the service role. Members and teams can read their own.
create table public.billing_customers (
  stripe_customer_id text primary key,
  user_id uuid unique references public.profiles (id) on delete cascade,
  org_id  uuid unique references public.organizations (id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (org_id is null))
);
alter table public.billing_customers enable row level security;   -- no policies: server only

create table public.subscriptions (
  stripe_subscription_id text primary key,
  stripe_customer_id     text not null,
  user_id  uuid references public.profiles (id) on delete cascade,
  org_id   uuid references public.organizations (id) on delete cascade,
  plan     text not null check (plan in ('pro', 'studio')),
  status   text not null,
  price_id text,
  quantity int not null default 1 check (quantity >= 1),
  billing_interval text check (billing_interval in ('month', 'year')),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  livemode boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((user_id is null) <> (org_id is null))
);
alter table public.subscriptions enable row level security;
create policy "subscriptions: members read their own" on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy "subscriptions: teams read their organisation's" on public.subscriptions for select to authenticated
  using (org_id is not null and public.is_org_member(org_id));

create or replace function public.user_plan(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when exists (
    select 1 from public.subscriptions where user_id = u and plan = 'pro' and status in ('active', 'trialing', 'past_due')
  ) then 'pro' else 'free' end
$$;

-- Your own plan. user_plan(u) itself is server-only so nobody can probe other people's plans.
create or replace function public.my_plan() returns text
language sql stable security definer set search_path = '' as $$
  select public.user_plan((select auth.uid()))
$$;
revoke execute on function public.user_plan(uuid) from public, anon, authenticated;
revoke execute on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

create or replace function public.org_seat_limit(o uuid) returns int
language sql stable security definer set search_path = '' as $$
  select case
    when (select plan from public.organizations where id = o) = 'studio'
      then coalesce((select max(quantity) from public.subscriptions where org_id = o and plan = 'studio' and status in ('active', 'trialing', 'past_due')), 1)
    else 5 end
$$;

-- Keeps organizations.plan in step with the organisation's Studio subscription.
create or replace function public.subscriptions_sync_org() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o uuid := coalesce(new.org_id, old.org_id);
begin
  if o is null then return null; end if;
  update public.organizations set plan = case when exists (
    select 1 from public.subscriptions where org_id = o and plan = 'studio' and status in ('active', 'trialing', 'past_due')
  ) then 'studio' else 'early_access' end where id = o;
  return null;
end $$;
create trigger subscriptions_sync_org after insert or update or delete on public.subscriptions
  for each row execute function public.subscriptions_sync_org();

-- Seats: 5 on early access, the purchased quantity on Studio.
create or replace function public.org_members_seats() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.org_members where org_id = new.org_id) >= public.org_seat_limit(new.org_id) then
    raise exception 'your organization has no free seats' using errcode = 'P0001', hint = 'plan_limit';
  end if;
  return new;
end $$;

-- ── Verification records ─────────────────────────────────────────────
create type public.verification_method as enum ('github_repo', 'human_review', 'org_credential');
create type public.verification_status as enum ('pending', 'verified', 'rejected', 'revoked');

create table public.verifications (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,   -- the subject
  method         public.verification_method not null,
  status         public.verification_status not null default 'pending',
  title          text not null check (char_length(title) between 3 and 160),
  summary        text check (char_length(summary) <= 2000),
  project_id     uuid references public.projects (id) on delete cascade,
  user_skill_id  uuid references public.user_skills (id) on delete cascade,
  skill_id       uuid references public.skills (id) on delete set null,
  issuer_org_id  uuid references public.organizations (id) on delete set null,
  issuer_user_id uuid references public.profiles (id) on delete set null,
  issuer_name    text check (char_length(issuer_name) <= 120),                       -- shown on the record, frozen at decision
  evidence_ref   text check (char_length(evidence_ref) <= 500),
  challenge      text check (char_length(challenge) <= 80),
  decided_at     timestamptz,
  expires_at     timestamptz,
  revoked_at     timestamptz,
  revocation_reason text check (char_length(revocation_reason) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (method <> 'github_repo' or project_id is not null),
  check (method <> 'human_review' or user_skill_id is not null)
);
create index verifications_user_idx on public.verifications (user_id, created_at desc);
create index verifications_review_queue_idx on public.verifications (created_at) where method = 'human_review' and status = 'pending';
create unique index verifications_one_open_repo on public.verifications (project_id) where method = 'github_repo' and status in ('pending', 'verified');
create unique index verifications_one_open_review on public.verifications (user_skill_id) where method = 'human_review' and status = 'pending';
create trigger verifications_touch before update on public.verifications
  for each row execute function public.touch_updated_at();

create or replace function public.verification_is_active(v public.verifications) returns boolean
language sql stable as $$
  select v.status = 'verified' and v.revoked_at is null and (v.expires_at is null or v.expires_at > now())
$$;

alter table public.verifications enable row level security;
create policy "verifications: the subject reads all of theirs" on public.verifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "verifications: issuing teams read theirs" on public.verifications for select to authenticated
  using (issuer_org_id is not null and public.is_org_member(issuer_org_id));
create policy "verifications: active records on public profiles are public" on public.verifications for select
  using (
    status = 'verified' and revoked_at is null and (expires_at is null or expires_at > now())
    and public.profile_is_public(user_id)
    and (project_id is null or public.project_is_public(project_id))
    and (user_skill_id is null or public.user_skill_is_public(user_skill_id))
  );

-- Members may request a repository check or a human review; organisations may offer credentials.
create policy "verifications: request a repository check" on public.verifications for insert to authenticated
  with check (method = 'github_repo' and user_id = (select auth.uid()) and status = 'pending' and public.owns_project(project_id));
create policy "verifications: Pro members request human review" on public.verifications for insert to authenticated
  with check (
    method = 'human_review' and user_id = (select auth.uid()) and status = 'pending'
    and public.owns_user_skill(user_skill_id) and public.my_plan() = 'pro'
  );
create policy "verifications: organisations offer credentials" on public.verifications for insert to authenticated
  with check (
    method = 'org_credential' and status = 'pending' and public.is_org_member(issuer_org_id)
    and issuer_user_id = (select auth.uid()) and user_id <> (select auth.uid()) and public.is_onboarded(user_id)
  );
create policy "verifications: the subject answers, the issuer revokes" on public.verifications for update to authenticated
  using (user_id = (select auth.uid()) or (issuer_org_id is not null and public.is_org_member(issuer_org_id)));
create policy "verifications: the subject removes, the issuer withdraws offers" on public.verifications for delete to authenticated
  using (user_id = (select auth.uid()) or (status = 'pending' and issuer_org_id is not null and public.is_org_member(issuer_org_id)));

-- Shapes inserts and limits updates. Decisions on repository checks and human
-- reviews are made by the server (service role) only.
create or replace function public.verifications_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); us public.user_skills; monthly int;
begin
  if public.is_service_role() then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.decided_at := null; new.revoked_at := null; new.revocation_reason := null; new.created_at := now();
    if new.method = 'github_repo' then
      new.challenge := 'proofspace-verify-' || replace(gen_random_uuid()::text, '-', '');
      new.evidence_ref := (select repo_url from public.projects where id = new.project_id);
      if new.evidence_ref is null or new.evidence_ref !~ '^https://github\.com/[A-Za-z0-9-]+/[A-Za-z0-9._-]+/?$' then
        raise exception 'add a GitHub repository link to the project first' using errcode = 'P0001';
      end if;
      new.title := 'Repository control';
      new.issuer_org_id := null; new.issuer_user_id := null; new.issuer_name := 'PROOFSPACE'; new.skill_id := null; new.user_skill_id := null;
      new.expires_at := null; new.summary := null;
    elsif new.method = 'human_review' then
      select * into us from public.user_skills where id = new.user_skill_id;
      select count(*) into monthly from public.verifications
        where user_id = new.user_id and method = 'human_review' and created_at >= date_trunc('month', now());
      if monthly >= 5 then
        raise exception 'you can request 5 human reviews a month' using errcode = 'P0001', hint = 'plan_limit';
      end if;
      new.skill_id := us.skill_id;
      new.title := 'Human review: ' || (select name from public.skills where id = us.skill_id);
      new.issuer_org_id := null; new.issuer_user_id := null; new.issuer_name := null; new.challenge := null;
      new.project_id := null; new.expires_at := null; new.evidence_ref := null;
    else
      new.issuer_name := (select name from public.organizations where id = new.issuer_org_id);
      new.challenge := null; new.project_id := null; new.user_skill_id := null;
      if new.expires_at is not null and new.expires_at <= now() then
        raise exception 'the expiry date must be in the future' using errcode = 'P0001';
      end if;
    end if;
    return new;
  end if;

  -- UPDATE by a member
  if new.user_id <> old.user_id or new.method <> old.method or new.title <> old.title or new.summary is distinct from old.summary
     or new.project_id is distinct from old.project_id or new.user_skill_id is distinct from old.user_skill_id
     or (new.skill_id is distinct from old.skill_id and new.skill_id is not null)
     or (new.issuer_org_id is distinct from old.issuer_org_id and new.issuer_org_id is not null)
     or (new.issuer_user_id is distinct from old.issuer_user_id and new.issuer_user_id is not null)
     or new.issuer_name is distinct from old.issuer_name
     or new.evidence_ref is distinct from old.evidence_ref or new.challenge is distinct from old.challenge
     or new.expires_at is distinct from old.expires_at or new.created_at <> old.created_at then
    raise exception 'verification records can only change status' using errcode = '42501';
  end if;
  if new.status = old.status and new.decided_at is not distinct from old.decided_at and new.revoked_at is not distinct from old.revoked_at
     and new.revocation_reason is not distinct from old.revocation_reason then
    return new;                                                -- only a deleted issuer or skill was cleared
  elsif old.method = 'org_credential' and old.user_id = me and old.status = 'pending' and new.status in ('verified', 'rejected') then
    new.decided_at := now();                                   -- the subject accepts or declines an offered credential
    new.revocation_reason := old.revocation_reason;
  elsif old.method = 'org_credential' and old.issuer_org_id is not null and public.is_org_member(old.issuer_org_id)
        and old.status = 'verified' and new.status = 'revoked' then
    new.revoked_at := now();                                   -- the issuer revokes; revocation_reason may be set
  else
    raise exception 'that change isn''t allowed' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger verifications_guard before insert or update on public.verifications
  for each row execute function public.verifications_guard();

-- Recomputes a skill's evidence level from real records. Never trusted to the client.
create or replace function public.recompute_evidence(us uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.user_skills; lvl public.evidence_level;
begin
  select * into s from public.user_skills where id = us;
  if s.id is null then return; end if;
  if exists (
    select 1 from public.verifications v join public.organizations o on o.id = v.issuer_org_id
    where v.method = 'org_credential' and v.user_id = s.user_id and v.skill_id = s.skill_id
      and v.status = 'verified' and v.revoked_at is null and (v.expires_at is null or v.expires_at > now())
      and o.verified_at is not null
  ) then lvl := 'verified';
  elsif exists (
    select 1 from public.verifications v
    where v.method = 'human_review' and v.user_skill_id = s.id and v.status = 'verified' and v.revoked_at is null
  ) then lvl := 'review';
  elsif exists (select 1 from public.assessments a where a.user_skill_id = s.id and a.promoted) then lvl := 'ai';
  else lvl := 'self';
  end if;
  if lvl is distinct from s.evidence_level then
    perform set_config('app.evidence_recompute', 'on', true);
    update public.user_skills set evidence_level = lvl where id = s.id;
    perform set_config('app.evidence_recompute', 'off', true);
  end if;
end $$;
revoke execute on function public.recompute_evidence(uuid) from public, anon, authenticated;

-- Let recompute_evidence through the user_skills guard.
create or replace function public.user_skills_guard() returns trigger
language plpgsql as $$
begin
  if not public.is_service_role() and coalesce(current_setting('app.evidence_recompute', true), 'off') <> 'on' then
    if tg_op = 'INSERT' then
      new.evidence_level := 'self';
    elsif new.evidence_level is distinct from old.evidence_level then
      raise exception 'evidence level is set by assessments and verifications only' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create or replace function public.verifications_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v public.verifications := coalesce(new, old); r record; actor uuid := (select auth.uid());
begin
  if v.method = 'human_review' then
    perform public.recompute_evidence(v.user_skill_id);
  elsif v.method = 'org_credential' and v.skill_id is not null then
    for r in select id from public.user_skills where user_id = v.user_id and skill_id = v.skill_id loop
      perform public.recompute_evidence(r.id);
    end loop;
  end if;
  if tg_op = 'INSERT' and new.method = 'org_credential' then
    perform public.notify(new.user_id, 'credential_offer', coalesce(new.issuer_name, 'An organisation') || ' offered you a credential',
      new.title, '/dashboard/credentials', actor);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status and new.user_id is distinct from actor then
    perform public.notify(new.user_id, 'verification',
      case new.status when 'verified' then 'Verified: ' when 'rejected' then 'Not verified: ' when 'revoked' then 'Revoked: ' else 'Updated: ' end || new.title,
      coalesce(new.revocation_reason, left(new.summary, 200)), '/dashboard/credentials', actor);
  end if;
  return null;
end $$;
create trigger verifications_after after insert or update or delete on public.verifications
  for each row execute function public.verifications_after();

-- Skills added after a credential was accepted pick it up too.
create or replace function public.user_skills_recompute_on_add() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.verifications where user_id = new.user_id and skill_id = new.skill_id and status = 'verified') then
    perform public.recompute_evidence(new.id);
  end if;
  return null;
end $$;
create trigger user_skills_recompute_on_add after insert on public.user_skills
  for each row execute function public.user_skills_recompute_on_add();

-- When PROOFSPACE verifies (or un-verifies) an organisation, its credentials gain (or lose) weight.
create or replace function public.organizations_recompute() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if new.verified_at is distinct from old.verified_at then
    for r in select us.id from public.verifications v join public.user_skills us on us.user_id = v.user_id and us.skill_id = v.skill_id
             where v.issuer_org_id = new.id and v.method = 'org_credential' loop
      perform public.recompute_evidence(r.id);
    end loop;
  end if;
  return null;
end $$;
create trigger organizations_recompute after update of verified_at on public.organizations
  for each row execute function public.organizations_recompute();

-- Daily: lower levels whose credentials have expired. Server only.
create or replace function public.recompute_expired() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select distinct us.id from public.verifications v join public.user_skills us on us.user_id = v.user_id and us.skill_id = v.skill_id
           where v.status = 'verified' and v.expires_at is not null and v.expires_at <= now() and us.evidence_level = 'verified' loop
    perform public.recompute_evidence(r.id);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.recompute_expired() from public, anon, authenticated;

-- Credentials an organisation has offered or issued, with the subject's name, for that organisation's team only.
create or replace function public.issued_credentials(o uuid)
returns table (
  id uuid, user_id uuid, username text, display_name text, title text, summary text, skill_name text,
  status public.verification_status, evidence_ref text, created_at timestamptz, decided_at timestamptz,
  expires_at timestamptz, revoked_at timestamptz, revocation_reason text, issued_by text
)
language sql stable security definer set search_path = '' as $$
  select v.id, v.user_id, p.username::text, p.display_name, v.title, v.summary, s.name, v.status, v.evidence_ref,
         v.created_at, v.decided_at, v.expires_at, v.revoked_at, v.revocation_reason, ip.display_name
  from public.verifications v
  join public.profiles p on p.id = v.user_id
  left join public.skills s on s.id = v.skill_id
  left join public.profiles ip on ip.id = v.issuer_user_id
  where v.method = 'org_credential' and v.issuer_org_id = o and public.is_org_member(o)
  order by v.created_at desc
  limit 500
$$;
revoke execute on function public.issued_credentials(uuid) from public, anon;
grant execute on function public.issued_credentials(uuid) to authenticated;

-- How PROOFSPACE verified an organisation, recorded next to verified_at. Platform only.
alter table public.organizations
  add column verification_method text check (verification_method in ('domain', 'registry', 'documents')),
  add column verification_note text check (char_length(verification_note) <= 500);
create or replace function public.organizations_verification_guard() returns trigger
language plpgsql as $$
begin
  if public.is_service_role() then return new; end if;
  if tg_op = 'INSERT' then
    new.verification_method := null; new.verification_note := null;
  elsif new.verification_method is distinct from old.verification_method or new.verification_note is distinct from old.verification_note then
    raise exception 'organisation verification is set by the platform' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger organizations_verification_guard before insert or update on public.organizations
  for each row execute function public.organizations_verification_guard();

-- Organisations ask for verification through the contact form.
alter table public.inbound_messages drop constraint if exists inbound_messages_topic_check;
alter table public.inbound_messages add constraint inbound_messages_topic_check
  check (topic in ('general', 'employer', 'enterprise', 'partnership', 'press', 'feedback', 'verification'));

-- ── Grants ───────────────────────────────────────────────────────────
revoke execute on function public.org_seat_limit(uuid) from public, anon, authenticated;
revoke execute on function public.display_name_of(uuid) from public, anon, authenticated;
revoke execute on function public.status_label(public.application_status) from public, anon;
