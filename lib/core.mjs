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
const UPSTREAM_TIMEOUT_MS = 8000;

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

const COUNTRY_CONFIG = {
  BD: {
    code: "BD",
    name: "Bangladesh",
    lang: "en-BD,en-US;q=0.9,bn-BD;q=0.8,bn;q=0.7",
    topics: [
      "happy birthday poster design",
      "graphic design poster typography",
      "gemini ai photo editing prompt",
      "bengali girl saree aesthetic",
      "social media poster design",
      "cinematic portrait edit",
      "music player overlay aesthetic",
      "polaroid flower photo frame png",
      "rich fonts poster design",
      "surreal aesthetic art",
      "dark flower macro photography",
      "photo manipulation poster",
      "indian girl portrait aesthetic",
      "motion blur portrait edit",
      "bgmi gaming thumbnail aesthetic",
      "football poster edit",
      "cricket edit wallpaper",
      "islamic aesthetic calligraphy",
      "jdm car night edit video",
      "cinematic video edit",
      "rain aesthetic video",
      "dreamy sunset sky aesthetic",
      "bangladesh aesthetic photography",
      "anime art aesthetic",
      "streetwear outfit men",
      "logo design inspiration",
      "aesthetic status video",
      "sad aesthetic poetry",
    ],
  },
  IN: {
    code: "IN",
    name: "India",
    lang: "en-IN,hi;q=0.9,en-US;q=0.8,en;q=0.7",
    topics: [
      "happy birthday poster design",
      "gemini ai photo editing prompt",
      "graphic design poster typography",
      "indian girl saree aesthetic",
      "music player overlay aesthetic",
      "social media carousel design",
      "rich fonts poster design",
      "photo manipulation art",
      "bgmi esports poster",
      "cricket edit wallpaper",
      "cinematic portrait edit",
      "floral photo frame aesthetic",
      "surreal aesthetic art",
      "dark flower macro photography",
      "cinematic video edit",
      "rain aesthetic video",
    ],
  },
  PK: {
    code: "PK",
    name: "Pakistan",
    lang: "en-PK,ur;q=0.9,en-US;q=0.8,en;q=0.7",
    topics: [
      "happy birthday poster design",
      "gemini ai photo editing prompt",
      "graphic design poster typography",
      "pakistani aesthetic portrait",
      "music player overlay aesthetic",
      "social media poster design",
      "cricket edit wallpaper",
      "islamic aesthetic calligraphy",
      "cinematic portrait edit",
      "surreal aesthetic art",
      "cars night edit video",
      "rain aesthetic video",
      "mens fashion inspo",
      "urdu poetry aesthetic",
      "dark wallpaper 4k",
      "cinematic video edit",
    ],
  },
  US: {
    code: "US",
    name: "United States",
    lang: "en-US,en;q=0.9",
    topics: HOME_TOPICS_DEFAULT(),
  },
  GB: {
    code: "GB",
    name: "United Kingdom",
    lang: "en-GB,en;q=0.9",
    topics: HOME_TOPICS_DEFAULT(),
  },
  JP: {
    code: "JP",
    name: "Japan",
    lang: "en-JP,en-US;q=0.9,ja-JP;q=0.8,ja;q=0.7",
    topics: [
      "tokyo night aesthetic", "anime art", "japanese interior", "street photography japan",
      "jdm cars aesthetic", "coffee shop tokyo", "aesthetic video", "rainy night city",
      "minimalist design", "digital art illustration", "travel japan video", "fashion lookbook",
    ],
  },
  KR: {
    code: "KR",
    name: "South Korea",
    lang: "en-KR,en-US;q=0.9,ko-KR;q=0.8,ko;q=0.7",
    topics: [
      "korean aesthetic", "seoul cafe aesthetic", "korean fashion outfit", "minimal interior",
      "aesthetic video", "film photography", "street style korea", "soft wallpaper",
      "digital illustration", "sunset sky", "cute cat videos", "desk setup aesthetic",
    ],
  },
  GLOBAL: {
    code: "GLOBAL",
    name: "Global",
    lang: "en-US,en;q=0.9",
    topics: HOME_TOPICS_DEFAULT(),
  },
};

