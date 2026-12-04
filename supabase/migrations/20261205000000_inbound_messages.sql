-- Contact messages and early-access sign-ups from the public website.
create table if not exists public.inbound_messages (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('contact', 'early_access')),
  name          text not null check (char_length(name) between 1 and 80),
  email         text not null check (char_length(email) <= 254),
  topic         text check (topic in ('general', 'employer', 'enterprise', 'partnership', 'press', 'feedback')),
  organization  text check (char_length(organization) <= 120),
  message       text check (char_length(message) <= 4000),
  role          text check (role in ('student','beginner','professional','freelancer','developer','designer','recruiter','employer','organization')),
  plan_interest text check (plan_interest in ('free', 'pro')),
  status        text not null default 'new' check (status in ('new', 'read', 'replied', 'archived')),
  created_at    timestamptz not null default now(),
  constraint contact_has_message check (kind <> 'contact' or (topic is not null and message is not null)),
  constraint early_access_has_role check (kind <> 'early_access' or role is not null)
);

-- One early-access row per email address
create unique index if not exists inbound_early_access_email_key
  on public.inbound_messages (lower(email)) where kind = 'early_access';

create index if not exists inbound_messages_created_idx on public.inbound_messages (created_at desc);

-- Row Level Security on, with no policies: the public (anon) key can neither read
-- nor write. Only the server, using the service-role key, can insert rows.
alter table public.inbound_messages enable row level security;
