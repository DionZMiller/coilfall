# Changelog

What changed in each release. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Weft writes this file as cards ship; a version bump moves Unreleased under the new version.

## [Unreleased]

### Added

- **Online multiplayer and accounts now run on Supabase.** Online Multiplayer joins a Supabase Realtime room where the longest-present player hosts the arena and broadcasts snapshots, so it works on static hosting like GitHub Pages. Login is now email and password through Supabase Auth, with coins, skins and trophies saved in a `profiles` table protected by row-level security. Main files: `mp.js`, `assets/ui.js`, `assets/sb.js`, `supabase/migrations/20261211000000_profiles.sql`.
