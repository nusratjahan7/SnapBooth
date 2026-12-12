# SnapBooth

A browser photo booth for one to four people. No accounts, no uploads: the strip
is composed on your device, and together booths move frames peer-to-peer.

## Quick start

```bash
# 1. App dependencies
npm install

# 2. Signaling service (Duo/Squad rooms)
npm --prefix server install

# 3. Local configuration
cp .env.example .env.local
cp server/.env.example server/.env

# 4. Run the app and the signaling service
npm run dev            # http://localhost:3000
npm run dev:signal     # http://localhost:4001 (second terminal)
```

Solo booths work without the signaling service. Duo/Squad rooms need it.

## Environment variables

### App (`.env.local`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SIGNAL_URL` | `http://localhost:4001` | Public URL of the Socket.IO service. |
| `NEXT_PUBLIC_SITE_URL` | `https://snapbooth.example` | Canonical URL for metadata, sitemap, robots. |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | empty | Enables Plausible when set. No cookies, no photo data. |

### Signaling service (`server/.env`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4001` | Listen port. |
| `CLIENT_ORIGIN` | `http://localhost:3000` | Comma-separated allowed origins. |
| `ROOM_TTL_MS` | `3600000` | Empty-room retention (1 hour). |
| `STUN_URLS` | Google STUN | Comma-separated STUN URLs. |
| `TURN_URLS` | — | Comma-separated TURN URLs (required behind strict NATs). |
| `TURN_USERNAME`, `TURN_CREDENTIAL` | — | Static TURN credentials, served only from `/ice`. |

## Architecture

```
app/                     Next App Router pages, error/404, sitemap, robots, manifest
  booths/                Solo wizard (experience → frame → capture → review → result)
  together/, r/[code]/   Room creation and lobby
  blog/, */page.mdx      MDX blog skeleton
components/
  booths/                Wizard steps, sticker tray (lazy), camera preview
  together/              Lobby, capture panel, participant tiles
  pwa/                    Service worker registration and install prompt
lib/
  camera/                getUserMedia, crop/orientation, frame capture
  filters/               Pixel grading + Web Worker pool (lazily imported)
  strip/                 Frames, layouts, compositor, stickers, export, store
  together/              Socket.IO protocol, WebRTC mesh, capture, data channels
  analytics.ts           Plausible event wrapper (cookieless, DNT-aware)
server/                  Standalone Node Socket.IO service (separate package)
e2e/                     Playwright tests (fake camera, axe, focus order)
```

### Privacy and data flow

- **Solo:** captures are canvases in memory; exports are rendered locally.
- **Together:** video is a WebRTC mesh. JPEG frames travel over RTCDataChannels.
- **Together settings:** the host chooses layout, frame, shot count, countdown,
  and composition (`split` or `rotate`). The server stores only those choices
  and broadcasts them with `room:state`; it never receives photos. Settings lock
  from the countdown until the strip is composed.
- **Together filters:** each guest picks a filter for their own camera frames.
  It is applied before the JPEG is shared, so every device still composes the
  same bytes and exports a pixel-identical strip.
- **Signaling:** Socket.IO only relays SDP/ICE, readiness, clock sync, and the
  capture `T0`. Payloads are whitelisted (`server/src/signal.ts`), so photo data
  cannot pass through the service.
- **PWA:** the service worker caches the app shell and static chunks. Photos are
  data URLs/blobs that are never fetched, so they never enter a cache.
- **Analytics:** only `booth_started`, `shot_taken`, and `strip_downloaded` with
  coarse props (layout, shot number, format). No room codes, filenames, or photos.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Next dev server. |
| `npm run dev:signal` | Signaling service in watch mode. |
| `npm run build` / `start` | Production build and server. |
| `npm run lint` | ESLint. |
| `npm run typecheck` | TypeScript. |
| `npm test` | Node unit tests (app libraries). |
| `npm --prefix server test` | Room/signal/service tests. |
| `npm run e2e` | Playwright with Chrome's fake camera. |
| `npm run e2e:install` | Install Chromium for Playwright. |
| `npm run analyze` | Production build with the bundle analyzer. |
| `npm run lighthouse` | Score every public page (needs a prod server). |
| `npm run assets` | Regenerate PWA icons and frame thumbnails. |

