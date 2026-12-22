// Pinora core — shared request handler for local Node server and Vercel functions.
// Zero dependencies. Node 18+ (global fetch, AbortSignal.timeout).

import { stat, unlink } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { gzipSync } from "node:zlib";
import path from "node:path";
import os from "node:os";

const BASE = "https://www.pinterest.com";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const DEFAULT_LIMIT = 24;
const MAX_LIMIT = 50;
const BOARD_PAGE_SIZE = 25;
const UPSTREAM_TIMEOUT_MS = 12000;

export const HAS_FFMPEG = (() => {
  if (process.env.VERCEL) return false;
  try {
    const r = spawnSync("ffmpeg", ["-version"], { stdio: "ignore", timeout: 4000, windowsHide: true });
    return r.status === 0;
  } catch {
    return false;
  }
})();

// CDN caching headers. On Vercel these make feeds answer from the edge.
const CACHE_FEED = { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=1800" };
const CACHE_SUGGEST = { "Cache-Control": "public, max-age=600, s-maxage=21600, stale-while-revalidate=86400" };
const CACHE_NONE = { "Cache-Control": "no-store" };

// ---------------------------------------------------------------- topics & keywords

const HOME_TOPICS = [
  "aesthetic wallpaper",
  "home decor ideas",
  "travel photography",
  "fashion outfit inspo",
  "food aesthetic",
  "nature photography",
  "digital art illustration",
  "coffee aesthetic",
  "street style",
  "interior design",
  "space photography",
  "vintage aesthetic",
  "minimalist design",
  "plants garden",
  "cars aesthetic",
  "anime art",
  "wedding inspiration",
  "fitness motivation",
  "books reading aesthetic",
  "sunset photography",
  "handmade crafts",
  "cute pets",
  "architecture photography",
  "painting ideas",
  "aesthetic video",
  "cute cat videos",
  "travel video",
  "diy crafts video",
];

const TRENDING = [
  "aesthetic wallpaper",
  "home decor ideas",
  "outfit inspo",
  "aesthetic video",
  "coffee aesthetic",
  "travel photography",
  "nature wallpaper",
  "pink aesthetic",
  "anime art",
  "cute cats",
  "food aesthetic",
  "minimalist design",
  "street style",
  "digital art",
  "space wallpaper",
  "vintage aesthetic",
];

// Curated keyword universe. Used for instant prefix suggestions + around Pinterest guides.
const SUGGEST_SEEDS = [
  "aesthetic wallpaper", "aesthetic video", "aesthetic outfits", "aesthetic room decor",
  "anime art", "anime wallpaper", "architecture photography", "art inspiration",
  "bathroom decor", "beach aesthetic", "bedroom ideas", "birthday cake ideas",
  "black aesthetic", "blue aesthetic", "books aesthetic", "breakfast ideas",
  "car interior", "cars aesthetic", "christmas decor", "coffee aesthetic",
  "cottagecore aesthetic", "cute animals", "cute cats", "cute dogs",
  "dark aesthetic", "desserts", "digital art illustration", "dinner recipes",
  "diy crafts", "diy home decor", "engagement rings", "fairy lights aesthetic",
  "fashion outfit inspo", "fitness motivation", "fitness workout", "flower wallpaper",
  "food aesthetic", "food ideas", "galaxy wallpaper", "garden design",
  "green aesthetic", "hairstyles", "handbags", "handmade crafts",
  "healthy food ideas", "home decor ideas", "illustration art", "indoor plants",
  "interior design", "iphone wallpaper", "jewelry", "kittens",
  "kitchen design", "living room decor", "makeup ideas", "meditation",
  "minimalist design", "mood board", "moon aesthetic", "mountain wallpaper",
  "nail art", "nature photography", "nature wallpaper", "outfit ideas",
  "painting ideas", "phone wallpaper", "photography inspiration", "pink aesthetic",
  "planet wallpaper", "plants garden", "portrait photography", "puppies",
  "quotes aesthetic", "retro aesthetic", "running", "sci-fi art",
  "sketchbook", "small apartment decor", "smoothie recipes", "sneakers",
  "space photography", "space wallpaper", "starry night", "street style",
  "streetwear", "summer outfits", "sunset photography", "tattoos",
  "travel photography", "travel video", "typography", "van life",
  "vintage aesthetic", "watercolor art", "wedding dresses", "wedding inspiration",
  "winter outfits", "y2k aesthetic", "yoga", "cute cat videos",
];

// ---------------------------------------------------------------- cache

const store = new Map(); // key -> { value, freshUntil, staleUntil }
const inflight = new Map();
const MAX_CACHE_ENTRIES = 1000;

class UpstreamError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

function lruSet(key, entry) {
  if (store.has(key)) store.delete(key);
  else if (store.size >= MAX_CACHE_ENTRIES) store.delete(store.keys().next().value);
  store.set(key, entry);
}

function lruGet(key) {
  const hit = store.get(key);
  if (!hit) return undefined;
  // Touch entry so eviction is true LRU rather than FIFO.
  store.delete(key);
  store.set(key, hit);
  return hit;
}

function refreshKey(key, ttlMs, staleMs, loader, fallbackHit) {
  if (inflight.has(key)) return inflight.get(key);
  const job = (async () => {
    try {
      const value = await loader();
      if (value === null || value === undefined) throw new UpstreamError("Empty upstream response", 502);
      lruSet(key, { value, freshUntil: Date.now() + ttlMs, staleUntil: Date.now() + ttlMs + staleMs });
      return value;
    } catch (err) {
      const stale = fallbackHit || store.get(key);
      if (stale && stale.staleUntil > Date.now()) return stale.value;
      throw err;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, job);
  return job;
}

function cached(key, ttlMs, staleMs, loader, meta = null) {
  const hit = lruGet(key);
  const now = Date.now();
  if (hit && hit.freshUntil > now) {
    if (meta) meta.cache = "HIT";
    return Promise.resolve(hit.value);
  }
  if (hit && hit.staleUntil > now) {
    if (meta) meta.cache = "STALE";
    refreshKey(key, ttlMs, staleMs, loader, hit).catch(() => {});
    return Promise.resolve(hit.value);
  }
  if (meta) meta.cache = "MISS";
  return refreshKey(key, ttlMs, staleMs, loader, hit);
}

function isFresh(key) {
  const hit = store.get(key);
  return Boolean(hit && hit.freshUntil > Date.now());
}

function warm(key, ttlMs, staleMs, loader) {
  if (isFresh(key) || inflight.has(key)) return;
  setImmediate(() => {
    refreshKey(key, ttlMs, staleMs, loader, store.get(key)).catch(() => {});
  });
}

// ---------------------------------------------------------------- upstream

function resourceHeaders(sourceUrl, handler) {
  return {
    "User-Agent": UA,
    Accept: "application/json",
    "Accept-Language": "en-US,en;q=0.9",
    "X-Requested-With": "XMLHttpRequest",
    "X-Pinterest-AppState": "active",
    "X-Pinterest-Source-Url": sourceUrl,
    "X-Pinterest-PWS-Handler": handler,
    Referer: `${BASE}${sourceUrl}`,
  };
}

async function resourceGet(name, options, { sourceUrl, handler }) {
  const data = JSON.stringify({ options, context: {} });
  const url =
    `${BASE}/resource/${name}/get/?source_url=${encodeURIComponent(sourceUrl)}` +
    `&data=${encodeURIComponent(data)}`;

  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: resourceHeaders(sourceUrl, handler),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
      if (res.status === 429 || res.status >= 500) {
        lastError = new UpstreamError(`Pinterest returned ${res.status}`, 502);
        const jitter = Math.floor(Math.random() * 140);
        await new Promise((r) => setTimeout(r, 240 * (attempt + 1) + jitter));
        continue;
      }
      if (!res.ok) throw new UpstreamError(`Pinterest returned ${res.status}`, res.status === 404 ? 404 : 502);
      const json = await res.json();
      const body = json.resource_response || json;
      if (body.status && body.status !== "success") {
        const msg = typeof body.message === "string" ? body.message : "Pinterest resource error";
        throw new UpstreamError(msg, body.http_status === 404 ? 404 : 502);
      }
      return body;
    } catch (err) {
      lastError = err;
      if (err instanceof UpstreamError && err.status === 404) throw err;
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 180 * (attempt + 1)));
      }
    }
  }
  if (lastError instanceof UpstreamError) throw lastError;
  throw new UpstreamError("Pinterest request failed or timed out", 504);
}

