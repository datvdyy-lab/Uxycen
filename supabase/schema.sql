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
