# Pinora v3 — Pinterest Photo & Video API + Frontend

Zero-dependency Node.js (18+) server that turns Pinterest into a fast JSON API,
plus the built-in Pinterest-style masonry app ("Pinora"). Runs locally and on
Vercel's free Hobby plan as-is.

## Run locally

```bash
cd pinterest-api
node server.mjs
```

Open: http://localhost:8787

- Change port: `$env:PORT=9000; node server.mjs` (PowerShell)
- No install step, no dependencies (`package.json` only sets ESM).
- Optional audio in downloaded videos: install `ffmpeg` and put it on `PATH`.
  Server checks at boot (`/api/health` shows `ffmpeg: true/false`).

## Frontend features (v3)

- **Home feed**: curated "Ideas for you" — 28 rotating topics (incl. video
  topics), interleaved 2 topics per page, infinite scroll with prefetch + in-flight
  sharing, skeleton loaders.
- **Search**: keyword search with `?q=` and `?media=video` (`Videos` chip) deep links.
- **Search suggestions**: opens on focus with recent searches + trending; typing
  merges instant local keyword matches with server suggestions (thumbnail, label)
  via `/api/suggest`. Keyboard: ↑/↓ navigate, Enter pick, Esc close. Recent
  searches stored locally with a Clear button.
- **Viewer**: click any pin → two-column viewer (mobile: media top, info bottom).
  Photos preload medium then swap to originals. Videos play HLS through
  `/api/hls` using bundled `hls.min.js` (muted autoplay + "Tap for sound" pill).
  Prev/next arrows, ←/→ keys, touch swipe, Esc / backdrop close.
- **More like this**: related pins (2-col grid) in the viewer, search-derived from
  title keywords, board name, fallback "aesthetic"; click opens that related list.
- **Board view**: viewer board chip (`openBoardRef`) or `/?board=<user>/<slug>`
  (full board URL accepted). Unknown boards show an error with retry.
- **Bookmarks / Saved**: bookmark button on every card and in the viewer → saved
  pins persist in `localStorage` and appear under the Saved chip / header button.
- **Recently viewed shelf**: every pin opened in the viewer is added to
  "Recently viewed" on Home (your viewed photos/videos surface automatically).
  Stored locally, up to 60 kept / 18 shown on the shelf, with Clear.
- **Downloads**: icon on cards + big Download button in viewer. Photos stream via
  `/api/download`; videos via `/api/video` (progress % in viewer, toast on done).
- **Masonry**: JS-balanced flex columns (`.masonry-col`) — new cards append to the
  shortest column with zero scroll jump; relayouts only when column count changes
  on resize/orientation change (2–6 columns responsive).
- **Empty / error states**: search with no results, failed feed with "Try again",
  empty Saved state, end-of-feed note.

### Local storage keys

| Key | Contents |
| --- | --- |
| `pinora:v3:saved` | Sanitized saved pins (newest first, max 500) |
| `pinora:v3:viewed` | Recently viewed pins (newest first, max 60) |
| `pinora:v3:recents` | Recent search queries (max 8) |

## API endpoints

Base (local): `http://localhost:8787`

| Endpoint | Description |
| --- | --- |
| `GET /api` | Service info + endpoint list. |
| `GET /api/home?limit=28&cursor=<page>` | Curated "For you" feed. Rotates topics daily, `cursor` is the page number (0, 1, 2...). `limit` 1–50, default 28. |
| `GET /api/search?q=cats&limit=24&cursor=<token>&media=video` | Keyword search. `limit` 1–50, default 24. `media=video` returns only video pins. |
| `GET /api/suggest?q=aesth&limit=9` | Search suggestions (ranked guides + curated seeds/trending). `limit` 1–10. |
| `GET /api/related?q=coffee%20aesthetic&exclude=<pin id>&limit=12` | Related pins for a query, excluding one pin id. `limit` 1–24, default 12. |
| `GET /api/board?url=<board url or user/slug>&limit=25&cursor=<token>` | Pins from a board. Also accepts `?user=<username>&board=<slug>`. Errors 404 for unknown board. |
| `GET /api/download?url=<pinimg image url>&name=<filename>` | Image download (`Content-Disposition: attachment`). |
| `GET /api/hls?url=<m3u8 or segment url>` | HLS proxy for playback. Rewrites playlist URIs (incl. `#EXT-X-MEDIA`, `#EXT-X-MAP`), forwards Range (206) + CORS. |
| `GET /api/video?url=<master m3u8>&name=<filename>` | Video download (MP4). If `ffmpeg` exists → remux with audio. Otherwise returns the complete video track (valid MP4, silent). `?silent=1` forces the silent track. |
| `GET /api/health` | Status, version, `ffmpeg` flag, cache entries. |

Only `https://*.pinimg.com` URLs are accepted by the binary proxies. Errors are
JSON: `{ "error": { "status": 400, "message": "..." } }`.

### Pin object

