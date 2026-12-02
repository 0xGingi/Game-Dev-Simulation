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

One image: Bun serves the built game (`STATIC_DIR`) and the cloud-save API, with SQLite at `/data/saves.db`.

**Fly.io** (`fly.toml`): one machine with a 1GB volume. It sleeps when idle and wakes on the next visit.

```sh
fly launch --no-deploy --copy-config   # first time: choose a unique app name and region
fly volumes create saves --size 1      # SQLite lives here, so keep it to one machine
fly deploy
fly certs add gamedev.0xgingi.xyz      # then CNAME gamedev → <app>.fly.dev
```

Fly snapshots volumes daily (5-day retention). The rate limiter trusts `Fly-Client-IP` via `CLIENT_IP_HEADER`.

**Docker Compose** (any VPS): `docker compose up -d --build` serves on http://localhost:8080. Put TLS in front, and
set `CLIENT_IP_HEADER` if your proxy passes the client IP; otherwise the socket address is used.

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
  - `features.ts` per-game features · `production.ts` playtests, early access, crowdfunding
  - `publishing.ts` indie pitches & branch studios · `media.ts` franchise media, subscription service, storefront
  - `stock.ts` IPO & quarterly results · `legacy.ts` legacy score, retirement, your own expo
- `src/ui/` React panels, the SVG office, tutorial, sounds. `src/store.ts` clock + local saves, `src/cloud.ts` cloud client.
- `server/` cloud-save API + static file server. `scripts/balance.ts` tuning harness.
- Controls: space = pause, 1/2/3 = speed.
