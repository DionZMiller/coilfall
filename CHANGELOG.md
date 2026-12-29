# Changelog

What changed in each release. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Weft writes this file as cards ship; a version bump moves Unreleased under the new version.

## [Unreleased]

### Added

- **Online multiplayer and accounts now run on Supabase.** Online Multiplayer joins a Supabase Realtime room where the longest-present player hosts the arena and broadcasts snapshots, so it works on static hosting like GitHub Pages. Login is now email and password through Supabase Auth, with coins, skins and trophies saved in a `profiles` table protected by row-level security. Main files: `mp.js`, `assets/ui.js`, `assets/sb.js`, `supabase/migrations/20261211000000_profiles.sql`.
- **You can pause Bot Practice.** Press P or click the new Pause button in the match bar; the bots and the round clock freeze and a PAUSED overlay shows until you resume. Online rooms can't be paused, since other players share them. Changes are in `mp.js` and `index.html`.
- **Buttons explain themselves, and the leaderboard is hard to miss.** The four game-mode buttons and the admin tools (God mode, +20 length, shields and so on) now show a one-line description under their label, and nearly every button has a hover tooltip. The in-match leaderboard is larger and bolder, has a gold frame and heading, highlights the top three, and sits above the minimap. The page now keeps its content below the top bar when the bigger buttons wrap it onto two lines, so the Leave and Pause buttons no longer hide behind it. Changes are in `index.html`.
- **Duskcoil deploys to Vercel.** Single-player and Bot Practice are published as a static site from `main` (`vercel.json`); arena multiplayer still needs `server.js` hosted separately.
- **Forgot your password? You can now reset it.** The Log in window has a "Forgot password?" button: type your email, press it, and Supabase emails a reset link. Opening the link brings you back to the game with a "Choose a new password" box, then logs you in with your saved progress. Changes are in `assets/ui.js`, `assets/sb.js` and `index.html`.
- **Chat in online rooms.** A chat box sits under the match with a message log and a Send button. Press Enter to start typing and Esc to get back to the game; messages are up to 120 characters, one every 0.7 seconds, shown in the sender's name colour. It works for rooms hosted through Supabase Realtime and for the Node server's rooms (which relay and rate-limit chat), with a new test. Bot Practice has no chat. Changes are in `mp.js`, `server.js`, `index.html` and `test/server.test.js`.
- **You hear it when another snake crashes.** Any snake dying, whether a bot or another player, now plays a short crash sound (a noise burst and a falling tone), softer than your own death sound. It plays in Bot Practice and online rooms. Changes are in `index.html` and `mp.js`.
- **New ways to spend coins, and leaderboards.** A **Boosts** window sells four permanent upgrades (Coin Magnet, Score Boost, Power-up Duration, Hat Hunter, +10% per level up to level 25, each level costing 2.2x the last), a Hat Crate (random hat, duplicates pay coins back) and a Starter Pack (next solo game starts with 2 of every power-up). A **Leaderboards** window shows your own records and global top-25 boards for longest snake, most coins, longest playtime, most kills, best score and most round wins. Playtime and richest-ever are now tracked. The global boards need the new migration `20261229010000_leaderboards.sql` applied; until then the window says the board is not switched on. The coin icon no longer gets squeezed out by a huge balance. Changes are in `assets/extras.js`, `index.html`, `assets/ui.js`, `mp.js` and `supabase/migrations/`.

### Changed

- **A rarer hat now stays on when you collect a lesser one.** Picking up a Party Hat while wearing the Halo no longer swaps it. The hat still goes into your collection and pays its coins, and the toast says which hat stayed on. Collecting a rarer hat than the one you wear still equips it. Change is in `unlockHat` in `index.html`.
- **Bots are a lot easier to kill.** All three bot levels got dumber: they think less often, blunder more, look less far ahead and use fewer power-ups. Medium no longer dodges head-on collisions, and Hard hunts far less. Online rooms use the same tuning after the server restarts. Change is in the `LEVELS` table in `arena.js`.
- **Bigger buttons, and two cramped maps are gone.** Every button is larger (18px text, taller hit area), the menu mode buttons and power-up slots are bigger too. The wall-heavy Island Hop and Colosseum maps are removed, leaving The Halls, Pillar Plains, Twin Rings, Crossroads and The Spiral. Changes are in `index.html` and `arena.js`.
- **Duskcoil plays properly on phones.** Snakes turn as soon as your finger moves, online and Bot Practice have a Hold to boost button, tapping a button no longer pauses the game, and the menu and game screens fit a phone (`index.html`, `mp.js`).
- **Big coin counts are shortened.** From a million up, the coin counter shows 1M, 1.5M, 25M, then B, T, Qa and so on; anything below a million stays a full number with commas (12,345). It applies to the top-bar counter, the Wardrobe wallet and the admin coin messages. Changes are in `index.html`, `assets/ui.js` and `mp.js`.

### Removed

- **Background music is gone.** The game no longer plays any music. The ♪ track button on the title bar and the Music, Album, Loop list, Auto-play and Repeat song rows in Settings are hidden. Sound effects and their volume controls are unchanged. A `MUSIC_ENABLED` flag in `index.html` turns it back on.
