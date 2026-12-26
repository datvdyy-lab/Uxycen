-- Uxycen persistence. Run in the Supabase SQL editor.
-- Anonymous visitors may join the waitlist. Signed-in users can only touch their own rows.

create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  stage text not null,
  goal text,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  email text,
  stage text,
  city text default 'HK',
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.career_items (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  company text not null,
  role text not null,
  stage text not null,
  location text,
  deadline text,
  notes text,
  tasks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  amount numeric not null,
  category text not null,
  nutrition text,
  day_key date not null,
  in_pool boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.memory_cards (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null,
  rule text not null,
  source text not null,
  active boolean not null default true,
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.planner_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  monthly_income numeric not null default 14500,
  fixed_costs numeric not null default 6800,
  savings_floor numeric not null default 3000,
  cycle_days_remaining integer not null default 18,
  tomorrow_cap_delta numeric not null default 0,
  vibes jsonb not null default '{}'::jsonb,
  timeline jsonb not null default '[]'::jsonb,
  day_meta jsonb not null default '{}'::jsonb,
  negotiated_today boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists career_items_user_idx on public.career_items (user_id);
create index if not exists transactions_user_idx on public.transactions (user_id, day_key);
create index if not exists memory_cards_user_idx on public.memory_cards (user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.waitlist enable row level security;
alter table public.profiles enable row level security;
alter table public.career_items enable row level security;
alter table public.transactions enable row level security;
alter table public.memory_cards enable row level security;
alter table public.planner_state enable row level security;

drop policy if exists "waitlist anonymous insert" on public.waitlist;
create policy "waitlist anonymous insert"
  on public.waitlist
  for insert
  to anon, authenticated
  with check (true);

-- Waitlist stays insert-only for anon and authenticated visitors.
-- There is no public select policy. Developer-mode reads go through the
-- server with SUPABASE_SERVICE_ROLE_KEY, not through a public GET.

drop policy if exists "profiles select own" on public.profiles;
create policy "profiles select own" on public.profiles
  for select to authenticated using (auth.uid() = id);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "career select own" on public.career_items;
create policy "career select own" on public.career_items
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "career insert own" on public.career_items;
create policy "career insert own" on public.career_items
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "career update own" on public.career_items;
create policy "career update own" on public.career_items
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "career delete own" on public.career_items;
create policy "career delete own" on public.career_items
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "transactions select own" on public.transactions;
create policy "transactions select own" on public.transactions
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "transactions insert own" on public.transactions;
create policy "transactions insert own" on public.transactions
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "transactions update own" on public.transactions;
create policy "transactions update own" on public.transactions
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "transactions delete own" on public.transactions;
create policy "transactions delete own" on public.transactions
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "memory select own" on public.memory_cards;
create policy "memory select own" on public.memory_cards
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "memory insert own" on public.memory_cards;
create policy "memory insert own" on public.memory_cards
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "memory update own" on public.memory_cards;
create policy "memory update own" on public.memory_cards
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "memory delete own" on public.memory_cards;
create policy "memory delete own" on public.memory_cards
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "planner select own" on public.planner_state;
create policy "planner select own" on public.planner_state
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "planner insert own" on public.planner_state;
create policy "planner insert own" on public.planner_state
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "planner update own" on public.planner_state;
create policy "planner update own" on public.planner_state
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "planner delete own" on public.planner_state;
create policy "planner delete own" on public.planner_state
  for delete to authenticated using (auth.uid() = user_id);

alter table public.profiles add column if not exists birth_date date;
alter table public.profiles add column if not exists career text;
alter table public.profiles add column if not exists job_status text;
alter table public.profiles add column if not exists company text;
alter table public.profiles add column if not exists job_title text;
alter table public.profiles add column if not exists education text;
alter table public.profiles add column if not exists nationality text;
alter table public.profiles add column if not exists location text;
alter table public.profiles add column if not exists survey jsonb;
alter table public.profiles add column if not exists survey_skipped boolean not null default false;

-- Neptune upgrade. Safe to paste into the Supabase SQL editor on its own.

create table if not exists public.ai_usage_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  usage_date date not null,
  count integer not null default 0 check (count >= 0),
  primary key (user_id, usage_date)
);

create table if not exists public.user_memory_profile (
  user_id uuid primary key references auth.users (id) on delete cascade,
  narrative_summary text not null default '',
  calibration_score integer not null default 15 check (calibration_score between 0 and 100),
  signals_count integer not null default 0 check (signals_count >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.neptune_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('job_match', 'question', 'reminder')),
  title text not null,
  body text not null,
  action_payload jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists employment_status text;
alter table public.profiles add column if not exists current_job_title text;
alter table public.profiles add column if not exists current_salary numeric;
alter table public.profiles add column if not exists current_salary_period text;
alter table public.profiles add column if not exists target_salary numeric;
alter table public.profiles add column if not exists target_salary_period text;
alter table public.profiles add column if not exists role_keywords text;
alter table public.profiles add column if not exists work_mode text;

create index if not exists ai_usage_daily_user_idx on public.ai_usage_daily (user_id, usage_date);
create index if not exists neptune_notifications_user_idx on public.neptune_notifications (user_id, created_at);

alter table public.ai_usage_daily enable row level security;
alter table public.user_memory_profile enable row level security;
alter table public.neptune_notifications enable row level security;

drop policy if exists "ai usage select own" on public.ai_usage_daily;
create policy "ai usage select own" on public.ai_usage_daily
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "ai usage insert own" on public.ai_usage_daily;
create policy "ai usage insert own" on public.ai_usage_daily
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "ai usage update own" on public.ai_usage_daily;
create policy "ai usage update own" on public.ai_usage_daily
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "memory profile select own" on public.user_memory_profile;
create policy "memory profile select own" on public.user_memory_profile
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "memory profile insert own" on public.user_memory_profile;
create policy "memory profile insert own" on public.user_memory_profile
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "memory profile update own" on public.user_memory_profile;
create policy "memory profile update own" on public.user_memory_profile
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "notifications select own" on public.neptune_notifications;
create policy "notifications select own" on public.neptune_notifications
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "notifications insert own" on public.neptune_notifications;
create policy "notifications insert own" on public.neptune_notifications
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "notifications update own" on public.neptune_notifications;
create policy "notifications update own" on public.neptune_notifications
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  insert into public.user_memory_profile (user_id, narrative_summary, calibration_score, signals_count)
  values (new.id, '', 15, 0)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

-- Feedback and site lockdown. Safe to paste into the Supabase SQL editor on its own.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  message text not null check (char_length(message) > 0 and char_length(message) <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists feedback_created_idx on public.feedback (created_at desc);

alter table public.feedback enable row level security;

drop policy if exists "feedback anonymous insert" on public.feedback;
create policy "feedback anonymous insert"
  on public.feedback
  for insert
  to anon, authenticated
  with check (char_length(message) > 0 and char_length(message) <= 2000);

drop policy if exists "feedback public read" on public.feedback;
create policy "feedback public read"
  on public.feedback
  for select
  to anon, authenticated
  using (true);

create table if not exists public.site_lockdown (
  id text primary key,
  ends_at timestamptz,
  updated_at timestamptz not null default now()
);

insert into public.site_lockdown (id, ends_at)
values ('site', null)
on conflict (id) do nothing;

alter table public.site_lockdown enable row level security;

drop policy if exists "lockdown public read" on public.site_lockdown;
create policy "lockdown public read"
  on public.site_lockdown
  for select
  to anon, authenticated
  using (true);

drop policy if exists "lockdown public insert" on public.site_lockdown;
create policy "lockdown public insert"
  on public.site_lockdown
  for insert
  to anon, authenticated
  with check (id = 'site');

drop policy if exists "lockdown public update" on public.site_lockdown;
create policy "lockdown public update"
  on public.site_lockdown
  for update
  to anon, authenticated
  using (id = 'site')
  with check (id = 'site');
