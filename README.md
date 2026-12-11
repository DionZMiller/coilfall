# Coilfall

A pixel snake game with an arena multiplayer mode. Single-player runs entirely in the browser; the arena (live rooms, bots, accounts, leaderboard-style saves) is served by a small Node server.

## Run it

```sh
npm install
npm start          # http://localhost:3000   (PORT=8080 npm start to change it)
npm test           # arena simulation + HTTP API tests (node:test, no extra deps)
```

Opening `index.html` from a static host (e.g. GitHub Pages) works for single-player and Bot Practice; accounts and online rooms need `server.js`. Asset paths are relative, and `.nojekyll` is present for Pages.

## Layout

| Path | What it is |
| --- | --- |
| `index.html`, `assets/` | The game client (rendering, UI, content tables) |
| `mp.js` | Client networking: WebSocket join/leave/steer, snapshot interpolation |
| `arena.js` | Authoritative simulation + bots. UMD: `require`d by the server, loaded as a global by the browser (Bot Practice runs it locally) |
| `server.js` | HTTP static files, JSON API, WebSocket rooms |
| `data/` | Runtime users and sessions (JSON, git-ignored) |
| `supabase/` | Supabase project config and migrations |
| `test/` | `arena.test.js`, `server.test.js` |
| `docs/` | Architecture notes |

## Environment

| Var | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Listen port |
| `ADMIN_USERS` | none | Comma-separated usernames that are admins (the first registered account is admin too) |
| `ARENA_PATH` | `./arena.js` | Override the simulation module |

See [docs/architecture.md](docs/architecture.md) for the simulation, protocol and API.