// ---------------------------------------------------------------- normalization

const SIZE_ORDER = ["orig", "1200x", "736x", "564x", "474x", "600x", "400x300", "236x", "237x", "170x"];

function pickImage(images, preferred) {
  if (!images) return null;
  for (const key of preferred) {
    const img = images[key];
    if (img && img.url) return img;
  }
  return null;
}

function pickVideo(pin) {
  const list = pin.videos && pin.videos.video_list;
  if (!list || typeof list !== "object") return null;
  const keys = Object.keys(list);
  const key =
    ["V_HLSV4", "V_HLSV3_MOBILE"].find((k) => list[k] && list[k].url) ||
    keys.find((k) => /^V_HLS/i.test(k) && !/AV1/i.test(k) && list[k] && list[k].url) ||
    keys.find((k) => list[k] && list[k].url && /\.m3u8/i.test(list[k].url));
  if (!key) return null;
  const v = list[key];
  return {
    hls: v.url,
    width: v.width || null,
    height: v.height || null,
    durationMs: v.duration || null,
  };
}

function normalizePin(pin) {
  if (!pin || !pin.images) return null;
  const best = pickImage(pin.images, SIZE_ORDER) || Object.values(pin.images).find((i) => i && i.url) || null;
  if (!best) return null;
  const medium = pickImage(pin.images, ["736x", "564x", "474x", "600x", "400x300"]) || best;
  const small = pickImage(pin.images, ["474x", "600x", "400x300"]) || medium;
  const thumb = pickImage(pin.images, ["236x", "237x", "474x"]) || small;
  const rawTitle =
    pin.title ||
    pin.grid_title ||
    pin.auto_alt_text ||
    pin.seo_alt_text ||
    (pin.rich_summary && pin.rich_summary.display_description) ||
    "";
  const pinner = pin.pinner || null;
  const board = pin.board || null;
  const video = pickVideo(pin);

  return {
    id: pin.id,
    title: typeof rawTitle === "string" ? rawTitle.slice(0, 300) : "",
    description: typeof pin.description === "string" ? pin.description.trim().slice(0, 1200) : "",
    image: best.url,
    medium: medium.url,
    small: small.url,
    thumbnail: thumb.url,
    width: best.width || medium.width || null,
    height: best.height || medium.height || null,
    dominantColor: pin.dominant_color || null,
    pinUrl: `${BASE}/pin/${pin.id}/`,
    sourceUrl: pin.link || null,
    domain: pin.domain || null,
    createdAt: pin.created_at || null,
    isVideo: Boolean(video),
    video,
    pinner: pinner ? { name: pinner.full_name || pinner.username || "", username: pinner.username || "" } : null,
    board: board ? { name: board.name || "", url: board.url ? `${BASE}${board.url}` : null } : null,
  };
}