```json
{
  "id": "e1_...",
  "title": "...",
  "description": "...",
  "image": "https://i.pinimg.com/originals/...",
  "medium": "https://i.pinimg.com/736x/...",
  "small": "https://i.pinimg.com/474x/...",
  "thumbnail": "https://i.pinimg.com/236x/...",
  "width": 736,
  "height": 1104,
  "dominantColor": "#b8a58f",
  "pinUrl": "https://www.pinterest.com/pin/<id>/",
  "sourceUrl": "https://...",
  "domain": "...",
  "createdAt": "...",
  "isVideo": true,
  "video": { "hls": "https://v1.pinimg.com/videos/iht/hls/....m3u8", "width": 720, "height": 1280, "durationMs": 14067 },
  "pinner": { "name": "...", "username": "..." },
  "board": { "name": "...", "url": "https://www.pinterest.com/..." }
}
```

`video` is `null` for photos. Search/related/board responses return
`{ items, cursor }`; `/api/home` also returns `page`, `topic`; board returns `board`.

## Speed & reliability

- **Stale-while-revalidate** in-memory cache (600 entries): fresh hits are instant,
  expired hits serve immediately and refresh in the background.
- **Request coalescing**: concurrent identical calls share one upstream request.
- **Retries with backoff** on upstream 429/5xx, per-request timeouts.
- **Gzip** on JSON/static responses ≥1 KB; static files cached in memory.
- **CDN caching headers**: feeds `max-age=60, s-maxage=300, swr=1800`; suggest
  `max-age=600, s-maxage=21600, swr=86400`; HLS segments
  `private, max-age=31536000, immutable`; health `no-store`.
- **Range support** for image/HLS segment streaming; binary download streams
  are piped (not buffered).

## Deploy on Vercel (free Hobby)

Files: `api/[...path].js` (catch-all serverless function wrapping the same
handler, `maxDuration: 60`), `vercel.json`, `lib/core.mjs`, plus static
`index.html`, `app.js`, `hls.min.js`.

1. Import this `pinterest-api` folder as the project root (or run `vercel` from
   inside it).
2. Framework preset: **Other**. No build command, no output directory, no env vars.
3. Deploy. Static UI is served from the CDN; `/api/*` hits the catch-all function.
4. Limits on Hobby: function duration up to 60s (video remux / large downloads fit
   easily; silent video track is ~6–10 MB and takes a few seconds).

`vercel.json` sets `maxDuration: 60` on the function and adds CORS + immutable
cache headers for `/hls.min.js`.

### Notes

- Without `ffmpeg` on the server, downloaded videos are the complete video track
  (no audio). On Vercel's Node runtime, `ffmpeg` is not installed — use the HLS
  viewer for sound, or install ffmpeg locally for audio-track remuxed downloads.
- Upstream Pinterest latency varies (occasionally several seconds for a page);
  the app prefetches pages 350ms after render and shares in-flight requests so
  scrolling stays ahead of the network.
- If you edit `app.js`/`index.html` while `server.mjs` runs, restart it — static
  files under 2 MB are cached in memory after first read (dev Cache-Control is
  `no-cache` for HTML/JS).

## Use from any terminal / AI agent

All endpoints return JSON (except binary streams) and send
`Access-Control-Allow-Origin: *`, so a terminal tool, script, or AI agent can
call them directly once deployed. Replace `<base>` with your Vercel URL
(e.g. `https://ennvo-api.vercel.app`).

```bash
# 1) discover endpoints
curl -s "<base>/api"

# 2) search photos + videos
curl -s "<base>/api/search?q=coffee%20aesthetic&limit=5"
curl -s "<base>/api/search?q=aesthetic%20video&media=video&limit=5"

# 3) suggestions / related / board
curl -s "<base>/api/suggest?q=aesth"
curl -s "<base>/api/related?q=coffee%20aesthetic&limit=6"
curl -s "<base>/api/board?url=nasa/humans-in-space&limit=6"

# 4) download a photo (use the image/medium URL from any item)
curl -L -o pin.jpg "<base>/api/download?url=<url-encoded image url>&name=pin"

# 5) download a video as MP4 (use video.hls from a video item)
curl -L -o video.mp4 "<base>/api/video?url=<url-encoded master m3u8>&name=video"
```

Tips for agents: `image`, `medium`, `small`, `thumbnail` are all direct
`i.pinimg.com` URLs — you can also fetch them without the proxy. Use
`/api/download` when you need an `attachment` filename, and `/api/video` for a
playable MP4 file. `cursor` values are opaque tokens: pass the `cursor` from the
last page back to get the next page; stop when `cursor` is `null`.

## Files

```
pinterest-api/
  index.html          UI markup + CSS (inline)
  app.js              Frontend logic (ES2020, zero deps)
  hls.min.js          Vendored hls.js 1.5.20
  server.mjs          Local Node static + API server (port 8787)
  lib/core.mjs        Shared API handler + cache + static helper
  api/[...path].js    Vercel catch-all serverless function (/api/*)
  api/index.js        Vercel function for bare /api
  vercel.json         Vercel config (maxDuration, headers)
  package.json        ESM package (no dependencies)
```
