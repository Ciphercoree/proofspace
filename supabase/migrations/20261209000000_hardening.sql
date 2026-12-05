-- Phase 6 hardening. Found in the security review:
--  1. verifications.evidence_ref had no scheme check, so a direct API insert could
--     store a javascript: link that renders as a clickable link on a public profile.
--  2. Rate limits for comments, reports, follows and verification requests lived
--     only in server actions; the database API could be called directly to flood them.
--  3. Follow/unfollow cycles could repeat "followed you" notifications.

-- 1. Evidence links are https only, like every other link column.
alter table public.verifications
  add constraint verifications_evidence_ref_https check (evidence_ref is null or evidence_ref ~ '^https://');

-- 2. Rate limits enforced by the database. The server role (webhooks, moderation) is exempt.
create or replace function public.rate_limit_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  n int;
  cap int;
  win interval;
begin
  if public.is_service_role() then return new; end if;
  if tg_table_name = 'project_comments' then
    cap := 20; win := interval '10 minutes';
    select count(*) into n from public.project_comments where author_id = new.author_id and created_at > now() - win;
  elsif tg_table_name = 'reports' then
    cap := 20; win := interval '1 hour';
    select count(*) into n from public.reports where reporter_id = new.reporter_id and created_at > now() - win;
  elsif tg_table_name = 'follows' then
    cap := 100; win := interval '1 hour';
    select count(*) into n from public.follows where follower_id = new.follower_id and created_at > now() - win;
  elsif tg_table_name = 'verifications' then
    win := interval '1 hour';
    if new.method = 'org_credential' then
      cap := 50;
      select count(*) into n from public.verifications where issuer_org_id = new.issuer_org_id and created_at > now() - win;
    else
      cap := 20;
      select count(*) into n from public.verifications where user_id = new.user_id and method = new.method and created_at > now() - win;
    end if;
  else
    return new;
  end if;
  if n >= cap then
    raise exception 'too many in a short time, please try again later' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  return new;
end $$;
revoke execute on function public.rate_limit_guard() from public, anon, authenticated;

create trigger project_comments_rate before insert on public.project_comments for each row execute function public.rate_limit_guard();
create trigger reports_rate before insert on public.reports for each row execute function public.rate_limit_guard();
create trigger follows_rate before insert on public.follows for each row execute function public.rate_limit_guard();
create trigger verifications_rate before insert on public.verifications for each row execute function public.rate_limit_guard();

-- 3. One "followed you" notification per person per day, and only a link if their profile is public.
create or replace function public.notify_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.notifications
    where user_id = new.followee_id and actor_id = new.follower_id and kind = 'follow' and created_at > now() - interval '1 day'
  ) then
    return new;
  end if;
  perform public.notify(new.followee_id, 'follow', public.display_name_of(new.follower_id) || ' followed you', null,
    case when public.profile_is_public(new.follower_id)
      then '/u/' || (select username::text from public.profiles where id = new.follower_id)
      else '/dashboard/following' end,
    new.follower_id);
  return new;
end $$;