function clampLimit(raw, fallback = DEFAULT_LIMIT) {
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_LIMIT, Math.max(1, n));
}

function collectPins(results, limit) {
  const seen = new Set();
  const items = [];
  for (const r of results) {
    if (!r || r.type !== "pin" || !r.images || seen.has(r.id)) continue;
    const p = normalizePin(r);
    if (!p) continue;
    seen.add(r.id);
    items.push(p);
    if (items.length >= limit) break;
  }
  return items;
}

// ---------------------------------------------------------------- search

async function fetchSearchBatch(query, cursor, limit) {
  const sourceUrl = `/search/pins/?q=${encodeURIComponent(query)}`;
  const body = await resourceGet(
    "BaseSearchResource",
    { query, scope: "pins", bookmarks: [cursor || ""] },
    { sourceUrl, handler: "www/search/[scope].js" },
  );
  const items = collectPins((body.data && body.data.results) || [], limit);
  const next = body.bookmark && body.bookmark !== "-end-" && items.length > 0 ? body.bookmark : null;
  return { items, cursor: next };
}

const SEARCH_CACHE = { ttlMs: 10 * 60 * 1000, staleMs: 30 * 60 * 1000 };

function searchKey(query, limit, cursor, media) {
  return `search:${media || "all"}:${query.toLowerCase()}:${limit}:${cursor || ""}`;
}

async function fetchSearchFiltered(query, cursor, limit, media) {
  if (media !== "video" && media !== "photo") {
    const batch = await fetchSearchBatch(query, cursor, limit);
    return { ...batch, count: batch.items.length, hasMore: Boolean(batch.cursor) };
  }
  const wantVideo = media === "video";
  const seen = new Set();
  const items = [];
  let next = cursor || "";
  let pages = 0;
  const maxPages = wantVideo ? 4 : 2;
  while (items.length < limit && pages < maxPages) {
    const batch = await fetchSearchBatch(query, next, MAX_LIMIT);
    pages++;
    for (const p of batch.items) {
      if (wantVideo ? !p.isVideo : p.isVideo) continue;
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      items.push(p);
      if (items.length >= limit) break;
    }
    next = batch.cursor || null;
    if (!next) break;
  }
  const sliced = items.slice(0, limit);
  return { items: sliced, cursor: next || null, count: sliced.length, hasMore: Boolean(next) };
}

function searchPage(query, limit, cursor, media, allowWarm = true, meta = null) {
  const key = searchKey(query, limit, cursor, media);
  const loader = () => fetchSearchFiltered(query, cursor, limit, media);
  const result = cached(key, SEARCH_CACHE.ttlMs, SEARCH_CACHE.staleMs, loader, meta);
  if (allowWarm && media === "all") {
    result.then((page) => {
      if (!page.cursor) return;
      const nextKey = searchKey(query, limit, page.cursor, media);
      warm(nextKey, SEARCH_CACHE.ttlMs, SEARCH_CACHE.staleMs, () =>
        fetchSearchFiltered(query, page.cursor, limit, media),
      );
    }).catch(() => {});
  }
  return result;
}

// ---------------------------------------------------------------- single pin

const PIN_CACHE = { ttlMs: 30 * 60 * 1000, staleMs: 6 * 60 * 60 * 1000 };

function pinById(id, meta = null) {
  const clean = String(id || "").trim();
  const key = `pin:${clean}`;
  return cached(key, PIN_CACHE.ttlMs, PIN_CACHE.staleMs, async () => {
    const sourceUrl = `/pin/${encodeURIComponent(clean)}/`;
    const body = await resourceGet(
      "PinResource",
      { id: clean, field_set_key: "detailed", fetch_visual_search_objects: false },
      { sourceUrl, handler: "www/pin/[id].js" },
    );
    const pin = normalizePin(body.data);
    if (!pin) throw new UpstreamError("Pin not found", 404);
    return { pin };
  }, meta);
}

// ---------------------------------------------------------------- suggestions

const SUGGEST_CACHE = { ttlMs: 6 * 60 * 60 * 1000, staleMs: 24 * 60 * 60 * 1000 };