function HOME_TOPICS_DEFAULT() {
  return [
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
}

const HOME_TOPICS = HOME_TOPICS_DEFAULT();

function resolveCountry(explicit, req) {
  const clean = String(explicit || "").trim().toUpperCase();
  if (clean && COUNTRY_CONFIG[clean]) return COUNTRY_CONFIG[clean];
  if (req && req.headers) {
    const h = String(
      req.headers["x-vercel-ip-country"] ||
      req.headers["cf-ipcountry"] ||
      req.headers["x-country"] ||
      "",
    ).trim().toUpperCase();
    if (h && COUNTRY_CONFIG[h]) return COUNTRY_CONFIG[h];
    const al = String(req.headers["accept-language"] || "").toLowerCase();
    if (al.includes("bn")) return COUNTRY_CONFIG.BD;
    if (al.includes("hi")) return COUNTRY_CONFIG.IN;
    if (al.includes("ur")) return COUNTRY_CONFIG.PK;
    if (al.includes("ja")) return COUNTRY_CONFIG.JP;
    if (al.includes("ko")) return COUNTRY_CONFIG.KR;
  }
  return COUNTRY_CONFIG.GLOBAL;
}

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
const MAX_CACHE_ENTRIES = 800;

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

function resourceHeaders(sourceUrl, handler, lang = "en-US,en;q=0.9") {
  return {
    "User-Agent": UA,
    Accept: "application/json",
    "Accept-Language": lang,
    "X-Requested-With": "XMLHttpRequest",
    "X-Pinterest-AppState": "active",
    "X-Pinterest-Source-Url": sourceUrl,
    "X-Pinterest-PWS-Handler": handler,
    Referer: `${BASE}${sourceUrl}`,
  };
}

async function resourceGet(name, options, { sourceUrl, handler, lang }) {
  const data = JSON.stringify({ options, context: {} });
  const url =
    `${BASE}/resource/${name}/get/?source_url=${encodeURIComponent(sourceUrl)}` +
    `&data=${encodeURIComponent(data)}`;

  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: resourceHeaders(sourceUrl, handler, lang),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
      if (res.status === 429 || res.status >= 500) {
        lastError = new UpstreamError(`Pinterest returned ${res.status}`, 502);
        const jitter = Math.floor(Math.random() * 110);
        await new Promise((r) => setTimeout(r, 180 * (attempt + 1) + jitter));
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
      if (attempt < 1) {
        await new Promise((r) => setTimeout(r, 150));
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

function pickFromVideoList(list) {
  if (!list || typeof list !== "object") return null;
  const keys = Object.keys(list);
  const hlsKey =
    ["V_HLSV4", "V_HLSV3_MOBILE", "V_HLSV3_WEB"].find((k) => list[k] && list[k].url) ||
    keys.find((k) => /^V_HLS/i.test(k) && !/AV1/i.test(k) && list[k] && list[k].url) ||
    keys.find((k) => list[k] && list[k].url && /\.m3u8/i.test(list[k].url));
  const mp4Key =
    ["V_720P", "V_EXP7", "V_480P", "V_360P"].find((k) => list[k] && list[k].url && /\.mp4/i.test(list[k].url)) ||
    keys.find((k) => list[k] && list[k].url && /\.mp4/i.test(list[k].url));
  if (!hlsKey && !mp4Key) return null;
  const v = list[hlsKey || mp4Key];
  const mp4 = mp4Key ? list[mp4Key].url : null;
  const hls = hlsKey ? list[hlsKey].url : null;
  return {
    hls: hls || null,
    mp4: mp4 || null,
    url: hls || mp4,
    type: hls ? "hls" : "mp4",
    width: v.width || null,
    height: v.height || null,
    durationMs: v.duration || null,
  };
}

function pickVideo(pin) {
  // 1) Standard video pin
  const direct = pickFromVideoList(pin.videos && pin.videos.video_list);
  if (direct) return direct;
  // 2) Story / Idea pin videos (majority of real Pinterest video pins!)
  const pages = pin.story_pin_data && Array.isArray(pin.story_pin_data.pages) ? pin.story_pin_data.pages : [];
  for (const page of pages) {
    const blocks = Array.isArray(page && page.blocks) ? page.blocks : [];
    for (const block of blocks) {
      const found = pickFromVideoList(block && block.video && block.video.video_list);
      if (found) return found;
    }
  }
  return null;
}

function sumReactions(pin) {
  let total = 0;
  if (pin.reaction_counts && typeof pin.reaction_counts === "object") {
    for (const v of Object.values(pin.reaction_counts)) {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) total += n;
    }
  }
  const agg = pin.aggregated_pin_data && pin.aggregated_pin_data.aggregated_stats;
  if (agg && Number.isFinite(Number(agg.saves))) total += Number(agg.saves);
  return total;
}

function extractVisualTags(pin) {
  const raw = pin.pin_join && Array.isArray(pin.pin_join.visual_annotation)
    ? pin.pin_join.visual_annotation
    : [];
  const out = [];
  const seen = new Set();
  for (const item of raw) {
    const t = typeof item === "string" ? item.trim() : "";
    const k = t.toLowerCase();
    if (!t || seen.has(k)) continue;
    seen.add(k);
    out.push(t.slice(0, 60));
    if (out.length >= 10) break;
  }
  return out;
}

function normalizePin(pin) {
  if (!pin || !pin.images) return null;
  const best = pickImage(pin.images, SIZE_ORDER) || Object.values(pin.images).find((i) => i && i.url) || null;
  if (!best) return null;
  const medium = pickImage(pin.images, ["736x", "564x", "474x", "600x", "400x300"]) || best;
  const small = pickImage(pin.images, ["474x", "600x", "400x300"]) || medium;
  const thumb = pickImage(pin.images, ["236x", "237x", "474x"]) || small;
  const altText = String(pin.auto_alt_text || pin.seo_alt_text || "").trim().slice(0, 320);
  const rawTitle =
    pin.title ||
    pin.grid_title ||
    altText ||
    (pin.rich_summary && pin.rich_summary.display_description) ||
    "";
  const pinner = pin.pinner || null;
  const board = pin.board || null;
  const video = pickVideo(pin);
  const visualTags = extractVisualTags(pin);
  const reactions = sumReactions(pin);

  return {
    id: pin.id,
    title: typeof rawTitle === "string" ? rawTitle.slice(0, 300) : "",
    description: typeof pin.description === "string" ? pin.description.trim().slice(0, 1200) : "",
    altText,
    visualTags,
    reactions,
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
    board: board
      ? {
          id: board.id ? String(board.id) : null,
          name: board.name || "",
          url: board.url ? `${BASE}${board.url}` : null,
        }
      : null,
  };
}

function clampLimit(raw, fallback = DEFAULT_LIMIT) {
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_LIMIT, Math.max(1, n));
}

function collectPins(results, limit) {
  const seen = new Set();
  const seenImg = new Set();
  const items = [];
  for (const r of results) {
    if (!r || !r.images || seen.has(r.id)) continue;
    if (r.type && r.type !== "pin") continue;
    if (r.is_promoted || r.promoted_is_lead_ad) continue;
    const p = normalizePin(r);
    if (!p || seenImg.has(p.medium)) continue;
    seen.add(r.id);
    seenImg.add(p.medium);
    items.push(p);
    if (items.length >= limit) break;
  }
  return items;
}

// ---------------------------------------------------------------- search

const SEARCH_CACHE = { ttlMs: 10 * 60 * 1000, staleMs: 30 * 60 * 1000 };

async function fetchSearchBatch(query, cursor, limit, lang = "en-US,en;q=0.9") {
  const normQ = String(query || "").trim().toLowerCase();
  const normCursor = cursor || "";
  const normLimit = Math.min(MAX_LIMIT, Math.max(1, limit || DEFAULT_LIMIT));
  const batchKey = `sbatch:${lang.slice(0, 12)}:${normQ}:${normLimit}:${normCursor}`;
  return cached(batchKey, SEARCH_CACHE.ttlMs, SEARCH_CACHE.staleMs, async () => {
    const sourceUrl = `/search/pins/?q=${encodeURIComponent(query)}`;
    const body = await resourceGet(
      "BaseSearchResource",
      { query, scope: "pins", bookmarks: [normCursor], rs: "typed" },
      { sourceUrl, handler: "www/search/[scope].js", lang },
    );
    const items = collectPins((body.data && body.data.results) || [], normLimit);
    const next = body.bookmark && body.bookmark !== "-end-" && items.length > 0 ? body.bookmark : null;
    return { items, cursor: next };
  });
}

function searchKey(query, limit, cursor, media, lang = "en-US", sort = "relevance") {
  return `search:${lang.slice(0, 10)}:${sort}:${media || "all"}:${query.toLowerCase()}:${limit}:${cursor || ""}`;
}

function sortPins(items, sort) {
  if (sort === "popular") {
    return [...items].sort((a, b) => (b.reactions || 0) - (a.reactions || 0));
  }
  if (sort === "video") {
    return [...items].sort((a, b) => (Number(b.isVideo) - Number(a.isVideo)) || ((b.reactions || 0) - (a.reactions || 0)));
  }
  return items;
}

async function fetchSearchFiltered(query, cursor, limit, media, lang = "en-US,en;q=0.9", sort = "relevance") {
  if (media !== "video" && media !== "photo") {
    const batch = await fetchSearchBatch(query, cursor, limit, lang);
    const items = sortPins(batch.items, sort);
    return { ...batch, items, count: items.length, hasMore: Boolean(batch.cursor) };
  }
  const wantVideo = media === "video";
  const seen = new Set();
  const items = [];
  let next = cursor || "";
  let pages = 0;
  const maxPages = wantVideo ? 4 : 2;
  while (items.length < limit && pages < maxPages) {
    const batch = await fetchSearchBatch(query, next, MAX_LIMIT, lang);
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
  const sliced = sortPins(items.slice(0, limit), sort);
  return { items: sliced, cursor: next || null, count: sliced.length, hasMore: Boolean(next) };
}

function searchPage(query, limit, cursor, media, allowWarm = true, meta = null, opts = {}) {
  const lang = opts.lang || "en-US,en;q=0.9";
  const sort = opts.sort || "relevance";
  const key = searchKey(query, limit, cursor, media, lang, sort);
  const loader = () => fetchSearchFiltered(query, cursor, limit, media, lang, sort);
  const result = cached(key, SEARCH_CACHE.ttlMs, SEARCH_CACHE.staleMs, loader, meta);
  if (allowWarm && media === "all" && sort === "relevance") {
    result.then((page) => {
      if (!page.cursor) return;
      const nextKey = searchKey(query, limit, page.cursor, media, lang, sort);
      warm(nextKey, SEARCH_CACHE.ttlMs, SEARCH_CACHE.staleMs, () =>
        fetchSearchFiltered(query, page.cursor, limit, media, lang, sort),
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

async function fetchGuideSuggestions(query, lang = "en-US,en;q=0.9") {
  const sourceUrl = `/search/pins/?q=${encodeURIComponent(query)}`;
  const body = await resourceGet(
    "BaseSearchResource",
    { query, scope: "pins", bookmarks: [""] },
    { sourceUrl, handler: "www/search/[scope].js", lang },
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

async function getSuggestions(rawQ, rawLimit, country = null) {
  const q = String(rawQ || "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 80);
  const limit = Math.min(12, Math.max(1, Number.parseInt(rawLimit, 10) || 9));
  const pool = country && country.topics ? country.topics : TRENDING;
  const lang = country && country.lang ? country.lang : "en-US,en;q=0.9";

  if (!q) {
    return {
      query: "",
      country: country ? country.code : "GLOBAL",
      suggestions: pool.slice(0, limit).map((t) => curatedSuggestion(t, "trending")),
      trending: pool.slice(0, 16),
    };
  }

  const allSeeds = [...new Set([...(country && country.topics ? country.topics : []), ...SUGGEST_SEEDS])];
  const prefix = allSeeds.filter((s) => s.toLowerCase().startsWith(q));
  const local = prefix.slice(0, 5).map((t) => curatedSuggestion(t));
  if (q.length < 2) return { query: q, country: country ? country.code : "GLOBAL", suggestions: local.slice(0, limit), trending: pool.slice(0, 16) };

  let guides = [];
  try {
    guides = await cached(`suggest:${lang.slice(0, 10)}:${q}`, SUGGEST_CACHE.ttlMs, SUGGEST_CACHE.staleMs, () =>
      fetchGuideSuggestions(q, lang),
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

// ---------------------------------------------------------------- related (visual similarity)

function hexToRgb(hex) {
  if (typeof hex !== "string") return null;
  const m = hex.trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function colorSimilarity(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 0;
  const dist = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return Math.max(0, 1 - dist / 442);
}

const SIM_STOP = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "have",
  "has", "you", "your", "into", "over", "near", "next", "very", "pin", "pins",
  "photo", "image", "picture", "aesthetic", "viral", "foryou", "fyp", "trending",
  "wallpaper", "background", "cute", "best", "nice", "new", "video", "videos",
]);

function tokenSet(text) {
  const set = new Set();
  const words = String(text || "").toLowerCase().replace(/[^a-z0-9\s]+/g, " ").split(/\s+/);
  for (const w of words) {
    if (w.length > 2 && !SIM_STOP.has(w)) set.add(w);
  }
  return set;
}

async function fetchBoardById(boardId, limit, lang) {
  const cleanId = String(boardId || "").trim();
  if (!/^\d{5,25}$/.test(cleanId)) return [];
  const key = `board-by-id:${cleanId}:${limit}`;
  return cached(key, SEARCH_CACHE.ttlMs, SEARCH_CACHE.staleMs, async () => {
    const body = await resourceGet(
      "BoardFeedResource",
      {
        board_id: cleanId,
        field_set_key: "react_grid_pin",
        filter_section_pins: false,
        page_size: Math.min(25, limit),
      },
      { sourceUrl: "/", handler: "www/board/[id].js", lang },
    );
    const list = Array.isArray(body.data) ? body.data : [];
    return collectPins(list, limit);
  });
}

function aspectSimilarity(refRatio, pin) {
  if (!refRatio || !Number.isFinite(refRatio) || refRatio <= 0) return 0;
  const w = Number(pin && pin.width);
  const h = Number(pin && pin.height);
  if (!w || !h) return 0;
  const r = w / h;
  const diff = Math.abs(Math.log(r / refRatio));
  return Math.max(0, 1 - diff / 0.9);
}

function relatedPage({ query, exclude, limit, tags = [], alt = "", boardId = "", color = "", media = "", aspect = 0, lang = "en-US,en;q=0.9" }) {
  const q = String(query || "").trim().slice(0, 120);
  // Deduplicate and clean Pinterest computer-vision visual_annotation tags
  const seenTag = new Set();
  const cleanTags = [];
  for (const raw of tags) {
    const t = String(raw || "").trim().slice(0, 60);
    const k = t.toLowerCase();
    if (!t || t.length < 3 || seenTag.has(k)) continue;
    seenTag.add(k);
    cleanTags.push(t);
    if (cleanTags.length >= 6) break;
  }
  // Search each top visual tag independently (NEVER smash 2 unrelated tags into one query!)
  const tag0 = cleanTags[0] || "";
  const tag1 = cleanTags[1] || "";
  const altQuery = [...tokenSet(alt)].slice(0, 5).join(" ").slice(0, 80);
  const primaryQuery = tag0 || q || altQuery;
  const ratioBucket = aspect > 0 ? aspect.toFixed(1) : "";
  const key = `related:v3:${primaryQuery.toLowerCase()}:${tag1.toLowerCase()}:${q.toLowerCase()}:${media}:${ratioBucket}:${exclude}:${limit}`;

  return cached(key, SEARCH_CACHE.ttlMs, SEARCH_CACHE.staleMs, async () => {
    const jobs = [];
    const queued = new Set();
    const queueSearch = (src, term, count) => {
      const norm = String(term || "").trim().toLowerCase();
      if (!norm || norm.length < 3 || queued.has(norm)) return;
      queued.add(norm);
      jobs.push(
        fetchSearchBatch(term, "", count, lang)
          .then((r) => ({ src, items: r.items }))
          .catch(() => ({ src, items: [] })),
      );
    };

    if (tag0) queueSearch("tag0", tag0, MAX_LIMIT);
    if (tag1) queueSearch("tag1", tag1, 36);
    if (!tag0 && q) queueSearch("query", q, MAX_LIMIT);
    else if (q && q.split(/\s+/).length >= 2) queueSearch("query", q, 30);
    if (altQuery && jobs.length < 3) queueSearch("alt", altQuery, 28);
    if (boardId) {
      jobs.push(
        fetchBoardById(boardId, 20, lang)
          .then((items) => ({ src: "board", items }))
          .catch(() => ({ src: "board", items: [] })),
      );
    }

    const groups = await Promise.all(jobs);
    const refTags = new Set(cleanTags.map((t) => t.toLowerCase()));
    const refTokens = tokenSet(`${cleanTags.join(" ")} ${q} ${alt}`);
    const refBigramSet = new Set();
    const addBigrams = (txt) => {
      const words = String(txt || "").toLowerCase().replace(/[^a-z0-9\s]+/g, " ").split(/\s+/).filter((w) => w.length > 2 && !SIM_STOP.has(w));
      for (let i = 0; i < words.length - 1; i++) refBigramSet.add(`${words[i]} ${words[i + 1]}`);
    };
    cleanTags.forEach(addBigrams);
    addBigrams(q);

    const map = new Map();
    const seenImg = new Set();

    for (const g of groups) {
      g.items.forEach((p, idx) => {
        if (!p || p.id === exclude) return;
        let entry = map.get(p.id);
        if (!entry) {
          if (seenImg.has(p.medium)) return;
          seenImg.add(p.medium);
          const pTags = Array.isArray(p.visualTags) ? p.visualTags : [];
          const pTagLowers = pTags.map((t) => t.toLowerCase());
          const pText = `${pTags.join(" ")} ${p.altText || ""} ${p.title || ""}`;
          const pTokens = tokenSet(pText);

          // 1) Exact Pinterest visual_annotation tag overlap (strongest same-design signal!)
          let tagHits = 0;
          for (const pt of pTagLowers) {
            if (refTags.has(pt)) tagHits++;
          }
          // 2) Token & 2-word design phrase overlap (e.g. "birthday poster", "music player", "saree pose")
          let tokHits = 0;
          for (const tok of refTokens) {
            if (pTokens.has(tok)) tokHits++;
          }
          const pLow = pText.toLowerCase();
          let phraseHits = 0;
          for (const bg of refBigramSet) {
            if (pLow.includes(bg)) phraseHits++;
          }
          // 3) Color palette & aspect ratio (poster matches poster, banner matches banner!)
          const colorScore = color && p.dominantColor ? colorSimilarity(color, p.dominantColor) : 0;
          const shapeScore = aspectSimilarity(aspect, p);

          // Compute base visual-design affinity score
          let base = 0;
          base += Math.min(12, tagHits * 4.0);
          base += Math.min(6, phraseHits * 2.2);
          base += Math.min(6, tokHits * 1.15);
          base += colorScore * 2.6;
          base += shapeScore * 2.2;
          if (media === "video" && p.isVideo) base += 3.0;
          else if (media === "photo" && !p.isVideo) base += 1.4;
          if (p.reactions > 0) base += Math.min(1.6, Math.log1p(p.reactions) * 0.32);

          entry = {
            pin: p,
            base,
            srcScore: 0,
            sources: new Set(),
            hasVisualMatch: tagHits > 0 || phraseHits > 0 || tokHits >= 2,
            bestRank: idx,
          };
          map.set(p.id, entry);
        }

        // Source weighting: tag0/tag1 are exact design queries.
        // Board pins ONLY get a bonus if they actually look visually/thematically similar!
        if (!entry.sources.has(g.src)) {
          entry.sources.add(g.src);
          if (g.src === "tag0") entry.srcScore += 5.2 + Math.max(0, 2.2 - idx * 0.08);
          else if (g.src === "tag1") entry.srcScore += 4.2 + Math.max(0, 1.8 - idx * 0.08);
          else if (g.src === "query") entry.srcScore += 2.6 + Math.max(0, 1.4 - idx * 0.07);
          else if (g.src === "alt") entry.srcScore += 2.2 + Math.max(0, 1.2 - idx * 0.07);
          else if (g.src === "board") {
            // Prevent random unrelated pins saved on a creator's board from polluting "More like this"
            entry.srcScore += entry.hasVisualMatch ? 3.8 : 0.4;
          }
          if (idx < entry.bestRank) entry.bestRank = idx;
        }
      });
    }

    const all = [...map.values()].map((e) => {
      // Cross-source consensus bonus (found by BOTH tag0 and tag1, or tag0 + board)
      const consensus = e.sources.size >= 2 && (e.sources.has("tag0") || e.sources.has("tag1")) ? (e.sources.size - 1) * 2.4 : 0;
      const total = e.base + e.srcScore + consensus;
      return { pin: e.pin, total, hasVisualMatch: e.hasVisualMatch, sources: e.sources };
    });

    all.sort((a, b) => b.total - a.total);

    // Filter out pure-noise pins (e.g. unrelated board items) whenever we have strong same-design matches
    const strong = all.filter((x) => x.hasVisualMatch || x.sources.has("tag0") || x.sources.has("tag1"));
    const picked = (strong.length >= Math.min(6, limit) ? strong : all)
      .slice(0, limit)
      .map((x) => x.pin);

    return {
      query: primaryQuery,
      matchedSources: groups.filter((g) => g.items.length > 0).map((g) => g.src),
      items: picked,
    };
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

// ---------------------------------------------------------------- home (personalized + country-aware)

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

function homeTopicsForPage(page, pool, customTopics = []) {
  const basePool = pool && pool.length ? pool : HOME_TOPICS;
  const day = Math.floor(Date.now() / 86400000);
  const exploreTopic = basePool[((day % basePool.length) + page * 3) % basePool.length];
  if (!customTopics.length) {
    const start = ((day % basePool.length) + page * 3) % basePool.length;
    return [basePool[start], basePool[(start + 1) % basePool.length], basePool[(start + 2) % basePool.length]];
  }
  // Always keep user's #1 most-viewed/saved interest up front + rotate secondary interests + 1 regional discovery topic
  const picked = [];
  const seen = new Set();
  const add = (t) => {
    const k = String(t || "").trim().toLowerCase();
    if (!k || seen.has(k)) return;
    seen.add(k);
    picked.push(t.trim().slice(0, 60));
  };
  add(customTopics[0]);
  if (customTopics.length > 1) {
    const secIdx = 1 + (page % (customTopics.length - 1));
    add(customTopics[secIdx]);
  }
  add(exploreTopic);
  return picked.slice(0, 3);
}

function rankHomeItems(items, { topicTokens, mediaBias, seenSet, limit }) {
  const scored = items.map((p, idx) => {
    let score = Math.max(0, 2.0 - idx * 0.04);
    // Real Pinterest popularity ("jeta beshi dekbe seta samne asbe")
    if (p.reactions > 0) score += Math.min(3.5, Math.log1p(p.reactions) * 0.65);
    // Interest keyword / visual tag match
    if (topicTokens.size) {
      const pTokens = tokenSet(`${(p.visualTags || []).join(" ")} ${p.altText || ""} ${p.title || ""}`);
      let hits = 0;
      for (const tok of topicTokens) {
        if (pTokens.has(tok)) hits++;
      }
      score += Math.min(5.5, hits * 1.15);
    }
    // Media preference adaptation
    if (mediaBias === "video" && p.isVideo) score += 2.6;
    else if (mediaBias === "photo" && !p.isVideo) score += 1.4;
    else if (p.isVideo) score += 0.35; // gentle natural video mix
    // Freshness: push already-seen pins behind fresh ones
    if (seenSet.has(p.id)) score -= 6.0;
    return { pin: p, score };
  });
  scored.sort((a, b) => b.score - a.score);

  // Diversity guard: avoid flooding consecutive items from same creator/board
  const out = [];
  const defer = [];
  const boardCount = new Map();
  for (const entry of scored) {
    const bk = (entry.pin.board && (entry.pin.board.id || entry.pin.board.name)) || (entry.pin.pinner && entry.pin.pinner.username) || "";
    const c = bk ? (boardCount.get(bk) || 0) : 0;
    if (bk && c >= 2) {
      defer.push(entry.pin);
      continue;
    }
    if (bk) boardCount.set(bk, c + 1);
    out.push(entry.pin);
    if (out.length >= limit) break;
  }
  for (const p of defer) {
    if (out.length >= limit) break;
    out.push(p);
  }
  return out;
}

async function fetchHomePage(page, limit, { country, customTopics = [], mediaBias = "balanced", seenIds = [] }) {
  const pool = country.topics || HOME_TOPICS;
  const topics = homeTopicsForPage(page, pool, customTopics);
  const batches = await Promise.all(
    topics.map((topic) =>
      fetchSearchBatch(topic, page > 0 && customTopics.length ? "" : "", MAX_LIMIT, country.lang).catch(() => ({ items: [] })),
    ),
  );
  let items = interleave(batches.map((b) => b.items));
  if (items.length < limit) {
    const fallbackTopic = pool[(Math.max(0, pool.indexOf(topics[0])) + page + 3) % pool.length];
    topics.push(fallbackTopic);
    const extra = await fetchSearchBatch(fallbackTopic, "", MAX_LIMIT, country.lang).catch(() => ({ items: [] }));
    items = interleave([items, extra.items]);
  }
  if (items.length === 0) throw new UpstreamError("Home feed unavailable", 502);

  const topicTokens = tokenSet(customTopics.join(" "));
  const seenSet = new Set(seenIds);
  const ranked = rankHomeItems(items, { topicTokens, mediaBias, seenSet, limit });
  return {
    items: ranked,
    cursor: String(page + 1),
    page,
    topics,
    country: country.code,
    personalized: customTopics.length > 0,
    mediaBias,
    count: ranked.length,
    hasMore: true,
  };
}

const HOME_CACHE = { ttlMs: 12 * 60 * 1000, staleMs: 45 * 60 * 1000 };

function homePage(page, limit, opts = {}, allowWarm = true, meta = null) {
  const dayKey = Math.floor(Date.now() / 86400000);
  const customKey = (opts.customTopics || []).join("|").toLowerCase();
  const seenKey = (opts.seenIds || []).length ? opts.seenIds.slice(0, 12).join(",") : "";
  const key = `home:v3:${opts.country.code}:${dayKey}:${page}:${limit}:${opts.mediaBias}:${customKey}:${seenKey ? seenKey.length : 0}`;
  const loader = () => fetchHomePage(page, limit, opts);
  // Uses cached raw search batches internally so even dynamic personalized ranking stays instant!
  const result = seenKey
    ? loader().then((res) => { if (meta) meta.cache = "DYNAMIC"; return res; })
    : cached(key, HOME_CACHE.ttlMs, HOME_CACHE.staleMs, loader, meta);
  if (allowWarm && !seenKey && !customKey) {
    result.then(() => {
      if (page >= 500) return;
      const nextKey = `home:v3:${opts.country.code}:${dayKey}:${page + 1}:${limit}:${opts.mediaBias}::0`;
      warm(nextKey, HOME_CACHE.ttlMs, HOME_CACHE.staleMs, () => fetchHomePage(page + 1, limit, opts));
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
  const videoUrl = url.searchParams.get("url") || "";
  const isM3u8 = /\.m3u8(\?|$)/i.test(videoUrl);
  const isMp4 = /\.mp4(\?|$)/i.test(videoUrl);
  if (!isPinimgUrl(videoUrl) || (!isM3u8 && !isMp4)) {
    return fail(req, res, 400, "Invalid video url");
  }
  const name = sanitizeName(url.searchParams.get("name"), "video");
  if (isMp4) {
    const upstream = await fetch(videoUrl, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(25000),
    });
    if (!upstream.ok || !upstream.body) throw new UpstreamError("Video fetch failed", 502);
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
    return;
  }
  const masterUrl = videoUrl;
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
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Range, X-Device-Id, X-Country",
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

// ---------------------------------------------------------------- device tracking & profile engine

const DEVICE_PROFILES = new Map(); // deviceId -> profile object (bounded LRU)
const MAX_DEVICES = 2000;
const DEVICE_HALF_LIFE_MS = 14 * 24 * 60 * 60 * 1000;
const TRACK_WEIGHTS = {
  view: 1,
  open: 2,
  dwell: 2.5,
  related: 3,
  unmute: 3,
  search: 4,
  download: 5,
  like: 5,
  save: 6,
  unsave: -2,
  skip: -1,
};

function cleanDeviceId(raw) {
  const s = String(raw || "").trim().slice(0, 64);
  return /^[a-zA-Z0-9_-]{3,64}$/.test(s) ? s : "";
}

function getDeviceIdFromReq(url, req, body = null) {
  return (
    cleanDeviceId(body && body.device) ||
    cleanDeviceId(url.searchParams.get("device")) ||
    cleanDeviceId(req.headers["x-device-id"]) ||
    ""
  );
}

function getOrCreateProfile(deviceId, create = false) {
  if (!deviceId) return null;
  let p = DEVICE_PROFILES.get(deviceId);
  if (p) {
    // LRU touch + time decay
    DEVICE_PROFILES.delete(deviceId);
    const now = Date.now();
    const elapsed = Math.max(0, now - p.updatedAt);
    if (elapsed > 60 * 60 * 1000) {
      const f = Math.pow(0.5, elapsed / DEVICE_HALF_LIFE_MS);
      const next = {};
      for (const [k, v] of Object.entries(p.topics)) {
        const nv = v * f;
        if (nv >= 0.35) next[k] = Number(nv.toFixed(2));
      }
      p.topics = next;
      p.photoScore = Number((p.photoScore * f).toFixed(2));
      p.videoScore = Number((p.videoScore * f).toFixed(2));
      p.updatedAt = now;
    }
    DEVICE_PROFILES.set(deviceId, p);
    return p;
  }
  if (!create) return null;
  if (DEVICE_PROFILES.size >= MAX_DEVICES) {
    DEVICE_PROFILES.delete(DEVICE_PROFILES.keys().next().value);
  }
  p = {
    device: deviceId,
    country: "",
    topics: {},
    photoScore: 0,
    videoScore: 0,
    signals: 0,
    seen: [],
    savedIds: [],
    searches: [],
    events: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  DEVICE_PROFILES.set(deviceId, p);
  return p;
}

function addProfileTopic(profile, raw, weight) {
  const clean = String(raw || "").toLowerCase().replace(/[^a-z0-9\s]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 48);
  if (!clean || clean.length < 3 || SIM_STOP.has(clean)) return;
  const next = Math.max(0, Math.min(500, (profile.topics[clean] || 0) + weight));
  if (next < 0.2) delete profile.topics[clean];
  else profile.topics[clean] = Number(next.toFixed(2));
  const entries = Object.entries(profile.topics);
  if (entries.length > 80) {
    entries.sort((a, b) => b[1] - a[1]);
    profile.topics = Object.fromEntries(entries.slice(0, 80));
  }
}

function recordDeviceEvent(profile, ev) {
  const type = String(ev.event || ev.type || "view").toLowerCase();
  const baseWeight = Object.prototype.hasOwnProperty.call(TRACK_WEIGHTS, type) ? TRACK_WEIGHTS[type] : 1;
  let weight = Number.isFinite(Number(ev.weight)) ? Math.max(-5, Math.min(12, Number(ev.weight))) : baseWeight;
  if (type === "dwell") {
    const secs = (Number(ev.durationMs) || 0) / 1000;
    if (secs >= 15) weight = 3;
    else if (secs >= 8) weight = 2;
    else if (secs >= 3) weight = 1;
    else weight = 0.5;
  }

  if (ev.country) {
    const cc = String(ev.country).trim().toUpperCase();
    if (COUNTRY_CONFIG[cc]) profile.country = cc;
  }
  const tags = Array.isArray(ev.tags)
    ? ev.tags
    : typeof ev.tags === "string"
      ? ev.tags.split(",")
      : [];
  tags.map((t) => String(t || "").trim()).filter(Boolean).slice(0, 6).forEach((t, i) => {
    addProfileTopic(profile, t, i === 0 ? weight : weight * 0.65);
  });
  if (ev.query) {
    const q = String(ev.query).trim().slice(0, 80);
    if (q) {
      addProfileTopic(profile, q, weight);
      profile.searches = [q, ...profile.searches.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 20);
    }
  }
  if (!tags.length && ev.title) {
    const words = [...tokenSet(ev.title)].slice(0, 3).join(" ");
    if (words) addProfileTopic(profile, words, weight * 0.8);
  }
  if (ev.boardName) addProfileTopic(profile, ev.boardName, weight * 0.45);

  const media = String(ev.media || "").toLowerCase();
  if (media === "video" && weight > 0) profile.videoScore = Number((profile.videoScore + weight).toFixed(2));
  else if (media === "photo" && weight > 0) profile.photoScore = Number((profile.photoScore + weight).toFixed(2));

  const pinId = String(ev.pinId || ev.id || "").trim().slice(0, 120);
  if (pinId) {
    if (!profile.seen.includes(pinId)) {
      profile.seen.push(pinId);
      if (profile.seen.length > 300) profile.seen = profile.seen.slice(-300);
    }
    if (type === "save") {
      if (!profile.savedIds.includes(pinId)) {
        profile.savedIds.unshift(pinId);
        if (profile.savedIds.length > 500) profile.savedIds.length = 500;
      }
    } else if (type === "unsave") {
      profile.savedIds = profile.savedIds.filter((x) => x !== pinId);
    }
  }

  profile.signals += 1;
  profile.updatedAt = Date.now();
  profile.events.unshift({
    event: type,
    pinId: pinId || null,
    query: ev.query ? String(ev.query).slice(0, 60) : null,
    media: media || null,
    weight,
    at: new Date().toISOString(),
  });
  if (profile.events.length > 30) profile.events.length = 30;
}

function summarizeProfile(profile) {
  const total = profile.photoScore + profile.videoScore;
  const videoRatio = total > 0 ? profile.videoScore / total : 0.5;
  const mediaBias = total < 6 ? "balanced" : videoRatio >= 0.52 ? "video" : videoRatio <= 0.22 ? "photo" : "balanced";
  const topTopics = Object.entries(profile.topics)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([topic, score]) => ({ topic, score }));
  return {
    device: profile.device,
    country: profile.country || "GLOBAL",
    signals: profile.signals,
    mediaBias,
    photoScore: profile.photoScore,
    videoScore: profile.videoScore,
    photoPct: total > 0 ? Math.round((profile.photoScore / total) * 100) : 50,
    videoPct: total > 0 ? Math.round((profile.videoScore / total) * 100) : 50,
    topTopics,
    seenCount: profile.seen.length,
    savedCount: profile.savedIds.length,
    recentSearches: profile.searches.slice(0, 10),
    recentEvents: profile.events.slice(0, 10),
    updatedAt: new Date(profile.updatedAt).toISOString(),
  };
}

async function readJsonBody(req, maxBytes = 32768) {
  const chunks = [];
  let len = 0;
  for await (const chunk of req) {
    len += chunk.length;
    if (len > maxBytes) throw new UpstreamError("Request body too large", 413);
    chunks.push(chunk);
  }
  if (!len) return {};
  const raw = Buffer.concat(chunks).toString("utf8");
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    throw new UpstreamError("Invalid JSON body", 400);
  }
}

// ---------------------------------------------------------------- router

const ENDPOINTS = {
  service: "ennvo-lab",
  name: "Ennvo Lab",
  version: 4,
  features: [
    "per-device server & client tracking",
    "BD/IN/PK/US/GB/JP/KR/GLOBAL regional feeds",
    "visual tag + board + color + aspect-ratio similarity",
    "story pin HLS + direct MP4 video extraction",
    "LRU stale-while-revalidate caching",
    "CORS enabled for GET, POST, DELETE, OPTIONS",
  ],
  endpoints: [
    "GET  /api/home?limit=28&cursor=0&country=BD&device=<id>&topics=&mediaBias=balanced|video|photo&media=all|photo|video&seen=",
    "GET  /api/search?q=<query>&country=BD&media=all|photo|video&sort=relevance|popular|video&device=<id>&track=1&limit=24&cursor=",
    "GET  /api/related?q=&tags=&alt=&boardId=&color=&aspect=&media=&country=BD&device=<id>&exclude=<pin id>&limit=14",
    "GET  /api/suggest?q=aesth&country=BD&limit=9",
    "GET  /api/trending?country=BD",
    "GET  /api/categories?country=BD",
    "GET  /api/geo?country=",
    "GET  /api/pin?id=<pin id>",
    "GET  /api/board?url=<board url>&limit=25&cursor=",
    "POST /api/track  { device, event, pinId, title, tags, query, media, durationMs, country }",
    "GET  /api/track?device=<id>&event=open|save|search|download|dwell&query=&tags=&media=&pinId=&country=",
    "GET  /api/profile?device=<id>",
    "DELETE /api/profile?device=<id>",
    "GET  /api/profile/reset?device=<id>",
    "GET  /api/feed?type=home|search|related|board|trending|geo|profile|categories",
    "GET  /api/download?url=<pinimg image url>&name=<name>",
    "GET  /api/hls?url=<m3u8 or segment url>",
    "GET  /api/video?url=<master m3u8 or mp4>&name=<name>&silent=1",
    "GET  /api/health",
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
        "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Range, X-Device-Id, X-Country",
        "Access-Control-Max-Age": "86400",
      });
      return res.end();
    }

    const route = url.pathname.replace(/\/+$/, "");

    if (route === "/api/track") {
      if (req.method !== "POST" && req.method !== "GET") return fail(req, res, 405, "Use GET or POST for /api/track");
      const body = req.method === "POST" ? await readJsonBody(req) : Object.fromEntries(url.searchParams.entries());
      const deviceId = getDeviceIdFromReq(url, req, body);
      if (!deviceId) return fail(req, res, 400, "Missing or invalid device id (pass ?device=<id> or body.device or X-Device-Id)");
      const profile = getOrCreateProfile(deviceId, true);
      recordDeviceEvent(profile, body);
      return sendJson(req, res, 200, { ok: true, profile: summarizeProfile(profile) }, { ...CACHE_NONE, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/profile/reset" && (req.method === "GET" || req.method === "POST" || req.method === "DELETE")) {
      const deviceId = getDeviceIdFromReq(url, req);
      if (!deviceId) return fail(req, res, 400, "Missing device id");
      DEVICE_PROFILES.delete(deviceId);
      return sendJson(req, res, 200, { ok: true, reset: true, device: deviceId }, { ...CACHE_NONE, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/profile") {
      const deviceId = getDeviceIdFromReq(url, req);
      if (!deviceId) return fail(req, res, 400, "Missing device id (pass ?device=<id> or X-Device-Id)");
      if (req.method === "DELETE") {
        DEVICE_PROFILES.delete(deviceId);
        return sendJson(req, res, 200, { ok: true, reset: true, device: deviceId }, { ...CACHE_NONE, ...timingHeaders(startedAt, meta) });
      }
      if (req.method !== "GET" && req.method !== "HEAD") return fail(req, res, 405, "Method not allowed");
      const profile = getOrCreateProfile(deviceId, true);
      return sendJson(req, res, 200, summarizeProfile(profile), { ...CACHE_NONE, ...timingHeaders(startedAt, meta) });
    }

    if (req.method !== "GET" && req.method !== "HEAD") return fail(req, res, 405, "Method not allowed");

    if (route === "/api" || route === "/api/") {
      return sendJson(req, res, 200, ENDPOINTS, { ...CACHE_NONE, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/health") {
      return sendJson(req, res, 200, {
        ok: true,
        service: "ennvo-lab",
        name: "Ennvo Lab",
        version: 4,
        ffmpeg: HAS_FFMPEG,
        cacheEntries: store.size,
        trackedDevices: DEVICE_PROFILES.size,
        supportedCountries: Object.keys(COUNTRY_CONFIG),
        time: new Date().toISOString(),
      }, { "Cache-Control": "no-store", ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/geo") {
      const c = resolveCountry(url.searchParams.get("country") || req.headers["x-country"], req);
      return sendJson(req, res, 200, {
        country: c.code,
        name: c.name,
        lang: c.lang,
        supported: Object.values(COUNTRY_CONFIG).map((x) => ({ code: x.code, name: x.name })),
      }, { "Cache-Control": "no-store", ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/categories") {
      const c = resolveCountry(url.searchParams.get("country") || req.headers["x-country"], req);
      return sendJson(req, res, 200, {
        country: c.code,
        name: c.name,
        categories: c.topics,
        allRegions: Object.values(COUNTRY_CONFIG).map((x) => ({
          code: x.code,
          name: x.name,
          count: x.topics.length,
          categories: x.topics,
        })),
      }, { ...CACHE_SUGGEST, ...timingHeaders(startedAt, { cache: "HIT" }) });
    }

    if (route === "/api/trending") {
      const c = resolveCountry(url.searchParams.get("country") || req.headers["x-country"], req);
      return sendJson(req, res, 200, {
        country: c.code,
        name: c.name,
        trending: c.topics.slice(0, 16),
        topics: c.topics,
        global: TRENDING,
        count: c.topics.length,
      }, { ...CACHE_SUGGEST, ...timingHeaders(startedAt, { cache: "HIT" }) });
    }

    const resolveEffectiveHome = async (params) => {
      const limit = clampLimit(params.get("limit"), 28);
      const pageRaw = Number.parseInt(params.get("cursor") || "0", 10);
      const page = Number.isFinite(pageRaw) && pageRaw >= 0 && pageRaw < 10000 ? pageRaw : 0;
      const deviceId = cleanDeviceId(params.get("device") || req.headers["x-device-id"]);
      const profile = deviceId ? getOrCreateProfile(deviceId, false) : null;
      const explicitCountry = params.get("country") || req.headers["x-country"] || (profile && profile.country) || "";
      const country = resolveCountry(explicitCountry, req);
      const explicitTopics = (params.get("topics") || "")
        .split(",")
        .map((t) => t.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 6);
      const profileTopics = profile ? summarizeProfile(profile).topTopics.slice(0, 5).map((x) => x.topic) : [];
      const customTopics = explicitTopics.length ? explicitTopics : profileTopics;
      const explicitBias = (params.get("mediaBias") || "").toLowerCase();
      const mediaBias = explicitBias === "video" || explicitBias === "photo" || explicitBias === "balanced"
        ? explicitBias
        : (profile ? summarizeProfile(profile).mediaBias : "balanced");
      const rawMedia = (params.get("media") || "").toLowerCase();
      const mediaFilter = rawMedia === "video" || rawMedia === "photo" ? rawMedia : "all";
      const explicitSeen = (params.get("seen") || "")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
        .slice(0, 120);
      const seenIds = explicitSeen.length ? explicitSeen : (profile ? profile.seen.slice(-120) : []);
      const result = await homePage(page, mediaFilter === "all" ? limit : Math.min(MAX_LIMIT, limit * 2), { country, customTopics, mediaBias, seenIds }, true, meta);
      const items = mediaFilter === "all"
        ? result.items
        : result.items.filter((p) => (mediaFilter === "video" ? p.isVideo : !p.isVideo)).slice(0, limit);
      return { ...result, device: deviceId || null, media: mediaFilter, items, count: items.length };
    };

    const resolveEffectiveSearch = async (params) => {
      const q = (params.get("q") || "").trim();
      if (!q) throw new UpstreamError("Missing query param: q", 400);
      if (q.length > 120) throw new UpstreamError("Query too long (max 120)", 400);
      const limit = clampLimit(params.get("limit"));
      const cursor = params.get("cursor") || "";
      const rawMedia = (params.get("media") || "").toLowerCase();
      const media = rawMedia === "video" || rawMedia === "photo" ? rawMedia : "all";
      const rawSort = (params.get("sort") || "relevance").toLowerCase();
      const sort = rawSort === "popular" || rawSort === "video" ? rawSort : "relevance";
      const deviceId = cleanDeviceId(params.get("device") || req.headers["x-device-id"]);
      const profile = deviceId ? getOrCreateProfile(deviceId, params.get("track") === "1") : null;
      const country = resolveCountry(params.get("country") || req.headers["x-country"] || (profile && profile.country), req);
      if (profile && params.get("track") === "1") {
        recordDeviceEvent(profile, { event: "search", query: q, media: media === "all" ? "" : media, country: country.code });
      }
      const result = await searchPage(q, limit, cursor, media, true, meta, { lang: country.lang, sort });
      return { ...result, query: q, media, sort, country: country.code, device: deviceId || null };
    };

    const resolveEffectiveRelated = async (params) => {
      const q = (params.get("q") || "").trim();
      const tags = (params.get("tags") || "")
        .split(",")
        .map((t) => t.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 8);
      if (!q && !tags.length) throw new UpstreamError("Missing query param: q or tags", 400);
      if (q.length > 120) throw new UpstreamError("Query too long (max 120)", 400);
      const exclude = params.get("exclude") || "";
      const limit = clampLimit(params.get("limit"), 14);
      const alt = (params.get("alt") || "").trim().slice(0, 240);
      const boardId = (params.get("boardId") || "").trim();
      const color = (params.get("color") || "").trim();
      const rawMedia = (params.get("media") || "").toLowerCase();
      const media = rawMedia === "video" || rawMedia === "photo" ? rawMedia : "";
      const aspectRaw = Number(params.get("aspect") || 0);
      const aspect = Number.isFinite(aspectRaw) && aspectRaw > 0.2 && aspectRaw < 5 ? aspectRaw : 0;
      const deviceId = cleanDeviceId(params.get("device") || req.headers["x-device-id"]);
      const profile = deviceId ? getOrCreateProfile(deviceId, false) : null;
      const country = resolveCountry(params.get("country") || req.headers["x-country"] || (profile && profile.country), req);
      const result = await relatedPage({ query: q || tags[0] || "", exclude, limit, tags, alt, boardId, color, media, aspect, lang: country.lang });
      return { ...result, country: country.code, count: result.items.length };
    };

    if (route === "/api/feed") {
      const type = (url.searchParams.get("type") || "home").toLowerCase();
      if (type === "home") return sendJson(req, res, 200, await resolveEffectiveHome(url.searchParams), { ...CACHE_NONE, ...timingHeaders(startedAt, meta) });
      if (type === "search") return sendJson(req, res, 200, await resolveEffectiveSearch(url.searchParams), { ...CACHE_FEED, ...timingHeaders(startedAt, meta) });
      if (type === "related") return sendJson(req, res, 200, await resolveEffectiveRelated(url.searchParams), { ...CACHE_FEED, ...timingHeaders(startedAt, meta) });
      if (type === "geo") {
        const c = resolveCountry(url.searchParams.get("country") || req.headers["x-country"], req);
        return sendJson(req, res, 200, { country: c.code, name: c.name, lang: c.lang, supported: Object.values(COUNTRY_CONFIG).map((x) => ({ code: x.code, name: x.name })) }, { ...CACHE_NONE, ...timingHeaders(startedAt, meta) });
      }
      if (type === "trending") {
        const c = resolveCountry(url.searchParams.get("country") || req.headers["x-country"], req);
        return sendJson(req, res, 200, { country: c.code, name: c.name, trending: c.topics.slice(0, 16), topics: c.topics, count: c.topics.length }, { ...CACHE_SUGGEST, ...timingHeaders(startedAt, { cache: "HIT" }) });
      }
      if (type === "categories") {
        const c = resolveCountry(url.searchParams.get("country") || req.headers["x-country"], req);
        return sendJson(req, res, 200, { country: c.code, name: c.name, categories: c.topics }, { ...CACHE_SUGGEST, ...timingHeaders(startedAt, { cache: "HIT" }) });
      }
      if (type === "profile") {
        const deviceId = getDeviceIdFromReq(url, req);
        if (!deviceId) return fail(req, res, 400, "Missing device id");
        return sendJson(req, res, 200, summarizeProfile(getOrCreateProfile(deviceId, true)), { ...CACHE_NONE, ...timingHeaders(startedAt, meta) });
      }
      if (type === "board") {
        const ref = parseBoardRef({ url: url.searchParams.get("url"), user: url.searchParams.get("user"), board: url.searchParams.get("board") });
        if (!ref) return fail(req, res, 400, "Pass ?url=<board url> or ?user=<username>&board=<slug>");
        const limit = clampLimit(url.searchParams.get("limit"), BOARD_PAGE_SIZE);
        const cursor = url.searchParams.get("cursor") || "";
        const result = await boardPage(ref, limit, cursor);
        return sendJson(req, res, 200, { ...result, count: result.items.length, hasMore: Boolean(result.cursor) }, { ...CACHE_FEED, ...timingHeaders(startedAt, meta) });
      }
      return fail(req, res, 400, "Unknown feed type. Use home, search, related, board, trending, categories, geo, or profile.");
    }

    if (route === "/api/home") {
      return sendJson(req, res, 200, await resolveEffectiveHome(url.searchParams), { ...CACHE_NONE, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/search") {
      return sendJson(req, res, 200, await resolveEffectiveSearch(url.searchParams), { ...CACHE_FEED, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/pin") {
      const id = (url.searchParams.get("id") || "").trim();
      if (!/^[a-zA-Z0-9_-]{3,40}$/.test(id)) return fail(req, res, 400, "Pass a valid ?id=<pin id>");
      const result = await pinById(id, meta);
      return sendJson(req, res, 200, result, { ...CACHE_FEED, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/suggest") {
      const country = resolveCountry(url.searchParams.get("country") || req.headers["x-country"], req);
      const result = await getSuggestions(url.searchParams.get("q"), url.searchParams.get("limit"), country);
      return sendJson(req, res, 200, result, { ...CACHE_SUGGEST, ...timingHeaders(startedAt, meta) });
    }

    if (route === "/api/related") {
      return sendJson(req, res, 200, await resolveEffectiveRelated(url.searchParams), { ...CACHE_FEED, ...timingHeaders(startedAt, meta) });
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
