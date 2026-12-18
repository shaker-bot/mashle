# Mashle

Private, password-protected word games for up to 10 friends per room. A host creates a room, picks one mode
(Krillion-style rare answers or Chainle-style word bridges), sets 6 to 10 rounds and a room password, and shares the code.

## Run locally

```bash
cp .env.example .env.local   # set DATABASE_URL and SESSION_SECRET
npm install
npm run dev
```

The app creates its tables on the first request (from `db/schema.sql`), so a new database needs no setup.
`npm run db:migrate` does the same by hand. Tests (`npm test`) need a Postgres at `DATABASE_URL`
(defaults to `postgres://mashle:mashle@localhost:5432/mashle`).

## Deploy on Vercel

1. Create a free project at supabase.com. Pick the region closest to you, and note the database password.
2. In Supabase, open **Connect** and copy the **Transaction pooler** connection string (port 6543). Put your database
   password in place of `[YOUR-PASSWORD]`.
3. In Vercel, **Add New → Project**, import `mashle` from GitHub, and add these environment variables:
   - `DATABASE_URL`: the pooler connection string
   - `SESSION_SECRET`: any long random string (40+ characters, e.g. from a password manager)
   - `CREATE_ROOM_KEY` (optional): if set, only people who know it can host rooms
4. Deploy. In the project's **Settings → Functions**, set the region to match your Supabase region.

After deploying, open `/api/health` on your site. It says `connected`, or names the setup problem (wrong password,
unreachable host, missing variable) without showing any settings.

Any Postgres works (Neon from the Vercel marketplace is fine too).

## How it works

- Room passwords are hashed with scrypt and checked on the server. Wrong passwords are rate limited per room
  (8 failures in 10 minutes locks joining for a while), and a missing room returns the same error as a wrong password.
- Players get a signed session token (HMAC with `SESSION_SECRET`), kept in the browser. Rejoining with the same name
  and the room password takes back the same seat.
- Clients poll room state about once a second, which is plenty for 10 players and needs no websocket service.
- Rooms idle for 24 hours are deleted the next time someone creates a room.

## Clue packs

**Krillion** clues live in `data/krillion.txt`, a plain-text file you can edit directly:

```
## A fruit that is red
1: apple, strawberry, cherry
2: raspberry, pomegranate | pomegranite
5: salmonberry
```

`##` starts a clue. Lines `1:` to `5:` list accepted answers from most common to rarest (10, 30, 60, 85, 100 points).
`a | b` lists alternate spellings of one answer. `npm test` checks each clue has 15+ answers, tiers 1 to 3 filled, and no
answer listed twice.

**Chainle** puzzles are listed in `data/chainle-puzzles.json` (`{"id": "...", "clues": ["word", "word"]}`, 1 to 3 clue
words). Scores are precomputed into `data/chainle.json`:

```bash
curl -L -o glove300.gz https://github.com/RaRe-Technologies/gensim-data/releases/download/glove-wiki-gigaword-300/glove-wiki-gigaword-300.gz
npm pack an-array-of-english-words && tar xzf an-array-of-english-words-*.tgz
pip install numpy
python3 scripts/build_chainle.py --glove glove300.gz --words package/index.json
```
