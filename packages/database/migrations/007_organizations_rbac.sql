-- ============================================================================
-- 007_organizations_rbac.sql
-- Organizations and role-based access control for the admin dashboard.
-- ============================================================================
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references public.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text
);

create table if not exists public.permissions (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.roles(id) on delete cascade,
  resource text not null,
  action text not null check (action in ('create','read','update','delete','manage')),
  unique (role_id, resource, action)
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role_id uuid not null references public.roles(id),
  joined_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

insert into public.roles (name, description) values
  ('super_admin', 'Full platform administration, excluding private/encrypted content'),
  ('support_agent', 'Read-only access to abuse reports and account status'),
  ('org_owner', 'Full control over their own organization'),
  ('org_member', 'Standard organization member')
on conflict (name) do nothing;

alter table public.organizations enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.organization_members enable row level security;

create policy organizations_member_select on public.organizations for select
  using (exists (select 1 from public.organization_members om where om.organization_id = id and om.user_id = auth.uid()));
create policy organizations_owner_all on public.organizations for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy roles_select_all on public.roles for select using (true);
create policy permissions_select_all on public.permissions for select using (true);

create policy org_members_self_select on public.organization_members for select
  using (auth.uid() = user_id or exists (
    select 1 from public.organizations o where o.id = organization_id and o.owner_id = auth.uid()
  ));
