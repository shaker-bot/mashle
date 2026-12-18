# Mashle

Private, password-protected word games for up to 10 friends per room. A host creates a room, picks one mode
(Krillion-style rare answers or Chainle-style word bridges), sets 6 to 10 rounds and a room password, and shares the code.

## Run locally

```bash
cp .env.example .env.local   # set DATABASE_URL and SESSION_SECRET
npm install
npm run db:migrate           # applies db/schema.sql
npm run dev
```

Tests (`npm test`) need a Postgres reachable at `DATABASE_URL` (defaults to `postgres://mashle:mashle@localhost:5432/mashle`).

## Deploy on Vercel

1. Create a free Supabase project. Under **Connect**, copy the **Transaction pooler** connection string (port 6543).
2. Run `DATABASE_URL="<that string>" npm run db:migrate` once.
3. Import this repo in Vercel and set the environment variables:
   - `DATABASE_URL`: the pooler connection string
   - `SESSION_SECRET`: output of `openssl rand -hex 32`
   - `CREATE_ROOM_KEY` (optional): if set, only people with this key can host rooms

Any Postgres works (Neon from the Vercel marketplace is fine too).

## How it works

- Room passwords are hashed with scrypt and checked on the server. Wrong passwords are rate limited per room
  (8 failures in 10 minutes locks joining for a while), and a missing room returns the same error as a wrong password.
- Players get a signed session token (HMAC with `SESSION_SECRET`), kept in the browser. Rejoining with the same name
  and the room password takes back the same seat.
- Clients poll room state about once a second, which is plenty for 10 players and needs no websocket service.
- Rooms idle for 24 hours are deleted the next time someone creates a room.
