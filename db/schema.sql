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

-- Step 4 put Krillion and Chainle content in tables of their own (krillion_clues, chainle_puzzles). It now lives in
-- pack_items with every other mode's (step 5), and the seed drops the old tables (dropOldTables in lib/packs.ts).

-- Step 5: more modes, rounds with more than one stage (a vote), and moves made during a round.
-- Only rewrites the mode check when it's out of date, so a cold start doesn't lock the rooms table.
do $$ begin
  if coalesce((select pg_get_constraintdef(oid) from pg_constraint where conname = 'rooms_mode_check'), '') not like '%ydrapoej%' then
    alter table rooms drop constraint if exists rooms_mode_check;
    alter table rooms add constraint rooms_mode_check
      check (mode in ('krillion', 'chainle', 'hotcold', 'herd', 'ladder', 'fakedef', 'ydrapoej'));
  end if;
end $$;
alter table rooms add column if not exists stage int not null default 0;
alter table rooms add column if not exists round_started_at timestamptz;

-- Guesses, checks and votes made during a round, for modes that allow more than one (Hot & Cold guesses,
-- Ladder Race step checks, Fake Definitions votes). The answers table still holds each player's final answer.
create table if not exists moves (
  room_code   text not null references rooms(code) on delete cascade,
  round       int  not null,
  player_id   uuid not null references players(id) on delete cascade,
  stage       int  not null,
  seq         int  not null,
  raw         text not null,
  result      jsonb not null default '{}',
  final       boolean not null default false,
  at          timestamptz not null default now(),
  primary key (room_code, round, player_id, stage, seq)
);

-- Every mode's content, one row per clue, puzzle, prompt or word. The files in data/ are the master copy; `npm run
-- db:seed` (run by `npm run build`) copies them in. Rows removed from the files are kept but marked inactive, so games
-- in progress still work.
-- Rows whose id starts with "_" hold shared data for a mode (such as a word list) and are never dealt as rounds.
create table if not exists pack_items (
  mode        text not null,
  id          text not null,
  data        jsonb not null,
  active      boolean not null default true,
  updated_at  timestamptz not null default now(),
  primary key (mode, id)
);

-- Step 6: questions already dealt, so none comes back until its mode has used them all (see lib/deal.ts).
-- Kept apart from the content tables so that re-seeding them never touches it.
create table if not exists used_items (
  mode        text not null,
  id          text not null,
  used_at     timestamptz not null default now(),
  primary key (mode, id)
);

-- Step 7: Ydrapoej, a quiz board game with its own page. It uses the same rooms and players; its settings and the whole
-- game in progress (null in the lobby) are kept here as JSON. See lib/ydrapoej.
create table if not exists ydrapoej_games (
  room_code   text primary key references rooms(code) on delete cascade,
  settings    jsonb not null,
  state       jsonb
);

-- Supabase serves the public schema through its web API to anyone holding the project's anon key.
-- With row-level security on and no policies, that API sees nothing; the app connects as the table
-- owner, which isn't affected.
alter table rooms enable row level security;
alter table players enable row level security;
alter table join_attempts enable row level security;
alter table answers enable row level security;
alter table moves enable row level security;
alter table pack_items enable row level security;
alter table used_items enable row level security;
alter table ydrapoej_games enable row level security;
