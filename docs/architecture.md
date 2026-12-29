# Architecture

## Simulation (`arena.js`)
- 64×64 grid, 8 ticks/s, one `Arena` per room. Rounds last `roundSeconds` (default 180), then a 10 s results phase, then the next map in rotation.
- Chat: online rooms relay `chat` messages (120 chars, 1 per 700 ms) to everyone in the room.
- Boosts and leaderboards live in `assets/extras.js`; the global boards call the `leaderboard(stat)` function from `supabase/migrations/20261229010000_leaderboards.sql`.
- Round length: Bot Practice lets you pick 1, 3, 5 or 10 minutes (or Mixed); online rooms pick a random length each round via `roundChoices`.
- Maps (`halls`, `pillars`, `rings`, `cross`, `spiral`) are built procedurally; stone, water and hedge are all deadly.
- Snakes: no U-turns, one axis per input, boost never shrinks below 3 cells, 3 s respawn with a 3 s shield.
- Items: fruits grow, veggies shrink; power-ups are `shield` (applied at once) and `surge`, `magnet`, `ghost`, `feast` (kept in inventory, used with `usePower`).
- Bots have three levels (`easy`, `medium`, `hard`) varying think rate, blunder rate, flood-fill lookahead, hunting and head-on dodging.
- `snapshot()` is the network view; `drainEvents()` returns and clears queued events.

## Server (`server.js`)
Rooms are found or created per mode/level (max 10 players, bots fill empty slots; a human displaces a bot when full).

WebSocket messages (client → server): `join`, `leave`, `dir`, `boost`, `use`.

HTTP API (JSON, bearer-token auth, 30-day sessions, scrypt password hashes, 10 auth attempts/min/IP):

| Route | Auth | Purpose |
| --- | --- | --- |
| `GET /api/info` | none | Server info |
| `POST /api/register`, `POST /api/login` | none | Returns `{token}` |
| `GET/PUT /api/data` | user | Load/save the player's save blob (max 64 KB) |
| `POST /api/logout` | user | End the session |
| `POST /api/gifts/ack` | user | Acknowledge admin gifts |
| `GET /api/admin/users`, `POST /api/admin/gift`, `/announce`, `/skipround` | admin | Moderation tools |

State persists to `data/users.json` and `data/sessions.json`.

## Accounts via Supabase (in progress)
`supabase/migrations/` holds a `profiles` table with row-level security, filled by a signup trigger. The client side (`assets/sb.js`) is not part of the committed game yet.

## Tests
`npm test` runs `node --test`. `arena.test.js` covers maps, spawning, steering, bots, powers, snapshots and a full bot-only round. `server.test.js` boots a copy of the server in a temp dir and checks static serving, register/login/logout, saves, auth and size limits.
