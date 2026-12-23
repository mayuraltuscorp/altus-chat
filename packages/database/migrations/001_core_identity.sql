-- ============================================================================
-- 001_core_identity.sql
-- Users, profiles, devices, sessions, settings.
-- auth.users is managed by Supabase Auth; public.users mirrors/extends it.
-- ============================================================================
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  phone text unique,
  username text unique not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists idx_users_username on public.users (username);
create index if not exists idx_users_deleted_at on public.users (deleted_at) where deleted_at is null;

create table if not exists public.profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  bio text,
  status_message text,
  presence text not null default 'offline' check (presence in ('online','offline','busy','away')),
  last_seen_at timestamptz,
  last_seen_visibility text not null default 'contacts' check (last_seen_visibility in ('everyone','contacts','nobody')),
  updated_at timestamptz not null default now()
);

create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  platform text not null check (platform in ('web','android','ios')),
  push_token text,
  label text,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists idx_devices_user_id on public.devices (user_id);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index if not exists idx_sessions_user_id on public.sessions (user_id);
create index if not exists idx_sessions_device_id on public.sessions (device_id);

create table if not exists public.user_settings (
  user_id uuid primary key references public.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('light','dark','system')),
  notifications_enabled boolean not null default true,
  read_receipts_enabled boolean not null default true,
  typing_indicators_enabled boolean not null default true,
  two_factor_enabled boolean not null default false,
  timezone text not null default 'UTC',
  updated_at timestamptz not null default now()
);

-- Keep updated_at fresh.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at before update on public.users
  for each row execute function public.set_updated_at();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_settings_updated_at on public.user_settings;
create trigger trg_settings_updated_at before update on public.user_settings
  for each row execute function public.set_updated_at();

-- Auto-provision public.users/profiles/user_settings on signup.
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  generated_username text;
begin
  generated_username := coalesce(
    new.raw_user_meta_data ->> 'username',
    'user_' || substr(new.id::text, 1, 8)
  );

  insert into public.users (id, email, phone, username)
  values (new.id, new.email, new.phone, generated_username)
  on conflict (id) do nothing;

  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', generated_username))
  on conflict (user_id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.profiles enable row level security;
alter table public.devices enable row level security;
alter table public.sessions enable row level security;
alter table public.user_settings enable row level security;

create policy users_select_all on public.users for select using (deleted_at is null);
create policy users_update_self on public.users for update using (auth.uid() = id);

create policy profiles_select_all on public.profiles for select using (true);
create policy profiles_update_self on public.profiles for update using (auth.uid() = user_id);
create policy profiles_insert_self on public.profiles for insert with check (auth.uid() = user_id);

create policy devices_owner_all on public.devices for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy sessions_owner_select on public.sessions for select using (auth.uid() = user_id);
create policy sessions_owner_update on public.sessions for update using (auth.uid() = user_id);

create policy settings_owner_all on public.user_settings for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
