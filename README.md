# Mashle

Private, password-protected word games for up to 10 friends per room. A host creates a room, picks one mode
(Krillion-style rare answers, Chainle-style word bridges, Hot & Cold, Herd, Ladder Race or Fake Definitions), sets 6 to 10 rounds and a room password, and shares the code.

## Run locally

```bash
cp .env.example .env.local   # set DATABASE_URL and SESSION_SECRET
npm install
npm run dev
```

Before the first run, create the tables and load the clues and puzzles with `DATABASE_URL=... npm run db:seed`. It's safe to
rerun after editing the packs or pulling new migrations.
Tests (`npm test`) need a Postgres at `DATABASE_URL` (defaults to `postgres://mashle:mashle@localhost:5432/mashle`).

## Ydrapoej

A quiz board game for the same private rooms, on its own page at `/ydrapoej` (linked from the home page). Players pick
clues from a 6 by 5 board, race to buzz in, find Daily Doubles and bet on a Final. The host chooses one or two boards,
by name or at random from those not played yet.

- The rules are plain functions over a JSON state in `lib/ydrapoej/game.ts`; `lib/ydrapoej/rooms.ts` stores that state in
  `ydrapoej_games` and locks the room around each change, so two buzzes can't both win. Buzzers unlock at a time sent out
  in advance, so slower polling doesn't put anyone behind.
- Boards are text files in `data/ydrapoej/` (format at the top of `lib/ydrapoej/pack.ts`; checked clues and their sources are in
  `data/ydrapoej-sources.md`), seeded into `pack_items` like
  every other game's content. Boards marked `show` use the categories and facts of past broadcast games with clues
  written in our own words; don't paste in clue text from the show.

## Deploy on Vercel

1. Create a free project at supabase.com. Pick the region closest to you, and note the database password.
2. In Supabase, open **Connect** and copy the **Transaction pooler** connection string (port 6543). Put your database
   password in place of `[YOUR-PASSWORD]`.
3. In Vercel, **Add New → Project**, import `mashle` from GitHub, and add these environment variables:
   - `DATABASE_URL`: the pooler connection string
   - `SESSION_SECRET`: any long random string (40+ characters, e.g. from a password manager)
   - `CREATE_ROOM_KEY` (optional): if set, only people who know it can host rooms
   - `AI_GATEWAY_API_KEY` (optional): local Krillion live judge. On Vercel, leave this unset and the project OIDC token authenticates AI Gateway.
4. Deploy. In the project's **Settings → Functions**, set the region to match your Supabase region.

Every production build starts by applying new migrations and copying the clue packs into the database (`npm run build` runs
`db:seed` first), so
editing a pack and merging it to `main` is all it takes to update the live clues. Preview builds skip this, so a branch
can't change the live clues. If `DATABASE_URL` isn't set at build time the step is skipped.

After deploying, open `/api/health` on your site. It says `connected` and lists every mode with how many clues, puzzles, prompts or words it has loaded (`modes.<mode>.available`), or names the setup problem (wrong password,
unreachable host, missing variable) without showing any settings.

Any Postgres works (Neon from the Vercel marketplace is fine too).

## How it works

- Room passwords are hashed with scrypt and checked on the server. Wrong passwords are rate limited per room
  (8 failures in 10 minutes locks joining for a while), and a missing room returns the same error as a wrong password.
- Players get a signed session token (HMAC with `SESSION_SECRET`), kept in the browser. Rejoining with the same name
  and the room password takes back the same seat.
