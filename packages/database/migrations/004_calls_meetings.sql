-- ============================================================================
-- 004_calls_meetings.sql
-- Calls and the independent meeting system.
-- ============================================================================
create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations(id) on delete set null,
  initiator_id uuid not null references public.users(id),
  type text not null check (type in ('voice','video')),
  status text not null default 'ringing' check (status in ('ringing','ongoing','ended','missed','declined')),
  room_token text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_calls_conversation on public.calls (conversation_id);

create table if not exists public.call_participants (
  call_id uuid not null references public.calls(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  joined_at timestamptz,
  left_at timestamptz,
  muted boolean not null default false,
  primary key (call_id, user_id)
);

create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.users(id),
  title text not null,
  meeting_code text not null unique,
  password_hash text,
  status text not null default 'scheduled' check (status in ('scheduled','ongoing','ended','cancelled')),
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  actual_start timestamptz,
  actual_end timestamptz,
  waiting_room_enabled boolean not null default true,
  recurrence_rule text,
  google_event_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_meetings_host on public.meetings (host_id);
create index if not exists idx_meetings_code on public.meetings (meeting_code);

create table if not exists public.meeting_participants (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  user_id uuid references public.users(id) on delete cascade,
  guest_name text,
  role text not null default 'participant' check (role in ('host','co_host','participant')),
  joined_at timestamptz,
  left_at timestamptz,
  attendance_seconds integer not null default 0
);
-- A registered user may only appear once per meeting; guests are
-- de-duplicated by name since they have no stable identity.
create unique index if not exists uq_meeting_participants_user
  on public.meeting_participants (meeting_id, user_id) where user_id is not null;
create unique index if not exists uq_meeting_participants_guest
  on public.meeting_participants (meeting_id, guest_name) where user_id is null;

create table if not exists public.meeting_invitations (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  invited_user_id uuid references public.users(id) on delete cascade,
  invited_email text,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now()
);
create index if not exists idx_meeting_invitations_meeting on public.meeting_invitations (meeting_id);

drop trigger if exists trg_meetings_updated_at on public.meetings;
create trigger trg_meetings_updated_at before update on public.meetings
  for each row execute function public.set_updated_at();

alter table public.calls enable row level security;
alter table public.call_participants enable row level security;
alter table public.meetings enable row level security;
alter table public.meeting_participants enable row level security;
alter table public.meeting_invitations enable row level security;

create policy calls_participant_select on public.calls for select
  using (exists (select 1 from public.call_participants cp where cp.call_id = id and cp.user_id = auth.uid()) or initiator_id = auth.uid());
create policy calls_initiator_insert on public.calls for insert with check (auth.uid() = initiator_id);

create policy call_participants_self_select on public.call_participants for select using (auth.uid() = user_id);
create policy call_participants_self_update on public.call_participants for update using (auth.uid() = user_id);

create policy meetings_host_all on public.meetings for all
  using (auth.uid() = host_id) with check (auth.uid() = host_id);
create policy meetings_participant_select on public.meetings for select
  using (exists (select 1 from public.meeting_participants mp where mp.meeting_id = id and mp.user_id = auth.uid()));

create policy meeting_participants_self_select on public.meeting_participants for select
  using (auth.uid() = user_id or exists (select 1 from public.meetings m where m.id = meeting_id and m.host_id = auth.uid()));
create policy meeting_participants_self_insert on public.meeting_participants for insert
  with check (auth.uid() = user_id or user_id is null);

create policy meeting_invitations_relevant_select on public.meeting_invitations for select
  using (auth.uid() = invited_user_id or exists (select 1 from public.meetings m where m.id = meeting_id and m.host_id = auth.uid()));
create policy meeting_invitations_host_insert on public.meeting_invitations for insert
  with check (exists (select 1 from public.meetings m where m.id = meeting_id and m.host_id = auth.uid()));