### E2E

```bash
npx playwright install chromium
npm run e2e
```

The config starts the app and signaling service when they are not already
running. Fake camera flags are set in `playwright.config.ts`. The suite covers
the full download flow, a retake, denied camera, axe on every page and wizard
step, and skip-link focus order.

### Lighthouse

```bash
npm run build
npm run start -- -p 3050
LH_BASE_URL=http://localhost:3050 npm run lighthouse
```

The script prints each category and fails below 90. Reports land in
`lighthouse-reports/` (gitignored).

## Adding a frame (under 10 minutes)

Frames are generated from SVGs, not hand-edited.

1. Drop the artwork at `public/frames/<ClassicStrip|Grid|BigGrid>/<name>.svg`.
   Photo windows should contain the standard placeholder scenery (pale sky +
   green hills) so the detector can find them. To reuse an existing frame,
   duplicate its SVG and rename it. If the artwork has no placeholder scenery,
   add its window percentages to `lib/strip/frame-windows.json` by hand and
   skip the detection step.
2. Add a display name (optional) to `NICE_NAMES` in
   `scripts/build-frame-config.py`.
3. Regenerate the catalogue:

   ```bash
   python -m pip install pillow          # once
   python scripts/detect-frame-windows.py   # skip if you edited the manifest
   python scripts/optimize-frames.py
   python scripts/build-frame-config.py
   ```

   `detect-frame-windows.py` uses the project `playwright` install and Chrome.
   Set `CHROME_PATH` if Chrome is not at `/usr/bin/google-chrome`.

4. If the new frame becomes the first card for its layout, add its id/aspect to
   `THUMBS` in `scripts/generate-frame-thumbs.mjs` and run `npm run assets`.
5. Verify:

   ```bash
   npm run typecheck && npm test
   npm run dev   # /booths → pick the layout → the frame is in the grid
   ```

The generated `lib/strip/frames.ts` feeds the frame step, previews, compositor,
print sheet, and exports automatically.

## Adding a filter

1. Add the id to `FilterId` and an entry to `FILTERS` in
   `lib/filters/types.ts`.
2. Implement the pixel math in `colorGrade()` (and any global passes such as
   grain/vignette) in `lib/filters/pipeline.ts`. The worker and UI pick it up.
3. Add a case to `lib/filters/pipeline.test.ts` and run `npm test`.

## Adding a layout

- **Solo layout:** add the id to `StripLayoutId` (`lib/strip/types.ts`), add a
  `StripLayout` entry to `LAYOUTS` (`lib/strip/layouts.ts`), then add the folder
  mapping to `LAYOUTS` in `scripts/build-frame-config.py` and run the frame
  pipeline above.
- **Together layout:** add the id to `TogetherLayoutId`/`StripLayoutId`, add an
  entry to `TOGETHER_LAYOUTS`, add its canvas size and cell grid to
  `LAYOUT_SIZE` in `lib/strip/together-render.ts`, and map a room capacity to it
  in `togetherLayoutForCapacity` (`lib/strip/layouts.ts`).

## CI

`.github/workflows/ci.yml` runs, on every push/PR:

1. Lint, typecheck, unit tests (app + server).
2. Playwright e2e with fake camera and axe.

## Deploying

### Vercel (app)

```bash
vercel --prod
```

`vercel.json` pins the Next framework and the service-worker cache headers.
Set these project env vars in Vercel:

- `NEXT_PUBLIC_SIGNAL_URL` — public HTTPS URL of the signaling service.
- `NEXT_PUBLIC_SITE_URL` — your production URL.
- `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` — optional.

### Signaling service

Deploy `server/` to any Node host (Railway, Render, Fly.io, a VPS):

```bash
cd server
npm ci
npm start
```

Set `CLIENT_ORIGIN` to the Vercel URL and add TURN credentials for restrictive
networks. The service only holds rooms in memory; it stores no media.