async function fetchGuideSuggestions(query) {
  const sourceUrl = `/search/pins/?q=${encodeURIComponent(query)}`;
  const body = await resourceGet(
    "BaseSearchResource",
    { query, scope: "pins", bookmarks: [""] },
    { sourceUrl, handler: "www/search/[scope].js" },
  );
  const guides = (body.data && body.data.rankedGuides) || [];
  const out = [];
  for (const g of guides) {
    const text = String(g.term || "").trim();
    if (!text) continue;
    out.push({
      text: text.slice(0, 80),
      label: String(g.display || "").slice(0, 40),
      image: typeof g.image_medium_url === "string" ? g.image_medium_url : null,
      color: typeof g.dominant_color === "string" ? g.dominant_color : null,
      source: "pinterest",
    });
  }
  return out;
}

function curatedSuggestion(text, source = "curated") {
  return { text, label: "", image: null, color: null, source };
}

async function getSuggestions(rawQ, rawLimit) {
  const q = String(rawQ || "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 80);
  const limit = Math.min(12, Math.max(1, Number.parseInt(rawLimit, 10) || 9));

  if (!q) {
    return {
      query: "",
      suggestions: TRENDING.slice(0, limit).map((t) => curatedSuggestion(t, "trending")),
      trending: TRENDING,
    };
  }

  const prefix = SUGGEST_SEEDS.filter((s) => s.startsWith(q));
  const local = prefix.slice(0, 5).map((t) => curatedSuggestion(t));
  if (q.length < 2) return { query: q, suggestions: local.slice(0, limit), trending: TRENDING };

  let guides = [];
  try {
    guides = await cached(`suggest:${q}`, SUGGEST_CACHE.ttlMs, SUGGEST_CACHE.staleMs, () =>
      fetchGuideSuggestions(q),
    );
  } catch {
    guides = [];
  }

  const out = [];
  const seen = new Set();
  const push = (s) => {
    const k = s.text.toLowerCase();
    if (!k || seen.has(k)) return;
    seen.add(k);
    out.push(s);
  };

  local.forEach(push);
  guides.filter((g) => g.text.toLowerCase().startsWith(q)).forEach(push);
  guides.filter((g) => !g.text.toLowerCase().startsWith(q)).forEach(push);
  if (out.length < limit) {
    SUGGEST_SEEDS.filter((s) => s.includes(q) && !s.startsWith(q))
      .slice(0, limit - out.length)
      .map((t) => curatedSuggestion(t))
      .forEach(push);
  }

  return { query: q, suggestions: out.slice(0, limit), trending: TRENDING };
}

// ---------------------------------------------------------------- related

function relatedPage(query, exclude, limit) {
  const q = query.trim().slice(0, 120);
  const key = `related:${q.toLowerCase()}:${exclude || ""}:${limit}`;
  return cached(key, SEARCH_CACHE.ttlMs, SEARCH_CACHE.staleMs, async () => {
    const first = await fetchSearchBatch(q, "", MAX_LIMIT);
    const items = first.items.filter((p) => p.id !== exclude);
    if (items.length < Math.min(limit, 10) && first.cursor) {
      try {
        const second = await fetchSearchBatch(q, first.cursor, MAX_LIMIT);
        const seen = new Set(items.map((p) => p.id));
        for (const p of second.items) {
          if (p.id === exclude || seen.has(p.id)) continue;
          seen.add(p.id);
          items.push(p);
        }
      } catch {
        // first page is enough
      }
    }
    return { query: q, items: items.slice(0, limit) };
  });
}

// ---------------------------------------------------------------- board

const RESERVED_PATHS = new Set([
  "pin", "search", "ideas", "discover", "today", "explore", "settings",
  "notifications", "messages", "homefeed", "resource", "_", "business", "login",
]);

function parseBoardRef({ url, user, board }) {
  if (user && board) return { username: user.trim(), slug: board.trim() };
  if (!url) return null;
  let pathname = url.trim();
  try {
    pathname = new URL(pathname).pathname;
  } catch {
    // treat as "user/board" path
  }
  const parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  if (parts.length < 2) return null;
  const [username, slug] = parts;
  if (RESERVED_PATHS.has(username.toLowerCase())) return null;
  return { username, slug };
}

const BOARD_ID_CACHE = { ttlMs: 24 * 60 * 60 * 1000, staleMs: 7 * 24 * 60 * 60 * 1000 };

async function resolveBoardId({ username, slug }) {
  const key = `board-id:${username}/${slug}`.toLowerCase();
  return cached(key, BOARD_ID_CACHE.ttlMs, BOARD_ID_CACHE.staleMs, async () => {
    const sourceUrl = `/${encodeURIComponent(username)}/${encodeURIComponent(slug)}/`;
    try {
      const body = await resourceGet(
        "BoardResource",
        { field_set_key: "profile_grid_item", is_mobile_fork: true, slug, username },
        { sourceUrl, handler: "www/ideas.js" },
      );
      const board = body.data;
      if (!board || !board.id) throw new UpstreamError("Board not found", 404);
      return {
        id: String(board.id),
        name: board.name || slug,
        username,
        slug,
        pinCount: board.pin_count ?? null,
      };
    } catch (err) {
      if (err instanceof UpstreamError && (err.status === 404 || /not found|failure/i.test(err.message))) {
        throw new UpstreamError(`Board not found: ${username}/${slug}`, 404);
      }
      throw err;
    }
  });
}

async function fetchBoardBatch(ref, cursor, limit) {
  const info = await resolveBoardId(ref);
  const sourceUrl = `/${encodeURIComponent(info.username)}/${encodeURIComponent(info.slug)}/`;
  const options = {
    add_vase: true,
    board_id: info.id,
    field_set_key: "react_grid_pin",
    filter_section_pins: false,
    gated: true,
    is_react: true,
    page_size: BOARD_PAGE_SIZE,
    prepend: false,
    redux_normalize_feed: true,
  };
  if (cursor) options.bookmarks = [cursor];
  const body = await resourceGet("BoardFeedResource", options, { sourceUrl, handler: "www/board/[id].js" });
  const list = Array.isArray(body.data) ? body.data : [];
  const items = collectPins(list, limit);
  const next = body.bookmark && body.bookmark !== "-end-" && items.length > 0 ? body.bookmark : null;
  const board = { name: info.name, username: info.username, slug: info.slug, pinCount: info.pinCount };
  return { board, items, cursor: next };
}

function boardPage(ref, limit, cursor, allowWarm = true) {
  const key = `board:${ref.username}/${ref.slug}:${limit}:${cursor}`.toLowerCase();
  const loader = () => fetchBoardBatch(ref, cursor, limit);
  const result = cached(key, SEARCH_CACHE.ttlMs, SEARCH_CACHE.staleMs, loader);
  if (allowWarm) {
    result.then((page) => {
      if (!page.cursor) return;
      warm(`board:${ref.username}/${ref.slug}:${limit}:${page.cursor}`.toLowerCase(), SEARCH_CACHE.ttlMs, SEARCH_CACHE.staleMs, () =>
        fetchBoardBatch(ref, page.cursor, limit),
      );
    }).catch(() => {});
  }
  return result;
}

// ---------------------------------------------------------------- home

function interleave(lists) {
  const out = [];
  const seen = new Set();
  const max = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < max; i++) {
    for (const list of lists) {
      const p = list[i];
      if (!p || seen.has(p.id)) continue;
      seen.add(p.id);
      out.push(p);
    }
  }
  return out;
}

