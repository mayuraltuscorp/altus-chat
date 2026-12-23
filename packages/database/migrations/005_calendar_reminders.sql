-- ============================================================================
-- 005_calendar_reminders.sql
-- Calendar events, external calendar connections, reminders.
-- ============================================================================
create table if not exists public.calendar_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  provider text not null check (provider in ('google','outlook','apple')),
  access_token_encrypted text not null,
  refresh_token_encrypted text not null,
  token_expires_at timestamptz,
  scope text,
  sync_enabled boolean not null default true,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, provider)
);

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text,
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null default 'UTC',
  all_day boolean not null default false,
  recurrence_rule text,
  color text not null default '#4F46E5',
  related_meeting_id uuid references public.meetings(id) on delete set null,
  related_call_id uuid references public.calls(id) on delete set null,
  external_provider text check (external_provider in ('google','outlook','apple')),
  external_event_id text,
  sync_version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_calendar_events_owner_range on public.calendar_events (owner_id, starts_at, ends_at);
create index if not exists idx_calendar_events_external on public.calendar_events (external_provider, external_event_id);

create table if not exists public.event_attendees (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.calendar_events(id) on delete cascade,
  user_id uuid references public.users(id) on delete cascade,
  email text,
  rsvp_status text not null default 'pending' check (rsvp_status in ('pending','accepted','declined','tentative'))
);
create unique index if not exists uq_event_attendees_user
  on public.event_attendees (event_id, user_id) where user_id is not null;
create unique index if not exists uq_event_attendees_email
  on public.event_attendees (event_id, email) where user_id is null;

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  assigned_by uuid references public.users(id) on delete set null,
  title text not null,
  notes text,
  related_message_id uuid references public.messages(id) on delete set null,
  related_meeting_id uuid references public.meetings(id) on delete set null,
  related_call_id uuid references public.calls(id) on delete set null,
  related_event_id uuid references public.calendar_events(id) on delete set null,
  due_at timestamptz not null,
  timezone text not null default 'UTC',
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  status text not null default 'pending' check (status in ('pending','completed','snoozed')),
  snoozed_until timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_reminders_owner_due on public.reminders (owner_id, due_at);

create table if not exists public.reminder_recurrences (
  reminder_id uuid primary key references public.reminders(id) on delete cascade,
  recurrence_rule text not null,
  next_trigger_at timestamptz not null
);

drop trigger if exists trg_calendar_events_updated_at on public.calendar_events;
create trigger trg_calendar_events_updated_at before update on public.calendar_events
  for each row execute function public.set_updated_at();

alter table public.calendar_connections enable row level security;
alter table public.calendar_events enable row level security;
alter table public.event_attendees enable row level security;
alter table public.reminders enable row level security;
alter table public.reminder_recurrences enable row level security;

create policy calendar_connections_owner_all on public.calendar_connections for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy calendar_events_owner_all on public.calendar_events for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy calendar_events_attendee_select on public.calendar_events for select
  using (exists (select 1 from public.event_attendees ea where ea.event_id = id and ea.user_id = auth.uid()));

create policy event_attendees_relevant_select on public.event_attendees for select
  using (auth.uid() = user_id or exists (select 1 from public.calendar_events ce where ce.id = event_id and ce.owner_id = auth.uid()));

create policy reminders_owner_all on public.reminders for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy reminder_recurrences_owner_select on public.reminder_recurrences for select
  using (exists (select 1 from public.reminders r where r.id = reminder_id and r.owner_id = auth.uid()));
