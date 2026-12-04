-- CaloriePulse Supabase Schema & Row-Level Security (RLS)
-- Paste this entire script into the Supabase SQL Editor and click "Run".

-- ============================================================================
-- 1. PROFILES TABLE (1 row per authenticated user)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  gender text check (gender in ('male', 'female')),
  age integer not null default 28,
  height_cm integer not null default 178,
  current_weight_kg numeric(5, 1) not null default 79.2,
  target_weight_kg numeric(5, 1) not null default 77.5,
  activity_level text not null default 'Active Athlete / Gym (3–4x/wk)',
  primary_goal text not null default 'cut' check (primary_goal in ('cut', 'maintain', 'bulk')),
  meal_frequency text not null default '3 Classic Meals',
  sleep_hours text not null default '7–8 hrs (Optimal)',
  dietary_notes text not null default '',
  daily_calories integer not null default 2150,
  protein_g integer not null default 165,
  carbs_g integer not null default 215,
  fat_g integer not null default 70,
  estimated_weekly_change_kg numeric(4, 2) not null default -0.40,
  meal_split_advice text not null default '',
  ai_rationale text not null default '',
  onboarding_completed boolean not null default false,
  app_theme text,
  custom_avatar_url text,
  weight_unit text,
  hydration_goal_ml integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe idempotent column additions if upgrading an existing profiles table
alter table public.profiles add column if not exists meal_frequency text not null default '3 Classic Meals';
alter table public.profiles add column if not exists sleep_hours text not null default '7–8 hrs (Optimal)';
alter table public.profiles add column if not exists meal_split_advice text not null default '';
alter table public.profiles add column if not exists gender text;
alter table public.profiles add column if not exists app_theme text;
alter table public.profiles add column if not exists custom_avatar_url text;
alter table public.profiles add column if not exists weight_unit text;
alter table public.profiles add column if not exists hydration_goal_ml integer;

-- ============================================================================
-- 2. MEAL LOGS TABLE
-- ============================================================================
create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null default current_date,
  meal_type text not null check (meal_type in ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
  name text not null,
  calories integer not null default 0 check (calories >= 0),
  protein integer not null default 0 check (protein >= 0),
  carbs integer not null default 0 check (carbs >= 0),
  fat integer not null default 0 check (fat >= 0),
  ingredients_json jsonb,
  created_at timestamptz not null default now()
);

create index if not exists meal_logs_user_date_idx
  on public.meal_logs (user_id, date desc, created_at desc);

-- ============================================================================
-- 3. WEIGHT LOGS TABLE (1 weigh-in per user per date, upsertable)
-- ============================================================================
create table if not exists public.weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null default current_date,
  weight_kg numeric(5, 1) not null check (weight_kg > 0),
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

create index if not exists weight_logs_user_date_idx
  on public.weight_logs (user_id, date asc);

-- ============================================================================
-- 4. ROLE GRANTS & ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.meal_logs to authenticated;
grant select, insert, update, delete on public.weight_logs to authenticated;

alter table public.profiles enable row level security;
alter table public.meal_logs enable row level security;
alter table public.weight_logs enable row level security;

-- Profiles policies
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Meal logs policies
drop policy if exists "Users can view own meal logs" on public.meal_logs;
create policy "Users can view own meal logs"
  on public.meal_logs for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own meal logs" on public.meal_logs;
create policy "Users can insert own meal logs"
  on public.meal_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own meal logs" on public.meal_logs;
create policy "Users can update own meal logs"
  on public.meal_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own meal logs" on public.meal_logs;
create policy "Users can delete own meal logs"
  on public.meal_logs for delete
  using (auth.uid() = user_id);

-- Weight logs policies
drop policy if exists "Users can view own weight logs" on public.weight_logs;
create policy "Users can view own weight logs"
  on public.weight_logs for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own weight logs" on public.weight_logs;
create policy "Users can insert own weight logs"
  on public.weight_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own weight logs" on public.weight_logs;
create policy "Users can update own weight logs"
  on public.weight_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own weight logs" on public.weight_logs;
create policy "Users can delete own weight logs"
  on public.weight_logs for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 5. AUTO-UPDATE updated_at ON PROFILES
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 6. MEAL REMINDERS & WEB PUSH SUBSCRIPTIONS (OPTIONAL BACKGROUND PUSH)
-- ============================================================================
create table if not exists public.meal_reminders (
  user_id uuid primary key references auth.users (id) on delete cascade,
  enabled boolean not null default false,
  timezone text not null default 'UTC',
  slots_json jsonb not null default '[]'::jsonb,
  push_subscription jsonb,
  updated_at timestamptz not null default now()
);

grant select, insert, update, delete on public.meal_reminders to authenticated;
alter table public.meal_reminders enable row level security;

drop policy if exists "Users can manage own meal reminders" on public.meal_reminders;
create policy "Users can manage own meal reminders"
  on public.meal_reminders for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