function homeTopicsForPage(page) {
  const day = Math.floor(Date.now() / 86400000);
  const start = ((day % HOME_TOPICS.length) + page * 2) % HOME_TOPICS.length;
  return [HOME_TOPICS[start], HOME_TOPICS[(start + 1) % HOME_TOPICS.length]];
}

async function fetchHomePage(page, limit) {
  const [topicA, topicB] = homeTopicsForPage(page);
  const topics = [topicA, topicB];
  const [a, b] = await Promise.all([
    fetchSearchBatch(topicA, "", MAX_LIMIT).catch(() => ({ items: [] })),
    fetchSearchBatch(topicB, "", MAX_LIMIT).catch(() => ({ items: [] })),
  ]);
  let items = interleave([a.items, b.items]);
  if (items.length < limit) {
    const topicC = HOME_TOPICS[(HOME_TOPICS.indexOf(topicB) + 1) % HOME_TOPICS.length];
    topics.push(topicC);
    const c = await fetchSearchBatch(topicC, "", MAX_LIMIT).catch(() => ({ items: [] }));
    items = interleave([items, c.items]);
  }
  if (items.length === 0) throw new UpstreamError("Home feed unavailable", 502);
  const sliced = items.slice(0, limit);
  return { items: sliced, cursor: String(page + 1), page, topics, count: sliced.length, hasMore: true };
}

const HOME_CACHE = { ttlMs: 20 * 60 * 1000, staleMs: 60 * 60 * 1000 };

function homePage(page, limit, allowWarm = true, meta = null) {
  const dayKey = Math.floor(Date.now() / 86400000);
  const key = `home:${dayKey}:${page}:${limit}`;
  const loader = () => fetchHomePage(page, limit);
  const result = cached(key, HOME_CACHE.ttlMs, HOME_CACHE.staleMs, loader, meta);
  if (allowWarm) {
    result.then(() => {
      if (page >= 500) return;
      const nextKey = `home:${dayKey}:${page + 1}:${limit}`;
      warm(nextKey, HOME_CACHE.ttlMs, HOME_CACHE.staleMs, () => fetchHomePage(page + 1, limit));
    }).catch(() => {});
  }
  return result;
}

// ---------------------------------------------------------------- binary proxies

function isPinimgUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && (u.hostname === "pinimg.com" || u.hostname.endsWith(".pinimg.com"));
  } catch {
    return false;
  }
}

function sanitizeName(raw, fallback = "pin") {
  const cleaned = String(raw || "")
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

function extFrom(pinimgUrl, contentType) {
  const byType = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/avif": "avif",
  }[String(contentType || "").split(";")[0].trim().toLowerCase()];
  if (byType) return byType;
  const m = new URL(pinimgUrl).pathname.match(/\.(jpe?g|png|gif|webp|avif)$/i);
  return m ? m[1].toLowerCase().replace("jpeg", "jpg") : "jpg";
}

