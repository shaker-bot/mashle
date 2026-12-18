-- Mashle schema. Safe to run more than once.
create table if not exists rooms (
  code            text primary key,
  password_hash   text not null,
  mode            text not null check (mode in ('krillion', 'chainle')),
  total_rounds    int  not null check (total_rounds between 6 and 10),
  phase           text not null default 'lobby'
                  check (phase in ('lobby', 'playing', 'reveal', 'finished')),
  current_round   int  not null default 0,
  phase_ends_at   timestamptz,
  host_id         uuid,
  version         int  not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists players (
  id          uuid primary key,
  room_code   text not null references rooms(code) on delete cascade,
  name        text not null,
  score       int  not null default 0,
  joined_at   timestamptz not null default now(),
  last_seen   timestamptz not null default now()
);
create unique index if not exists players_room_name on players (room_code, lower(name));

create table if not exists join_attempts (
  id          bigserial primary key,
  room_code   text not null,
  ok          boolean not null,
  at          timestamptz not null default now()
);
create index if not exists join_attempts_room_at on join_attempts (room_code, at);

-- Step 2: rounds and answers.
alter table rooms add column if not exists plan jsonb;

create table if not exists answers (
  room_code     text not null references rooms(code) on delete cascade,
  round         int  not null,
  player_id     uuid not null references players(id) on delete cascade,
  raw           text,
  points        int,
  detail        jsonb,
  submitted_at  timestamptz not null default now(),
  primary key (room_code, round, player_id)
);

-- Step 4: clue banks. The files in data/ are the master copy; `npm run db:seed` (run by `npm run build`)
-- copies them in. Rows removed from the files are kept but marked inactive, so games in progress still work.
create table if not exists krillion_clues (
  id          text primary key,
  clue        text not null,
  answers     jsonb not null,   -- {"1": ["apple", "tv|television"], ..., "5": [...]}
  active      boolean not null default true,
  updated_at  timestamptz not null default now()
);

create table if not exists chainle_puzzles (
  id          text primary key,
  clues       text[] not null check (cardinality(clues) between 1 and 3),
  kind        text generated always as (
                case cardinality(clues) when 1 then 'closest' when 2 then 'bridge2' else 'bridge3' end
              ) stored,
  best        text not null,
  answers     jsonb not null,   -- {"word": points 0-1000, ...}, precomputed by scripts/build_chainle.py
  active      boolean not null default true,
  updated_at  timestamptz not null default now()
);

-- Supabase serves the public schema through its web API to anyone holding the project's anon key.
-- With row-level security on and no policies, that API sees nothing; the app connects as the table
-- owner, which isn't affected.
alter table rooms enable row level security;
alter table players enable row level security;
alter table join_attempts enable row level security;
alter table answers enable row level security;
alter table krillion_clues enable row level security;
alter table chainle_puzzles enable row level security;
