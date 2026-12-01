# Game Dev Simulation

Run a game studio from a garage to a global empire. Games never leave the shelf, MMOs are living worlds,
rivals fight for your launch windows, and eventually you can ship your own console.

Live at **https://gamedev.0xgingi.xyz**

Bun + Vite + React + TypeScript. The game runs entirely in the browser; a tiny Bun + SQLite API provides cloud saves.

## Develop

```sh
bun install
bun dev            # game at http://localhost:5173 (proxies /api to :3000)
bun run server     # cloud-save API on :3000 (only needed for cloud sync)
bun test           # simulation + API tests
bun run balance    # bots play 25 years; `bun run balance expert 20 3` for the min-maxer
```

## Deploy

```sh
docker compose up -d --build   # http://localhost:8080
```

- `web` — nginx serving the built game, proxying `/api` to `api`. `server_name` is `gamedev.0xgingi.xyz`.
- `api` — Bun cloud-save server; saves live in the `saves` volume (`/data/saves.db`).
- TLS is expected to be terminated in front of the `web` container (reverse proxy / tunnel).

## Saves

- Weekly autosave plus 3 local slots (browser storage) and JSON export/import.
- **Cloud sync** needs no account: the browser generates a secret sync key; entering it on another device links them.
  The server stores only a SHA-256 hash of the key and gzip blobs (max 3MB, 4 slots per key), with per-IP rate limits.

## Code map

- `src/sim/` is the pure simulation (no DOM). `data.ts` holds all tuning numbers.
  - `engine.ts` saves/migration, catalog sales, DLC, company, the clock (re-exports the rest)
  - `projects.ts` parallel projects, reviews, contract jobs · `staff.ts` hiring, traits, perks
  - `mmo.ts` live ops & server regions · `rivals.ts` market & awards · `events.ts` decision events
  - `hardware.ts` consoles, generations, third-party · `esports.ts` pro leagues
  - `layout.ts` office floor plan & seating bonuses · `milestones.ts` achievements
  - `engines.ts` engine tech levels, custom engine builds, licensing · `goals.ts` yearly goals & market eras
- `src/ui/` React panels, the SVG office, tutorial, sounds. `src/store.ts` clock + local saves, `src/cloud.ts` cloud client.
- `server/` cloud-save API. `scripts/balance.ts` tuning harness.
- Controls: space = pause, 1/2/3 = speed.