async function handleImageDownload(req, res, url) {
  const target = url.searchParams.get("url") || "";
  if (!isPinimgUrl(target)) return fail(req, res, 400, "Invalid image url");

  const upstream = await fetch(target, {
    headers: { "User-Agent": UA, Accept: "image/*,*/*" },
    signal: AbortSignal.timeout(20000),
  });
  if (!upstream.ok || !upstream.body) {
    throw new UpstreamError("Image fetch failed", upstream.status === 404 ? 404 : 502);
  }
  const contentType = upstream.headers.get("content-type") || "application/octet-stream";
  const ext = extFrom(target, contentType);
  const name = sanitizeName(url.searchParams.get("name"), "image");

  const headers = {
    "Content-Type": contentType,
    "Content-Disposition": `attachment; filename="${name}.${ext}"`,
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=86400",
  };
  const len = upstream.headers.get("content-length");
  if (len) headers["Content-Length"] = len;
  res.writeHead(200, headers);
  await pipeline(Readable.fromWeb(upstream.body), res);
}

function rewritePlaylist(text, baseUrl) {
  const proxy = (uri) => `/api/hls?url=${encodeURIComponent(new URL(uri, baseUrl).href)}`;
  return text
    .split(/\r?\n/)
    .map((line) => {
      const t = line.trim();
      if (!t) return line;
      if (t.startsWith("#")) {
        return line.replace(/URI="([^"]+)"/g, (_m, uri) => `URI="${proxy(uri)}"`);
      }
      return proxy(t);
    })
    .join("\n");
}

async function handleHls(req, res, url) {
  const target = url.searchParams.get("url") || "";
  if (!isPinimgUrl(target)) return fail(req, res, 400, "Invalid stream url");

  const isPlaylistUrl = /\.m3u8(\?|$)/i.test(target);
  const headers = { "User-Agent": UA, Accept: "*/*" };
  if (!isPlaylistUrl) headers.Range = req.headers.range || "bytes=0-";

  let upstream;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      upstream = await fetch(target, { headers, signal: AbortSignal.timeout(25000) });
      if (upstream.ok || upstream.status === 206) break;
      if (upstream.status !== 429 && upstream.status < 500) break;
    } catch {
      if (attempt === 1) throw new UpstreamError("Stream fetch failed", 504);
      continue;
    }
    await new Promise((r) => setTimeout(r, 220));
  }
  if (!upstream || (!upstream.ok && upstream.status !== 206) || !upstream.body) {
    throw new UpstreamError("Stream fetch failed", 502);
  }

  const contentType = upstream.headers.get("content-type") || "";
  const isPlaylist = /mpegurl/i.test(contentType) || isPlaylistUrl;

  if (isPlaylist) {
    const text = await upstream.text();
    const rewritten = rewritePlaylist(text, upstream.url || target);
    const body = Buffer.from(rewritten, "utf8");
    res.writeHead(200, {
      "Content-Type": "application/vnd.apple.mpegurl",
      "Content-Length": body.length,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=60",
    });
    return res.end(body);
  }

  const outHeaders = {
    "Content-Type": contentType || "application/octet-stream",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
    "Cache-Control": "private, max-age=31536000, immutable",
    "Accept-Ranges": upstream.headers.get("accept-ranges") || "bytes",
  };
  const len = upstream.headers.get("content-length");
  const range = upstream.headers.get("content-range");
  if (len) outHeaders["Content-Length"] = len;
  if (range) outHeaders["Content-Range"] = range;

  res.writeHead(upstream.status, outHeaders);
  await pipeline(Readable.fromWeb(upstream.body), res);
}

async function fetchPlaylistText(target) {
  const res = await fetch(target, {
    headers: { "User-Agent": UA, Accept: "*/*" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new UpstreamError("Playlist fetch failed", 502);
  return res.text();
}

// Returns the highest-bandwidth variant's single-file video track (.cmfv) URL.
async function resolveVideoTrackUrl(masterUrl) {
  const master = await fetchPlaylistText(masterUrl);
  const lines = master.split(/\r?\n/);
  const variants = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith("#EXT-X-STREAM-INF:")) continue;
    const bw = Number((line.match(/BANDWIDTH=(\d+)/) || [])[1] || 0);
    const uri = (lines[i + 1] || "").trim();
    if (uri && !uri.startsWith("#")) variants.push({ bw, uri });
  }
  let variantUrl = masterUrl;
  let variantText = master;
  if (variants.length) {
    variants.sort((a, b) => b.bw - a.bw);
    variantUrl = new URL(variants[0].uri, masterUrl).href;
    variantText = await fetchPlaylistText(variantUrl);
  }
  const mapMatch = variantText.match(/#EXT-X-MAP:URI="([^"]+)"/);
  if (!mapMatch) throw new UpstreamError("Unsupported video layout", 502);
  return new URL(mapMatch[1], variantUrl).href;
}

function streamFfmpegDownload(masterUrl, outPath) {
  return new Promise((resolve, reject) => {
    const args = [
      "-hide_banner", "-loglevel", "error", "-y",
      "-user_agent", UA,
      "-protocol_whitelist", "file,http,https,tcp,tls,crypto",
      "-i", masterUrl,
      "-c", "copy",
      "-movflags", "+faststart",
      "-f", "mp4",
      outPath,
    ];
    const child = spawn("ffmpeg", args, { windowsHide: true });
    let stderr = "";
    child.stderr.on("data", (d) => {
      if (stderr.length < 2000) stderr += d.toString();
    });
    const timer = setTimeout(() => child.kill("SIGKILL"), 120000);
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new UpstreamError(`ffmpeg exited ${code}: ${stderr.slice(0, 160)}`, 502));
    });
  });
}

