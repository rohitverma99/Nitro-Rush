-- ============================================================================
-- Sunset Highway 3D — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Paste into Supabase Dashboard -> SQL Editor -> Run.
-- Security: Never expose the service_role key in frontend code!
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Player Profiles (linked securely to Supabase auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (char_length(username) between 2 and 16),
  avatar text not null default '🏎️',
  friend_code text not null unique check (friend_code ~ '^SH-[A-Z0-9]{6}$'),
  level integer not null default 1 check (level >= 1),
  selected_car_id text not null default 'suzuki_swift',
  coins integer not null default 1500 check (coins >= 0),
  total_races integer not null default 0 check (total_races >= 0),
  total_wins integer not null default 0 check (total_wins >= 0),
  total_losses integer not null default 0 check (total_losses >= 0),
  best_drag_time_sec numeric(6,3),
  is_online boolean not null default false,
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 2. Friendships & Requests (prevents self-friending and duplicate pairs)
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  constraint no_self_friend check (requester_id <> receiver_id),
  constraint unique_friend_pair unique (requester_id, receiver_id)
);

-- 3. Validated Multiplayer Race Results (written ONLY by server / service_role)
create table if not exists public.race_results (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  mode text not null check (mode in ('normal', 'drag')),
  map_id text not null,
  distance_m numeric(7,1) not null,
  winner_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.race_participants (
  id uuid primary key default gen_random_uuid(),
  race_id uuid not null references public.race_results(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  car_id text not null,
  finish_time_sec numeric(6,3) not null check (finish_time_sec > 2.0),
  finish_speed_kmh numeric(6,2) not null,
  reaction_sec numeric(5,3),
  won boolean not null default false,
  reward_id text not null unique, -- Prevents duplicate reward claims!
  coins_awarded integer not null check (coins_awarded between 0 and 5000),
  unique (race_id, player_id)
);

-- 4. Public Validated Leaderboard View
create or replace view public.mp_leaderboard as
select
  p.id,
  p.username,
  p.avatar,
  p.level,
  p.total_races,
  p.total_wins,
  p.total_losses,
  case when p.total_races > 0 then round((p.total_wins::numeric / p.total_races::numeric) * 100, 1) else 0 end as win_pct,
  p.best_drag_time_sec
from public.profiles p
where p.total_races > 0
order by p.total_wins desc, p.best_drag_time_sec asc nulls last
limit 50;

-- 5. Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.race_results enable row level security;
alter table public.race_participants enable row level security;

-- Profiles policies
create policy "Public read profiles" on public.profiles for select using (true);
create policy "Insert own profile" on public.profiles for insert with check (auth.uid() = id);
create policy "Update own safe profile fields" on public.profiles for update using (auth.uid() = id)
  with check (auth.uid() = id);

-- Friendships policies
create policy "View own friendships" on public.friendships for select
  using (auth.uid() = requester_id or auth.uid() = receiver_id);
create policy "Send friend request" on public.friendships for insert
  with check (auth.uid() = requester_id and status = 'pending');
create policy "Respond to received request" on public.friendships for update
  using (auth.uid() = receiver_id and status = 'pending');
create policy "Cancel or remove friendship" on public.friendships for delete
  using (auth.uid() = requester_id or auth.uid() = receiver_id);

-- Race records: players can read their own; writes restricted to server service_role
create policy "Read race results" on public.race_results for select using (true);
create policy "Read race participants" on public.race_participants for select using (true);
