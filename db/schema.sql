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