async function handleVideoDownload(req, res, url) {
  const masterUrl = url.searchParams.get("url") || "";
  if (!isPinimgUrl(masterUrl) || !/\.m3u8(\?|$)/i.test(masterUrl)) {
    return fail(req, res, 400, "Invalid video url");
  }
  const name = sanitizeName(url.searchParams.get("name"), "video");
  const forceSilent = url.searchParams.get("silent") === "1";

  if (HAS_FFMPEG && !forceSilent) {
    const tmp = path.join(os.tmpdir(), `pinora-${Date.now()}-${Math.random().toString(36).slice(2)}.mp4`);
    const cleanup = () => unlink(tmp).catch(() => {});
    try {
      await streamFfmpegDownload(masterUrl, tmp);
      const info = await stat(tmp);
      res.writeHead(200, {
        "Content-Type": "video/mp4",
        "Content-Length": info.size,
        "Content-Disposition": `attachment; filename="${name}.mp4"`,
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=3600",
      });
      res.on("close", cleanup);
      await pipeline(createReadStream(tmp), res);
      cleanup();
      return;
    } catch (err) {
      cleanup();
      console.warn("[video] ffmpeg remux failed, falling back to video track:", err.message);
      if (res.headersSent) return;
    }
  }

  const trackUrl = await resolveVideoTrackUrl(masterUrl);
  const upstream = await fetch(trackUrl, {
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(25000),
  });
  if (!upstream.ok || !upstream.body) throw new UpstreamError("Video track fetch failed", 502);

  const headers = {
    "Content-Type": "video/mp4",
    "Content-Disposition": `attachment; filename="${name}.mp4"`,
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=3600",
  };
  const len = upstream.headers.get("content-length");
  if (len) headers["Content-Length"] = len;
  res.writeHead(200, headers);
  await pipeline(Readable.fromWeb(upstream.body), res);
}

// ---------------------------------------------------------------- http helpers

const STATIC_CACHE = new Map();

export function sendBuffer(req, res, status, bodyIn, contentType, extraHeaders = {}) {
  const headers = {
    "Content-Type": contentType,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Range",
    "Access-Control-Expose-Headers": "X-Cache, X-Response-Time",
    ...extraHeaders,
  };
  let body = bodyIn;
  if (body.length >= 1024) {
    const accept = String(req.headers["accept-encoding"] || "");
    if (/\bgzip\b/.test(accept)) {
      body = gzipSync(body);
      headers["Content-Encoding"] = "gzip";
      headers["Vary"] = "Accept-Encoding";
    }
  }
  headers["Content-Length"] = body.length;
  res.writeHead(status, headers);
  res.end(body);
}

function sendJson(req, res, status, payload, extraHeaders = {}) {
  sendBuffer(req, res, status, Buffer.from(JSON.stringify(payload), "utf8"), "application/json; charset=utf-8", extraHeaders);
}

function fail(req, res, status, message) {
  if (res.headersSent) {
    res.end();
    return;
  }
  sendJson(req, res, status, { error: { status, message } }, CACHE_NONE);
}

export async function serveStatic(req, res, filePath, contentType, cacheControl) {
  const cachedFile = STATIC_CACHE.get(filePath);
  if (cachedFile) return sendBuffer(req, res, 200, cachedFile, contentType, { "Cache-Control": cacheControl });
  const { readFile } = await import("node:fs/promises");
  try {
    const buffer = await readFile(filePath);
    if (buffer.length < 2 * 1024 * 1024) STATIC_CACHE.set(filePath, buffer);
    return sendBuffer(req, res, 200, buffer, contentType, { "Cache-Control": cacheControl });
  } catch {
    return fail(req, res, 404, "Not found");
  }
}

// ---------------------------------------------------------------- router

const ENDPOINTS = {
  service: "ennvo-lab",
  name: "Ennvo Lab",
  version: 3,
  endpoints: [
    "GET /api/home?limit=28&cursor=0",
    "GET /api/search?q=cats&limit=24&cursor=&media=all|photo|video",
    "GET /api/suggest?q=aesth&limit=9",
    "GET /api/trending",
    "GET /api/pin?id=<pin id>",
    "GET /api/related?q=coffee%20aesthetic&exclude=<pin id>&limit=12",
    "GET /api/board?url=<board url>&limit=25&cursor=",
    "GET /api/download?url=<pinimg image url>&name=<name>",
    "GET /api/hls?url=<m3u8 or segment url>",
    "GET /api/video?url=<master m3u8>&name=<name>&silent=1",
    "GET /api/health",
  ],
};

