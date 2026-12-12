# SnapBooth signaling service

A tiny Node + Socket.IO service for Duo/Squad rooms. It handles room creation,
join/leave, ready toggles, WebRTC signaling relay, and server-time sync.

**It never carries media.** SDP descriptions and ICE candidates are relayed
verbatim; everything else is rejected (`server/src/signal.ts`). Photos and video
travel browser-to-browser over WebRTC.

## Run it

```bash
cd server
npm install
cp .env.example .env   # edit CLIENT_ORIGIN / TURN settings
npm run dev            # node --watch, TypeScript via Node's type stripping
```

Then start the web app from the repo root with `NEXT_PUBLIC_SIGNAL_URL` pointing
at it:

```bash
npm install
NEXT_PUBLIC_SIGNAL_URL=http://localhost:4001 npm run dev
```

Or run both at once with `npm run dev:signal` (server) and `npm run dev` (app).

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4001` | Port to listen on. |
| `CLIENT_ORIGIN` | `http://localhost:3000` | Comma-separated allowed browser origins. `*` for local dev. |
| `ROOM_TTL_MS` | `3600000` | How long an **empty** room survives (1 hour). A room with people in it is never swept. |
| `STUN_URLS` | Google STUN | Comma-separated STUN URLs. |
| `TURN_URLS` | — | Comma-separated TURN URLs. Required behind strict NATs. |
| `TURN_USERNAME` / `TURN_CREDENTIAL` | — | Static TURN credentials. |

The browser fetches `GET /ice` for the ICE configuration, so TURN credentials
never enter the client bundle.

## Endpoints

- `GET /health` → `{ ok, rooms, media: false }`
- `GET /ice` → `{ iceServers }`
- Socket.IO events: `room:create`, `room:join`, `room:leave`, `peer:ready`,
  `signal`, `time:sync`; server pushes `peer:joined`, `peer:left`, `peer:ready`,
  `room:state`, `signal`.

## Identity and reconnects

Guests have no accounts. Each tab keeps a random `clientId` in `sessionStorage`,
sent on join. If the socket reconnects, the server replaces that client's old
seat instead of counting them twice — so a blip never fills the room or loses
the host badge.

## Tests

```bash
cd server
npm test        # rooms, signal sanitizing, ICE env, and live Socket.IO behavior
npm run typecheck
```