- The database code uses [Drizzle](https://orm.drizzle.team). `lib/schema.ts` describes every table, and `db/migrations` holds
  the SQL that gets a database there. See [Changing a table](#changing-a-table).
- Clients poll room state about once a second, which is plenty for 10 players and needs no websocket service.
- Rooms idle for 24 hours are deleted the next time someone creates a room.

## Changing a table

1. Edit the table in `lib/schema.ts`.
2. Run `npm run db:generate`. It writes the SQL to a new file in `db/migrations`; read it before committing.
3. Run `DATABASE_URL=... npm run db:migrate` to apply it to your own database.

Merging to `main` applies it to the live database during the build, before the new code goes live. The old code keeps running
until then, so only add things in one release; drop or rename in a later one, once nothing uses the old name. Preview builds
don't apply migrations.

## No repeats until every question is used

Starting a game picks random questions from the ones that haven't come up yet and records them in the `used_items` table.
This is tracked per mode across the whole site, not per room, and two games starting at once never share a question. Once
a mode runs out, its list clears itself and starts over. The host can also clear it early from the lobby (**Start over**
under Settings). Questions count as used when the game starts, even if it's abandoned partway. Re-seeding doesn't touch
the list, so newly added questions start out unused. `/api/health` shows how many are left (`modes.<mode>.unused`).

## Clue packs

All six modes keep their questions in one table, `pack_items`, with one row per question and a `mode` column. The files
in `data/` are the master copy: Krillion's is `data/krillion.txt`, Chainle's is `data/chainle.json`, and the other four
use `data/packs/<mode>.json` (an array of `{ id, ... }` objects).

`npm run db:seed` copies the files into the table: new items are added, changed ones updated, and items deleted from a
file are kept but marked inactive (a game in progress may still be using one). The app reads only the table, so the files
aren't shipped with the deployed functions. All tables have row-level security on with no policies, which keeps them
hidden from Supabase's public web API.

In `data/packs/`, ids starting with `_` hold data shared by the whole mode (Hot & Cold's guess vocabulary, Ladder Race's
dictionary, Herd's common synonyms) and are never dealt as rounds. Each file there has a build script in `scripts/`
(`build_hotcold.py`, `build_herd.py`, `build_ladder.py`, `build_fakedef.py`) that regenerates it from its source list;
see the top of each script for its inputs.

Databases set up before Krillion and Chainle moved into `pack_items` had a table for each. Seeding checks that every
question in them is in `pack_items`, then drops them.

**Krillion** clues live in `data/krillion.txt`, a plain-text file you can edit directly:

```
## A fruit that is red
1: apple, strawberry, cherry
3: raspberry, pomegranate | pomegranite
5: salmonberry
```

`##` starts a clue. Lines `1:` to `6:` list accepted answers on the official scale: Plankton 10, Too Clever 15,
Schooler 30, Rare 60, Deep Cut 85, One in a Krillion 100. Empty Too Clever or One in a Krillion rows are fine.
`a | b` lists aliases of one answer, including full names. A `closed` line marks a closed set such as US states.
`deny:` lists spellings that must not match. An optional `{krillion}` or `{too-clever}` note can follow an answer.
`npm test` checks each clue has 15+ answers, Plankton and Schooler filled, and no answer listed twice.

Listed answers keep the sheet tier. On an open clue, an unmatched guess can be judged live through Vercel AI Gateway
(`openai/gpt-6-luna`, reasoning off). Closed clues skip the model. Verdicts are cached by clue and normalized answer.
If the Gateway credential is missing, the call times out, or the JSON is invalid, scoring falls back to the sheet.

**Chainle** puzzles are listed in `data/chainle-puzzles.json` (`{"id": "...", "clues": ["word", "word"], "links": [...]}`,
1 to 3 clue words). Word vectors alone sometimes crown an odd "best" link (salt + sugar + sand gave "flour"), so each
puzzle lists hand-picked `links`: the first is the best answer shown after the round and scores 1000, the rest score at
least 900, and words only the vectors found are capped at 800. An optional `"not": [...]` list stops words from scoring
at all. Scores are precomputed into `data/chainle.json`:

```bash
curl -L -o glove300.gz https://github.com/RaRe-Technologies/gensim-data/releases/download/glove-wiki-gigaword-300/glove-wiki-gigaword-300.gz
npm pack an-array-of-english-words && tar xzf an-array-of-english-words-*.tgz
pip install numpy
python3 scripts/build_chainle.py --glove glove300.gz --words package/index.json
```

Then run `npm run db:seed` (or merge to `main` and let the deploy do it).