function timingHeaders(startedAt, meta) {
  const out = { "X-Response-Time": `${Math.max(0, Date.now() - startedAt)}ms` };
  if (meta && meta.cache) out["X-Cache"] = meta.cache;
  return out;
}

export async function handleApi(req, res) {
  const startedAt = Date.now();
  const meta = { cache: "" };
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Range",
        "Access-Control-Max-Age": "86400",
      });
      return res.end();
    }
    if (req.method !== "GET" && req.method !== "HEAD") return fail(req, res, 405, "Method not allowed");

    const route = url.pathname.replace(/\/+$/, "");

    if (route === "/api" || route === "/api/") {
      return sendJson(req, res, 200, ENDPOINTS, { ...CACHE_NONE, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/health") {
      return sendJson(req, res, 200, {
        ok: true,
        service: "ennvo-lab",
        name: "Ennvo Lab",
        version: 3,
        ffmpeg: HAS_FFMPEG,
        cacheEntries: store.size,
        time: new Date().toISOString(),
      }, { "Cache-Control": "no-store", ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/trending") {
      return sendJson(req, res, 200, {
        trending: TRENDING,
        topics: HOME_TOPICS,
        count: TRENDING.length,
      }, { ...CACHE_SUGGEST, ...timingHeaders(startedAt, { cache: "HIT" }) });
    }

    if (route === "/api/home") {
      const limit = clampLimit(url.searchParams.get("limit"), 28);
      const pageRaw = Number.parseInt(url.searchParams.get("cursor") || "0", 10);
      const page = Number.isFinite(pageRaw) && pageRaw >= 0 && pageRaw < 10000 ? pageRaw : 0;
      const result = await homePage(page, limit, true, meta);
      return sendJson(req, res, 200, result, { ...CACHE_FEED, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/search") {
      const q = (url.searchParams.get("q") || "").trim();
      if (!q) return fail(req, res, 400, "Missing query param: q");
      if (q.length > 120) return fail(req, res, 400, "Query too long (max 120)");
      const limit = clampLimit(url.searchParams.get("limit"));
      const cursor = url.searchParams.get("cursor") || "";
      const rawMedia = (url.searchParams.get("media") || "").toLowerCase();
      const media = rawMedia === "video" || rawMedia === "photo" ? rawMedia : "all";
      const result = await searchPage(q, limit, cursor, media, true, meta);
      return sendJson(req, res, 200, { ...result, query: q, media }, { ...CACHE_FEED, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/pin") {
      const id = (url.searchParams.get("id") || "").trim();
      if (!/^[a-zA-Z0-9_-]{3,40}$/.test(id)) return fail(req, res, 400, "Pass a valid ?id=<pin id>");
      const result = await pinById(id, meta);
      return sendJson(req, res, 200, result, { ...CACHE_FEED, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/suggest") {
      const result = await getSuggestions(url.searchParams.get("q"), url.searchParams.get("limit"));
      return sendJson(req, res, 200, result, { ...CACHE_SUGGEST, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/related") {
      const q = (url.searchParams.get("q") || "").trim();
      if (!q) return fail(req, res, 400, "Missing query param: q");
      if (q.length > 120) return fail(req, res, 400, "Query too long (max 120)");
      const exclude = url.searchParams.get("exclude") || "";
      const limit = clampLimit(url.searchParams.get("limit"), 12);
      const result = await relatedPage(q, exclude, limit);
      return sendJson(req, res, 200, { ...result, count: result.items.length }, { ...CACHE_FEED, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/board") {
      const ref = parseBoardRef({
        url: url.searchParams.get("url"),
        user: url.searchParams.get("user"),
        board: url.searchParams.get("board"),
      });
      if (!ref) return fail(req, res, 400, "Pass ?url=<board url> or ?user=<username>&board=<slug>");
      const limit = clampLimit(url.searchParams.get("limit"), BOARD_PAGE_SIZE);
      const cursor = url.searchParams.get("cursor") || "";
      const result = await boardPage(ref, limit, cursor);
      return sendJson(req, res, 200, { ...result, count: result.items.length, hasMore: Boolean(result.cursor) }, { ...CACHE_FEED, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/download") return handleImageDownload(req, res, url);
    if (route === "/api/hls") return handleHls(req, res, url);
    if (route === "/api/video") return handleVideoDownload(req, res, url);

    return fail(req, res, 404, "Unknown endpoint");
  } catch (err) {
    if (err instanceof UpstreamError) return fail(req, res, err.status, err.message);
    if (err && (err.name === "AbortError" || err.name === "TimeoutError")) {
      return fail(req, res, 504, "Upstream timed out");
    }
    if (err && err.code === "ERR_STREAM_PREMATURE_CLOSE") return;
    console.error("[pinora]", err);
    if (!res.headersSent) fail(req, res, 500, "Internal server error");
    else res.end();
  }
}
