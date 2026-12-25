// Ennvo Lab frontend — zero dependencies, talks to the local/Vercel /api endpoints.
(() => {
  "use strict";

  // ------------------------------------------------------------------ dom refs
  const $ = (id) => document.getElementById(id);
  const html = document.documentElement;
  const brandLink = $("brandLink");
  const searchForm = $("searchForm");
  const searchInput = $("searchInput");
  const searchClear = $("searchClear");
  const suggestPanel = $("suggestPanel");
  const savedBtn = $("savedBtn");
  const savedCount = $("savedCount");
  const chipsEl = $("chips");
  const homeShelf = $("homeShelf");
  const viewedRow = $("viewedRow");
  const viewedCount = $("viewedCount");
  const clearViewedBtn = $("clearViewed");
  const feedTitle = $("feedTitle");
  const feedSub = $("feedSub");
  const grid = $("grid");
  const emptyEl = $("empty");
  const sentinel = $("sentinel");
  const viewer = $("viewer");
  const viewerBackdrop = $("viewerBackdrop");
  const viewerPanel = $("viewerPanel");
  const viewerMedia = $("viewerMedia");
  const vAmbient = $("vAmbient");
  const vStage = $("vStage");
  const vPrev = $("vPrev");
  const vNext = $("vNext");
  const vClose = $("vClose");
  const vSource = $("vSource");
  const vScroll = $("vScroll");
  const vDownload = $("vDownload");
  const vSave = $("vSave");
  const vCopy = $("vCopy");
  const vTitle = $("vTitle");
  const vDesc = $("vDesc");
  const vMoreDesc = $("vMoreDesc");
  const vLink = $("vLink");
  const vMeta = $("vMeta");
  const vRelated = $("vRelated");
  const vRelCount = $("vRelCount");
  const toastEl = $("toast");
  const apiBtn = $("apiBtn");
  const apiModal = $("apiModal");
  const apiBackdrop = $("apiBackdrop");
  const apiPanel = $("apiPanel");
  const apiClose = $("apiClose");
  const apiList = $("apiList");
  const apiForm = $("apiForm");
  const apiUrlInput = $("apiUrlInput");
  const apiRunBtn = $("apiRunBtn");
  const apiStats = $("apiStats");
  const apiCopyUrl = $("apiCopyUrl");
  const apiCopyCurl = $("apiCopyCurl");
  const apiOutput = $("apiOutput");
  const toTopBtn = $("toTop");
  const footerHome = $("footerHome");
  const footerVideos = $("footerVideos");
  const footerApi = $("footerApi");
  const vTags = $("vTags");
  const tasteBtn = $("tasteBtn");
  const tasteBtnLabel = $("tasteBtnLabel");
  const tasteModal = $("tasteModal");
  const tasteBackdrop = $("tasteBackdrop");
  const tastePanel = $("tastePanel");
  const tasteClose = $("tasteClose");
  const tasteCountry = $("tasteCountry");
  const tasteDetected = $("tasteDetected");
  const tasteSignals = $("tasteSignals");
  const tasteDevice = $("tasteDevice");
  const tasteMediaBias = $("tasteMediaBias");
  const tasteBarPhoto = $("tasteBarPhoto");
  const tasteBarVideo = $("tasteBarVideo");
  const tastePhotoPct = $("tastePhotoPct");
  const tasteVideoPct = $("tasteVideoPct");
  const tasteTopics = $("tasteTopics");
  const tasteSeenCount = $("tasteSeenCount");
  const tasteReset = $("tasteReset");

  const STORE = {
    viewed: "pinora:v3:viewed",
    saved: "pinora:v3:saved",
    recents: "pinora:v3:recents",
    device: "ennvo:v1:device",
    taste: "ennvo:v1:taste",
  };
  const LIMIT = { viewed: 60, viewedShow: 18, saved: 500, recents: 8, seen: 300, topics: 80 };

  // ------------------------------------------------------------------ icons
  const SVG_NS = "http://www.w3.org/2000/svg";
  const ICON_PATHS = {
    search: ["M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z", "m20 20-3.6-3.6"],
    bookmark: ["M6 4h12a1 1 0 0 1 1 1v15l-7-4-7 4V5a1 1 0 0 1 1-1Z"],
    download: ["M12 3v12", "m7 11 5 5 5-5", "M5 20h14"],
    copy: ["M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7", "M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"],
    clock: ["M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z", "M12 7v5l3 2"],
    trash: ["M4 7h16", "M9 7V4h6v3", "m6 7 1 13h10l1-13"],
    volume: ["M4 9v6h4l5 4V5L8 9H4Z", "M16.5 8.5a5 5 0 0 1 0 7"],
    external: ["M14 4h6v6", "M20 4l-9 9", "M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"],
    image: ["M4 5h16v14H4z", "m4 16 5-5 4 4 3-3 4 4", "M9 9h.01"],
    refresh: ["M20 12a8 8 0 1 1-2.3-5.6", "M20 4v5h-5"],
    x: ["M6 6l12 12", "M18 6 6 18"],
    grid: ["M4 4h7v7H4z", "M13 4h7v7h-7z", "M4 13h7v7H4z", "M13 13h7v7h-7z"],
  };

  function icon(name, { fill = "none", sw = "2" } = {}) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", fill);
    svg.setAttribute("stroke", fill === "none" ? "currentColor" : "none");
    svg.setAttribute("stroke-width", sw);
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    for (const d of ICON_PATHS[name] || []) {
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    }
    return svg;
  }
  function playIcon(size = "11") {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", size);
    svg.setAttribute("height", size);
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", "M7 4.5v15l13-7.5Z");
    svg.appendChild(p);
    return svg;
  }

  // ------------------------------------------------------------------ small helpers
  const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  function isPinimg(raw) {
    if (typeof raw !== "string") return false;
    try {
      const u = new URL(raw);
      return u.protocol === "https:" && (u.hostname === "pinimg.com" || u.hostname.endsWith(".pinimg.com"));
    } catch { return false; }
  }
  function hostOf(raw) {
    try { return new URL(raw).hostname.replace(/^www\./, ""); } catch { return ""; }
  }
  function slugify(text, fallback) {
    const s = String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
    return s || fallback;
  }
  function debounce(fn, ms) {
    let t = 0;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  }

  let toastTimer = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  async function api(path, { signal } = {}) {
    let res;
    try {
      res = await fetch(path, { signal, headers: { Accept: "application/json" } });
    } catch (err) {
      if (err && err.name === "AbortError") throw err;
      const e = new Error("Network unreachable. Check your connection.");
      e.status = 0;
      throw e;
    }
    let body = null;
    try { body = await res.json(); } catch { /* ignore */ }
    if (!res.ok) {
      const e = new Error((body && body.error && body.error.message) || `Request failed (${res.status})`);
      e.status = res.status;
      throw e;
    }
    return body || {};
  }

  function readStore(key) {
    try {
      const raw = localStorage.getItem(key);
      const val = raw ? JSON.parse(raw) : [];
      return Array.isArray(val) ? val : [];
    } catch { return []; }
  }
  function writeStore(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
  }

  // ------------------------------------------------------------------ pin sanitizer
  function sanitizePin(raw) {
    if (!raw || typeof raw !== "object") return null;
    const id = typeof raw.id === "string" || typeof raw.id === "number" ? String(raw.id).slice(0, 120) : "";
    if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) return null;
    const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(n) : null; };
    const pick = (u) => (isPinimg(u) ? u : null);
    const image = pick(raw.image);
    if (!image) return null;
    const medium = pick(raw.medium) || image;
    const small = pick(raw.small) || medium;
    const thumbnail = pick(raw.thumbnail) || small;

    const vin = raw.video && typeof raw.video === "object" ? raw.video : null;
    const hls = vin && typeof vin.hls === "string" && isPinimg(vin.hls) && /\.m3u8(\?|$)/i.test(vin.hls) ? vin.hls : null;
    const mp4 = vin && typeof vin.mp4 === "string" && isPinimg(vin.mp4) && /\.mp4(\?|$)/i.test(vin.mp4) ? vin.mp4 : null;
    const vUrl = hls || mp4 || null;
    const isVideo = Boolean(vUrl);
    const video = isVideo ? {
      hls,
      mp4,
      url: vUrl,
      type: hls ? "hls" : "mp4",
      width: num(vin.width),
      height: num(vin.height),
      durationMs: num(vin.durationMs),
    } : null;

    const title = str(raw.title, 300);
    const description = str(raw.description, 1200);
    const altText = str(raw.altText, 240);
    const visualTags = Array.isArray(raw.visualTags)
      ? raw.visualTags.map((t) => str(t, 60)).filter(Boolean).slice(0, 10)
      : [];
    const reactionsRaw = Number(raw.reactions);
    const reactions = Number.isFinite(reactionsRaw) && reactionsRaw > 0 ? Math.round(reactionsRaw) : 0;

    const pinUrl = typeof raw.pinUrl === "string" && /^https:\/\/www\.pinterest\.com\/pin\/[A-Za-z0-9_-]+\/?$/.test(raw.pinUrl)
      ? raw.pinUrl
      : `https://www.pinterest.com/pin/${encodeURIComponent(id)}/`;

    let sourceUrl = null;
    if (typeof raw.sourceUrl === "string") {
      try { const u = new URL(raw.sourceUrl); if (u.protocol === "https:" || u.protocol === "http:") sourceUrl = u.href.slice(0, 1000); } catch { /* ignore */ }
    }
    let boardUrl = null;
    if (raw.board && typeof raw.board.url === "string") {
      try {
        const u = new URL(raw.board.url);
        if (u.protocol === "https:" && (u.hostname === "pinterest.com" || u.hostname.endsWith(".pinterest.com"))) boardUrl = u.href.slice(0, 600);
      } catch { /* ignore */ }
    }
    const boardId = raw.board && typeof raw.board.id === "string" && /^\d{5,25}$/.test(raw.board.id.trim())
      ? raw.board.id.trim()
      : null;
    const boardName = raw.board && typeof raw.board.name === "string" ? raw.board.name.trim().slice(0, 80) : "";
    const board = (boardName || boardId || boardUrl)
      ? { id: boardId, name: boardName, url: boardUrl }
      : null;
    const pinner = raw.pinner && (raw.pinner.name || raw.pinner.username)
      ? { name: str(raw.pinner.name, 80), username: str(raw.pinner.username, 60) }
      : null;

    return {
      id,
      title,
      description,
      altText,
      visualTags,
      reactions,
      image,
      medium,
      small,
      thumbnail,
      width: num(raw.width),
      height: num(raw.height),
      dominantColor: /^#[0-9a-fA-F]{3,8}$/.test(String(raw.dominantColor || "")) ? raw.dominantColor : null,
      pinUrl,
      sourceUrl,
      domain: str(raw.domain, 80) || (sourceUrl ? hostOf(sourceUrl) : ""),
      createdAt: typeof raw.createdAt === "string" ? raw.createdAt.slice(0, 40) : null,
      isVideo,
      video,
      pinner,
      board,
    };
  }

  function hasPlayableVideo(pin) {
    return Boolean(pin && pin.isVideo && pin.video && (pin.video.hls || pin.video.mp4));
  }
  function videoPrimaryUrl(pin) {
    if (!hasPlayableVideo(pin)) return "";
    return pin.video.mp4 || pin.video.hls || "";
  }

  // ------------------------------------------------------------------ curated chips + keywords
  const CHIPS = [
    { id: "home", label: "For you", mode: "home", icon: "grid" },
    { id: "photo", label: "Photos", mode: "search", q: "cinematic portrait photography", media: "photo" },
    { id: "video", label: "Videos", mode: "search", q: "cinematic video edit", media: "video", video: true },
    { id: "saved", label: "Saved", mode: "saved" },
    { id: "posters", label: "Posters", mode: "search", q: "graphic design poster typography" },
    { id: "birthday", label: "Birthday Edits", mode: "search", q: "happy birthday poster design" },
    { id: "prompts", label: "AI Prompts", mode: "search", q: "gemini ai photo editing prompt" },
    { id: "saree", label: "Desi & Saree", mode: "search", q: "bengali girl saree aesthetic" },
    { id: "fonts", label: "Typography", mode: "search", q: "rich fonts poster design" },
    { id: "frames", label: "Frames", mode: "search", q: "polaroid flower photo frame png" },
    { id: "music", label: "Music Cards", mode: "search", q: "music player overlay aesthetic" },
    { id: "surreal", label: "Surreal Art", mode: "search", q: "surreal aesthetic art" },
    { id: "cars", label: "Cars", mode: "search", q: "jdm car night edit" },
    { id: "anime", label: "Anime", mode: "search", q: "anime art aesthetic" },
    { id: "football", label: "Football", mode: "search", q: "football poster edit" },
    { id: "cricket", label: "Cricket", mode: "search", q: "cricket edit wallpaper" },
    { id: "islamic", label: "Islamic", mode: "search", q: "islamic aesthetic calligraphy" },
    { id: "fashion", label: "Streetwear", mode: "search", q: "streetwear outfit men" },
    { id: "nature", label: "Nature", mode: "search", q: "dark flower macro photography" },
    { id: "minimal", label: "Minimal", mode: "search", q: "minimalist logo design" },
  ];

  const TRENDING = [
    "happy birthday poster design", "gemini ai photo editing prompt", "graphic design poster typography",
    "bengali girl saree aesthetic", "music player overlay aesthetic", "rich fonts poster design",
    "polaroid flower photo frame png", "social media poster design", "cinematic portrait edit",
    "surreal aesthetic art", "football poster edit", "cricket edit wallpaper",
    "jdm car night edit video", "islamic aesthetic calligraphy", "bgmi gaming thumbnail", "rain aesthetic video",
  ];

  const SEEDS = [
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

  // ------------------------------------------------------------------ state
  const state = {
    mode: "home",
    q: "",
    media: "",
    boardRef: "",
    boardInfo: null,
    items: [],
    itemIds: new Set(),
    cardEls: new Map(),
    cursor: null,
    done: false,
    loading: false,
    prefetch: null,
    pageCount: 0,
    saved: [],
    viewed: [],
    recents: [],
    viewerList: [],
    viewerIndex: -1,
    viewerToken: 0,
    relatedCache: new Map(),
    hls: null,
    cleanupMedia: null,
  };

  let loadSeq = 0;
  let prefetchTimer = 0;
  let viewerOpen = false;
  let savedPendingSync = false;
  let dlSeq = 0;
  let lastFocusEl = null;

  // ------------------------------------------------------------------ suggestions
  let suggestItems = [];
  let suggestActive = -1;
  let suggestAbort = null;
  let suggestSeq = 0;
  let suggestTimer = 0;
  let suppressSuggest = false;
  let prefetchGen = 0;

  function setSearchClear() {
    searchClear.classList.toggle("show", searchInput.value.length > 0);
  }

  // ------------------------------------------------------------------ per-device taste & country engine
  const COUNTRY_NAMES = {
    BD: "Bangladesh",
    IN: "India",
    PK: "Pakistan",
    US: "United States",
    GB: "United Kingdom",
    JP: "Japan",
    KR: "South Korea",
    GLOBAL: "Global",
  };
  const TZ_TO_COUNTRY = {
    "Asia/Dhaka": "BD",
    "Asia/Kolkata": "IN",
    "Asia/Calcutta": "IN",
    "Asia/Karachi": "PK",
    "Asia/Tokyo": "JP",
    "Asia/Seoul": "KR",
    "Europe/London": "GB",
  };
  const TASTE_STOP = new Set([
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "have", "has",
    "you", "your", "into", "over", "near", "next", "very", "pin", "pins", "photo",
    "image", "picture", "aesthetic", "viral", "foryou", "fyp", "trending", "wallpaper",
    "background", "cute", "best", "nice", "new", "video", "videos", "idea", "ideas",
    "inspo", "inspiration", "untitled", "pinterest",
  ]);
  const HALF_LIFE_MS = 14 * 24 * 60 * 60 * 1000;

  let deviceId = "";
  let detectedCountry = "GLOBAL";
  let tasteModalOpen = false;
  let dwellTimer = null;
  let taste = {
    countryOverride: "AUTO",
    topics: {},
    photoScore: 0,
    videoScore: 0,
    signals: 0,
    seen: [],
    updatedAt: Date.now(),
  };

  function makeDeviceId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return `dev-${window.crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
    }
    return `dev-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
  }

  function guessCountryLocal() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      if (TZ_TO_COUNTRY[tz]) return TZ_TO_COUNTRY[tz];
      if (/^America\//.test(tz)) return "US";
    } catch { /* ignore */ }
    const lang = (navigator.language || "").toLowerCase();
    if (lang.includes("-bd") || lang.startsWith("bn")) return "BD";
    if (lang.includes("-in") || lang.startsWith("hi")) return "IN";
    if (lang.includes("-pk") || lang.startsWith("ur")) return "PK";
    if (lang.includes("-gb")) return "GB";
    if (lang.includes("-jp") || lang.startsWith("ja")) return "JP";
    if (lang.includes("-kr") || lang.startsWith("ko")) return "KR";
    if (lang.includes("-us")) return "US";
    return "BD";
  }

  function readObjStore(key) {
    try {
      const raw = localStorage.getItem(key);
      const val = raw ? JSON.parse(raw) : null;
      return val && typeof val === "object" && !Array.isArray(val) ? val : null;
    } catch { return null; }
  }

  function decayTaste() {
    const now = Date.now();
    const elapsed = Math.max(0, now - (Number(taste.updatedAt) || now));
    if (elapsed > 60 * 60 * 1000) {
      const factor = Math.pow(0.5, elapsed / HALF_LIFE_MS);
      const next = {};
      for (const [k, v] of Object.entries(taste.topics || {})) {
        const nv = Number(v) * factor;
        if (nv >= 0.35) next[k] = Number(nv.toFixed(2));
      }
      taste.topics = next;
      taste.photoScore = Number(((Number(taste.photoScore) || 0) * factor).toFixed(2));
      taste.videoScore = Number(((Number(taste.videoScore) || 0) * factor).toFixed(2));
      taste.updatedAt = now;
    }
  }

  function loadTaste() {
    try {
      const existing = localStorage.getItem(STORE.device);
      if (existing && /^[a-z0-9-]{6,40}$/i.test(existing)) deviceId = existing;
      else {
        deviceId = makeDeviceId();
        localStorage.setItem(STORE.device, deviceId);
      }
    } catch {
      deviceId = makeDeviceId();
    }
    detectedCountry = guessCountryLocal();
    const savedTaste = readObjStore(STORE.taste);
    if (savedTaste) {
      const co = String(savedTaste.countryOverride || "AUTO").toUpperCase();
      taste = {
        countryOverride: co === "AUTO" || COUNTRY_NAMES[co] ? co : "AUTO",
        topics: savedTaste.topics && typeof savedTaste.topics === "object" ? savedTaste.topics : {},
        photoScore: Number(savedTaste.photoScore) || 0,
        videoScore: Number(savedTaste.videoScore) || 0,
        signals: Number(savedTaste.signals) || 0,
        seen: Array.isArray(savedTaste.seen) ? savedTaste.seen.filter((x) => typeof x === "string").slice(-LIMIT.seen) : [],
        updatedAt: Number(savedTaste.updatedAt) || Date.now(),
      };
    }
    decayTaste();
  }

  const saveTasteSoon = debounce(() => {
    writeStore(STORE.taste, taste);
  }, 1200);

  function saveTasteNow() {
    writeStore(STORE.taste, taste);
  }

  function activeCountryCode() {
    if (taste.countryOverride && taste.countryOverride !== "AUTO" && COUNTRY_NAMES[taste.countryOverride]) {
      return taste.countryOverride;
    }
    return COUNTRY_NAMES[detectedCountry] ? detectedCountry : "GLOBAL";
  }

  function activeCountryName() {
    return COUNTRY_NAMES[activeCountryCode()] || "Global";
  }

  function addTopicWeight(rawTopic, weight) {
    const clean = String(rawTopic || "").toLowerCase().replace(/[^a-z0-9\s]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 48);
    if (!clean || clean.length < 3 || TASTE_STOP.has(clean)) return;
    const next = (Number(taste.topics[clean]) || 0) + weight;
    taste.topics[clean] = Number(Math.min(500, next).toFixed(2));
  }

  function pruneTopics() {
    const entries = Object.entries(taste.topics);
    if (entries.length <= LIMIT.topics) return;
    entries.sort((a, b) => b[1] - a[1]);
    taste.topics = Object.fromEntries(entries.slice(0, LIMIT.topics));
  }

  function pinTasteTerms(pin) {
    const out = [];
    if (Array.isArray(pin.visualTags) && pin.visualTags.length) {
      for (const t of pin.visualTags.slice(0, 4)) out.push(t);
    }
    if (out.length < 2 && pin.title) {
      const words = pin.title.toLowerCase().replace(/[^a-z0-9\s]+/g, " ").split(/\s+/).filter((w) => w.length > 2 && !TASTE_STOP.has(w));
      if (words.length >= 2) out.push(words.slice(0, 2).join(" "));
      else if (words.length === 1) out.push(words[0]);
    }
    if (out.length < 3 && pin.board && pin.board.name) out.push(pin.board.name);
    return out.slice(0, 4);
  }

  function syncTrackToApi(payload) {
    if (!deviceId) return;
    try {
      fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Device-Id": deviceId },
        body: JSON.stringify({ device: deviceId, country: activeCountryCode(), ...payload }),
        keepalive: true,
      }).catch(() => {});
    } catch { /* non-blocking best effort */ }
  }

  function recordPinTaste(kind, pin, weight) {
    if (!pin || !pin.id) return;
    const w = Number(weight) || 1;
    const terms = pinTasteTerms(pin);
    terms.forEach((t, i) => addTopicWeight(t, i === 0 ? w : w * 0.65));
    if (pin.isVideo) taste.videoScore = Number((taste.videoScore + w).toFixed(2));
    else taste.photoScore = Number((taste.photoScore + w).toFixed(2));
    taste.signals = (Number(taste.signals) || 0) + 1;
    taste.updatedAt = Date.now();
    pruneTopics();
    saveTasteSoon();
    syncTasteUI();
    if (kind === "save" || kind === "download") saveTasteNow();
    syncTrackToApi({
      event: kind,
      pinId: pin.id,
      title: pin.title || "",
      tags: Array.isArray(pin.visualTags) ? pin.visualTags.slice(0, 6) : [],
      boardName: pin.board && pin.board.name ? pin.board.name : "",
      media: pin.isVideo ? "video" : "photo",
      weight: w,
    });
  }

  function recordSearchTaste(query) {
    const clean = String(query || "").trim().slice(0, 60);
    if (!clean || clean.length < 3) return;
    addTopicWeight(clean, 4);
    taste.signals = (Number(taste.signals) || 0) + 1;
    taste.updatedAt = Date.now();
    pruneTopics();
    saveTasteSoon();
    syncTasteUI();
    syncTrackToApi({ event: "search", query: clean, weight: 4 });
  }

  function recordSeenPins(pins) {
    if (!Array.isArray(pins) || !pins.length) return;
    const set = new Set(taste.seen);
    let changed = false;
    for (const p of pins) {
      if (p && p.id && !set.has(p.id)) {
        set.add(p.id);
        taste.seen.push(p.id);
        changed = true;
      }
    }
    if (taste.seen.length > LIMIT.seen) {
      taste.seen = taste.seen.slice(-LIMIT.seen);
      changed = true;
    }
    if (changed) saveTasteSoon();
  }

  function topTasteEntries(limit = 6) {
    return Object.entries(taste.topics || {})
      .map(([k, v]) => [k, Number(v) || 0])
      .filter(([, v]) => v > 0.5)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit);
  }

  function topTasteTopics(limit = 5) {
    return topTasteEntries(limit).map(([k]) => k);
  }

  function currentMediaBias() {
    const total = taste.photoScore + taste.videoScore;
    if (total < 6) return "balanced";
    const videoRatio = taste.videoScore / total;
    if (videoRatio >= 0.52) return "video";
    if (videoRatio <= 0.22) return "photo";
    return "balanced";
  }

  function startDwell(pin) {
    flushDwell();
    if (!pin || !pin.id) return;
    dwellTimer = { pin, start: Date.now() };
  }

  function flushDwell() {
    if (!dwellTimer) return;
    const { pin, start } = dwellTimer;
    dwellTimer = null;
    const secs = (Date.now() - start) / 1000;
    if (secs >= 15) recordPinTaste("dwell", pin, 3);
    else if (secs >= 8) recordPinTaste("dwell", pin, 2);
    else if (secs >= 3) recordPinTaste("dwell", pin, 1);
  }

  function syncTasteUI() {
    const code = activeCountryCode();
    if (tasteBtnLabel) {
      tasteBtnLabel.textContent = taste.signals > 0 ? `${code} · ${taste.signals}` : code;
    }
    if (!tasteModalOpen) return;
    if (tasteCountry) tasteCountry.value = taste.countryOverride || "AUTO";
    if (tasteDetected) tasteDetected.textContent = `Detected: ${COUNTRY_NAMES[detectedCountry] || detectedCountry}`;
    if (tasteSignals) tasteSignals.textContent = String(taste.signals || 0);
    if (tasteDevice) tasteDevice.textContent = deviceId || "—";
    if (tasteSeenCount) tasteSeenCount.textContent = `${taste.seen.length} seen pin${taste.seen.length === 1 ? "" : "s"} filtered`;
    const total = taste.photoScore + taste.videoScore;
    const photoPct = total > 0 ? Math.round((taste.photoScore / total) * 100) : 50;
    const videoPct = 100 - photoPct;
    if (tasteBarPhoto) tasteBarPhoto.style.width = `${photoPct}%`;
    if (tasteBarVideo) tasteBarVideo.style.width = `${videoPct}%`;
    if (tastePhotoPct) tastePhotoPct.textContent = `Photos ${photoPct}%`;
    if (tasteVideoPct) tasteVideoPct.textContent = `Videos ${videoPct}%`;
    const bias = currentMediaBias();
    if (tasteMediaBias) tasteMediaBias.textContent = bias === "video" ? "Video boosted" : bias === "photo" ? "Photo boosted" : "Balanced";
    if (tasteTopics) {
      tasteTopics.textContent = "";
      const entries = topTasteEntries(10);
      if (!entries.length) {
        const p = document.createElement("p");
        p.className = "taste-empty";
        p.textContent = "Browse, open, watch, or save a few pins and this device will learn your exact style automatically.";
        tasteTopics.appendChild(p);
      } else {
        const frag = document.createDocumentFragment();
        for (const [topic, score] of entries) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "taste-topic";
          const lbl = document.createElement("span");
          lbl.textContent = topic;
          const sc = document.createElement("em");
          sc.textContent = String(Math.round(score));
          btn.append(lbl, sc);
          btn.addEventListener("click", () => {
            closeTasteModal();
            runSearch(topic, "");
            window.scrollTo({ top: 0, behavior: "smooth" });
          });
          frag.appendChild(btn);
        }
        tasteTopics.appendChild(frag);
      }
    }
  }

  function openTasteModal() {
    if (!tasteModal) return;
    tasteModalOpen = true;
    tasteModal.classList.remove("hidden");
    html.classList.add("locked");
    syncTasteUI();
    if (tastePanel) tastePanel.focus();
  }

  function closeTasteModal() {
    if (!tasteModal || !tasteModalOpen) return;
    tasteModalOpen = false;
    tasteModal.classList.add("hidden");
    if (!viewerOpen && !apiModalOpen) html.classList.remove("locked");
  }

  function resetTasteProfile() {
    taste = {
      countryOverride: taste.countryOverride || "AUTO",
      topics: {},
      photoScore: 0,
      videoScore: 0,
      signals: 0,
      seen: [],
      updatedAt: Date.now(),
    };
    saveTasteNow();
    syncTasteUI();
    if (deviceId) {
      fetch(`/api/profile/reset?device=${encodeURIComponent(deviceId)}`).catch(() => {});
    }
    toast("Algorithm reset for this device");
    if (state.mode === "home") {
      updateHead();
      startFeed();
    }
  }

  async function refreshGeoCountry() {
    try {
      const data = await api("/api/geo");
      if (data && data.country && COUNTRY_NAMES[data.country]) {
        const changed = data.country !== detectedCountry;
        detectedCountry = data.country;
        syncTasteUI();
        if (changed && taste.countryOverride === "AUTO" && state.mode === "home") {
          updateHead();
        }
      }
    } catch { /* keep local timezone guess */ }
  }

  function addRecent(q) {
    const clean = String(q || "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (!clean) return;
    const k = clean.toLowerCase();
    state.recents = [clean, ...state.recents.filter((r) => r.toLowerCase() !== k)].slice(0, LIMIT.recents);
    writeStore(STORE.recents, state.recents);
    recordSearchTaste(clean);
  }

  function localSuggestions(q) {
    const out = [];
    const seen = new Set();
    const push = (it) => {
      const k = it.text.toLowerCase();
      if (!k || seen.has(k)) return;
      seen.add(k);
      out.push(it);
    };
    for (const r of state.recents) if (r.toLowerCase().startsWith(q)) push({ text: r, label: "", image: null, source: "recent" });
    for (const s of SEEDS) if (s.startsWith(q)) push({ text: s, label: "", image: null, source: "curated" });
    for (const s of SEEDS) if (!s.startsWith(q) && s.includes(q)) push({ text: s, label: "", image: null, source: "curated" });
    return out.slice(0, 10);
  }

  function mergeSuggest(serverItems, localItems) {
    const out = [];
    const seen = new Set();
    for (const raw of [...serverItems, ...localItems]) {
      if (!raw || typeof raw !== "object") continue;
      const text = str(raw.text, 80).replace(/\s+/g, " ");
      if (!text) continue;
      const k = text.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({
        text,
        label: str(raw.label, 40),
        image: isPinimg(raw.image) ? raw.image : null,
        source: typeof raw.source === "string" ? raw.source.slice(0, 20) : "pinterest",
      });
      if (out.length >= 10) break;
    }
    return out;
  }

  function highlightText(text, q) {
    const frag = document.createDocumentFragment();
    const lower = text.toLowerCase();
    const i = q ? lower.indexOf(q) : -1;
    if (i < 0) { frag.appendChild(document.createTextNode(text)); return frag; }
    if (i > 0) frag.appendChild(document.createTextNode(text.slice(0, i)));
    const b = document.createElement("b");
    b.textContent = text.slice(i, i + q.length);
    frag.appendChild(b);
    if (i + q.length < text.length) frag.appendChild(document.createTextNode(text.slice(i + q.length)));
    return frag;
  }

  function resetSuggestPanel() {
    suggestPanel.textContent = "";
    suggestItems = [];
    suggestActive = -1;
    searchInput.removeAttribute("aria-activedescendant");
  }

  function ensureSuggestOpen() {
    suggestPanel.classList.add("open");
    searchInput.setAttribute("aria-expanded", "true");
  }

  function closeSuggest() {
    suggestPanel.classList.remove("open");
    searchInput.setAttribute("aria-expanded", "false");
    suggestActive = -1;
    searchInput.removeAttribute("aria-activedescendant");
  }

  function addSuggestHead(text, actionLabel, onAction) {
    const h = document.createElement("div");
    h.className = "sugg-head";
    const s = document.createElement("span");
    s.textContent = text;
    h.appendChild(s);
    if (actionLabel) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = actionLabel;
      btn.addEventListener("click", (e) => { e.stopPropagation(); onAction(); });
      h.appendChild(btn);
    }
    suggestPanel.appendChild(h);
  }

  function makeSuggestRow(it, q) {
    const idx = suggestItems.length;
    suggestItems.push(it);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sugg-item";
    b.id = "sugg-opt-" + idx;
    b.setAttribute("role", "option");
    b.dataset.q = it.text;

    const ico = document.createElement("span");
    ico.className = "sugg-ico";
    if (it.image) {
      const img = document.createElement("img");
      img.src = it.image;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      ico.appendChild(img);
    } else {
      ico.appendChild(icon(it.source === "recent" ? "clock" : it.source === "trending" ? "grid" : "search"));
    }
    const txt = document.createElement("span");
    txt.className = "sugg-text";
    txt.appendChild(highlightText(it.text, q));
    b.append(ico, txt);

    const tagText = it.source === "trending" ? "Trending" : it.label;
    if (tagText) {
      const tag = document.createElement("span");
      tag.className = "sugg-tag";
      tag.textContent = tagText;
      b.appendChild(tag);
    }
    return b;
  }

  function renderLocalSuggestPanel() {
    const raw = searchInput.value;
    const q = raw.trim().toLowerCase();
    resetSuggestPanel();
    if (!q) {
      if (state.recents.length) {
        addSuggestHead("Recent searches", "Clear", () => {
          state.recents = [];
          writeStore(STORE.recents, state.recents);
          renderLocalSuggestPanel();
          ensureSuggestOpen();
          searchInput.focus();
        });
        for (const r of state.recents.slice(0, 6)) {
          suggestPanel.appendChild(makeSuggestRow({ text: r, label: "", image: null, source: "recent" }, ""));
        }
        const sep = document.createElement("div");
        sep.className = "sugg-sep";
        suggestPanel.appendChild(sep);
      }
      addSuggestHead("Trending now");
      for (const t of TRENDING.slice(0, 10)) {
        suggestPanel.appendChild(makeSuggestRow({ text: t, label: "", image: null, source: "trending" }, ""));
      }
      return;
    }
    const local = localSuggestions(q);
    if (local.length) {
      addSuggestHead("Suggestions");
      for (const it of local) suggestPanel.appendChild(makeSuggestRow(it, q));
    } else {
      addSuggestHead("Search");
      suggestPanel.appendChild(makeSuggestRow({ text: raw.trim().slice(0, 80), label: "Search", image: null, source: "query" }, q));
    }
  }

  function renderServerSuggestPanel(q, items) {
    resetSuggestPanel();
    addSuggestHead("Suggestions");
    for (const it of items) suggestPanel.appendChild(makeSuggestRow(it, q));
  }

  function requestServerSuggest(q) {
    clearTimeout(suggestTimer);
    suggestTimer = setTimeout(async () => {
      if (suggestAbort) suggestAbort.abort();
      suggestAbort = new AbortController();
      const seq = ++suggestSeq;
      try {
        const data = await api(`/api/suggest?q=${encodeURIComponent(q)}&limit=9`, { signal: suggestAbort.signal });
        if (seq !== suggestSeq) return;
        if (document.activeElement !== searchInput) return;
        if (searchInput.value.trim().toLowerCase() !== q) return;
        const merged = mergeSuggest(data.suggestions || [], localSuggestions(q));
        if (!merged.length) return;
        renderServerSuggestPanel(q, merged);
      } catch { /* aborted or offline — local rows remain */ }
    }, 140);
  }

  function setSuggestActive(rows) {
    rows.forEach((r, i) => r.classList.toggle("active", i === suggestActive));
    const cur = rows[suggestActive];
    if (cur) {
      searchInput.setAttribute("aria-activedescendant", cur.id);
      cur.scrollIntoView({ block: "nearest" });
    } else {
      searchInput.removeAttribute("aria-activedescendant");
    }
  }

  function openSuggestFromInput() {
    renderLocalSuggestPanel();
    ensureSuggestOpen();
    const q = searchInput.value.trim().toLowerCase();
    if (q.length >= 2) requestServerSuggest(q);
  }

  function pickSuggestion(text) {
    const q = String(text || "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (!q) return;
    searchInput.value = q;
    setSearchClear();
    closeSuggest();
    addRecent(q);
    runSearch(q, "");
    searchInput.blur();
  }

  // ------------------------------------------------------------------ chips + mode
  function buildChips() {
    const frag = document.createDocumentFragment();
    for (const c of CHIPS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (c.video ? " chip-video" : "");
      b.dataset.chip = c.id;
      if (c.icon) b.appendChild(icon(c.icon));
      else if (c.video) b.appendChild(playIcon("13"));
      else if (c.mode === "saved") b.appendChild(icon("bookmark"));
      const label = document.createElement("span");
      label.textContent = c.label;
      b.appendChild(label);
      if (c.id === "saved") {
        const cnt = document.createElement("span");
        cnt.className = "count";
        cnt.id = "chipSavedCount";
        cnt.hidden = true;
        b.appendChild(cnt);
      }
      b.addEventListener("click", () => {
        if (c.mode === "home") setMode({ mode: "home" });
        else if (c.mode === "saved") setMode({ mode: "saved" });
        else setMode({ mode: "search", q: c.q, media: c.media || "" });
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      frag.appendChild(b);
    }
    chipsEl.appendChild(frag);
  }

  function activeChipId() {
    if (state.mode === "home") return "home";
    if (state.mode === "saved") return "saved";
    if (state.mode === "search") {
      const q = state.q.toLowerCase();
      const media = state.media || "";
      const hit = CHIPS.find((c) => c.mode === "search" && c.q.toLowerCase() === q && (c.media || "") === media);
      return hit ? hit.id : "";
    }
    return "";
  }

  function syncChips() {
    const active = activeChipId();
    let activeEl = null;
    chipsEl.querySelectorAll(".chip").forEach((el) => {
      const on = el.dataset.chip === active;
      el.classList.toggle("active", on);
      el.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) activeEl = el;
    });
    if (activeEl) activeEl.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function syncSearchInputFromState() {
    if (state.mode === "search") searchInput.value = state.q;
    else if (state.mode === "home") searchInput.value = "";
    else if (state.mode === "board") searchInput.value = "";
    setSearchClear();
  }

  function syncUrl() {
    const p = new URLSearchParams();
    if (state.mode === "search") {
      p.set("q", state.q);
      if (state.media === "video" || state.media === "photo") p.set("media", state.media);
    } else if (state.mode === "board") {
      p.set("board", state.boardRef);
    }
    const qs = p.toString();
    try { history.replaceState(null, "", qs ? `/?${qs}` : "/"); } catch { /* file:// or sandbox */ }
  }

  function updateHead() {
    const chipId = activeChipId();
    const chip = CHIPS.find((c) => c.id === chipId);
    let title = "For you";
    let sub = "";
    if (state.mode === "home") {
      title = "Ideas for you";
      const countryName = activeCountryName();
      sub = taste.signals > 0
        ? `Tailored for you · ${countryName} · ${taste.signals} signal${taste.signals === 1 ? "" : "s"}`
        : `${countryName} picks, refreshed through the day`;
    } else if (state.mode === "saved") {
      title = "Saved";
      sub = state.saved.length ? `${state.saved.length} pin${state.saved.length === 1 ? "" : "s"}` : "";
    } else if (state.mode === "board") {
      const b = state.boardInfo;
      title = b && b.name ? b.name : "Board";
      sub = b ? `${b.pinCount ? b.pinCount + " pins · " : ""}@${b.username || ""}` : (state.done ? "Board couldn't be loaded" : "Loading board…");
    } else {
      title = chip ? chip.label : `“${state.q}”`;
      const n = state.items.length;
      if (state.media === "video") sub = `Videos${n ? ` · ${n}${state.done ? "" : "+"}` : ""}`;
      else if (state.media === "photo") sub = `Photos${n ? ` · ${n}${state.done ? "" : "+"}` : ""}`;
      else if (n || state.done) sub = `${n}${state.done ? "" : "+"} idea${n === 1 && state.done ? "" : "s"}`;
    }
    feedTitle.textContent = title;
    feedSub.textContent = sub;
    syncTasteUI();
    document.title = `${title.replace(/[“”]/g, "")} · Ennvo Lab`;
  }

  function runSearch(q, media = "") {
    const clean = String(q || "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (!clean) return;
    setMode({ mode: "search", q: clean, media });
  }

  function setMode(next, { skipUrl = false } = {}) {
    state.mode = next.mode;
    state.q = String(next.q || "").trim().slice(0, 120);
    state.media = next.mode === "search" && (next.media === "video" || next.media === "photo") ? next.media : "";
    state.boardRef = next.mode === "board" ? String(next.boardRef || "") : "";
    closeSuggest();
    syncSearchInputFromState();
    syncChips();
    renderViewedShelf();
    if (!skipUrl) syncUrl();
    startFeed();
  }

  // ------------------------------------------------------------------ empty / sentinel
  function hideEmpty() {
    emptyEl.classList.add("hidden");
  }

  function showEmpty({ iconName = "image", title, text = "", actionLabel = "", onAction = null }) {
    emptyEl.textContent = "";
    const ico = document.createElement("div");
    ico.className = "empty-ico";
    ico.appendChild(icon(iconName));
    const h = document.createElement("h3");
    h.textContent = title;
    emptyEl.append(ico, h);
    if (text) {
      const p = document.createElement("p");
      p.textContent = text;
      emptyEl.appendChild(p);
    }
    if (actionLabel && onAction) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn";
      btn.style.marginTop = "16px";
      btn.textContent = actionLabel;
      btn.addEventListener("click", onAction);
      emptyEl.appendChild(btn);
    }
    emptyEl.classList.remove("hidden");
  }

  function setSentinel(kind, note = "") {
    sentinel.textContent = "";
    if (kind === "loading") {
      const sp = document.createElement("div");
      sp.className = "spinner";
      sp.setAttribute("aria-label", "Loading more ideas");
      sentinel.appendChild(sp);
    } else if (kind === "end") {
      const e = document.createElement("span");
      e.className = "end-note";
      e.textContent = "You're all caught up — fresh ideas load when you refresh.";
      sentinel.appendChild(e);
    } else if (kind === "note") {
      const e = document.createElement("span");
      e.className = "end-note";
      e.textContent = note;
      sentinel.appendChild(e);
    }
  }

  // ------------------------------------------------------------------ masonry engine
  const masonry = { cols: [], heights: [], gap: 14, count: 0 };
  const SK_HEIGHTS = [330, 420, 260, 390, 300, 460, 340, 280, 410, 310, 370, 250];

  function pinRatio(pin) {
    let ratio = (pin.width || 3) / (pin.height || 4);
    if (!Number.isFinite(ratio) || ratio <= 0) ratio = 0.75;
    return clamp(ratio, 0.52, 1.6);
  }

  function masonryColsWanted() {
    const w = grid.clientWidth || window.innerWidth || 900;
    const gap = w < 640 ? 10 : 14;
    return { count: clamp(Math.floor((w + gap) / (272 + gap)), 2, 6), gap };
  }

  function resetMasonry() {
    const { count, gap } = masonryColsWanted();
    masonry.count = count;
    masonry.gap = gap;
    masonry.cols = [];
    masonry.heights = [];
    grid.textContent = "";
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const col = document.createElement("div");
      col.className = "masonry-col";
      masonry.cols.push(col);
      masonry.heights.push(0);
      frag.appendChild(col);
    }
    grid.appendChild(frag);
  }

  function masonryColWidth() {
    const w = grid.clientWidth || 900;
    const inner = w - masonry.gap * (masonry.count - 1);
    return inner > 0 ? inner / masonry.count : 260;
  }

  function placeInShortestCol(el, estHeight) {
    if (!masonry.cols.length) resetMasonry();
    let best = 0;
    for (let i = 1; i < masonry.cols.length; i++) {
      if (masonry.heights[i] < masonry.heights[best]) best = i;
    }
    masonry.cols[best].appendChild(el);
    masonry.heights[best] += estHeight + masonry.gap;
  }

  function estimateCardHeight(pin) {
    return masonryColWidth() / pinRatio(pin);
  }

  function layoutCardsInMasonry() {
    resetMasonry();
    for (const pin of state.items) {
      const el = state.cardEls.get(pin.id);
      if (el) placeInShortestCol(el, estimateCardHeight(pin));
    }
  }

  function renderSkeletons(count = 10) {
    resetMasonry();
    for (let i = 0; i < count; i++) {
      const d = document.createElement("div");
      d.className = "sk-card";
      const h = SK_HEIGHTS[i % SK_HEIGHTS.length];
      d.style.height = h + "px";
      placeInShortestCol(d, h);
    }
  }

  function pinimgWidth(url) {
    try {
      const m = new URL(url).pathname.match(/^\/(\d+)x/);
      if (m) return Number(m[1]) || null;
      if (/\/originals\//.test(url)) return 1200;
    } catch { /* ignore */ }
    return null;
  }

  function cardSrcSet(pin) {
    const entries = [];
    const seen = new Set();
    for (const [url, fallbackW] of [[pin.thumbnail, 236], [pin.small, 474], [pin.medium, 736]]) {
      if (!url || seen.has(url) || /\/originals\//.test(url)) continue;
      seen.add(url);
      entries.push({ url, w: pinimgWidth(url) || fallbackW });
    }
    if (entries.length < 2) return "";
    entries.sort((a, b) => a.w - b.w);
    return entries.map((e) => `${e.url} ${e.w}w`).join(", ");
  }

  function bestCardSrc(pin) {
    // Prefer 474x for instant decoding & silky 60-120fps scrolling (srcset handles Retina)
    for (const u of [pin.small, pin.medium, pin.thumbnail, pin.image]) {
      if (u && !/\/originals\//.test(u)) return u;
    }
    return pin.image;
  }

  function buildCard(pin, eagerIndex) {
    const card = document.createElement("article");
    card.className = "card";
    card.dataset.id = pin.id;

    const media = document.createElement("div");
    media.className = "card-media";
    media.style.aspectRatio = String(pinRatio(pin));
    if (pin.dominantColor) media.style.backgroundColor = pin.dominantColor;

    const sk = document.createElement("div");
    sk.className = "card-skeleton";

    const img = document.createElement("img");
    img.className = "card-img";
    img.alt = pin.title || "Pin idea";
    img.decoding = "async";
    img.draggable = false;
    if (eagerIndex < 6) {
      img.loading = "eager";
      if (eagerIndex < 4) img.fetchPriority = "high";
    } else {
      img.loading = "lazy";
    }
    const srcset = cardSrcSet(pin);
    if (srcset) {
      img.srcset = srcset;
      img.sizes = "(max-width: 520px) 47vw, (max-width: 960px) 30vw, 270px";
    }
    img.addEventListener("load", () => {
      media.classList.add("ready");
      img.classList.add("loaded");
    }, { once: true });
    img.addEventListener("error", () => {
      if (img.src !== pin.image) {
        img.removeAttribute("srcset");
        img.src = pin.image;
        return;
      }
      media.classList.add("ready");
      if (!media.querySelector(".card-fallback")) {
        const fb = document.createElement("div");
        fb.className = "card-fallback";
        const label = document.createElement("span");
        label.textContent = (pin.title || "Media unavailable").slice(0, 48);
        fb.append(icon("image"), label);
        media.appendChild(fb);
      }
      img.style.display = "none";
    });
    img.src = bestCardSrc(pin);
    media.append(sk, img);

    if (pin.isVideo) {
      const badge = document.createElement("span");
      badge.className = "card-badge";
      badge.append(playIcon("11"), document.createTextNode("Video"));
      media.appendChild(badge);
    }

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const bm = document.createElement("button");
    bm.type = "button";
    bm.className = "icon-btn bm";
    bm.dataset.saveId = pin.id;
    bm.setAttribute("aria-label", "Save pin");
    bm.setAttribute("aria-pressed", "false");
    bm.appendChild(icon("bookmark"));
    bm.addEventListener("click", (e) => { e.stopPropagation(); toggleSave(pin); });

    const dl = document.createElement("button");
    dl.type = "button";
    dl.className = "icon-btn dl";
    dl.setAttribute("aria-label", pin.isVideo ? "Download video" : "Download photo");
    dl.appendChild(icon("download"));
    dl.addEventListener("click", (e) => { e.stopPropagation(); quickDownload(pin, dl); });

    actions.append(bm, dl);

    const cap = document.createElement("div");
    cap.className = "card-cap";
    cap.textContent = pin.title || "";

    media.append(actions, cap);
    media.addEventListener("click", () => openViewerFromFeed(pin.id));
    card.appendChild(media);
    media._pin = pin;
    return card;
  }

  function openViewerFromFeed(id) {
    const idx = state.items.findIndex((p) => p.id === id);
    if (idx < 0) return;
    openViewer(state.items, idx);
  }

  // ------------------------------------------------------------------ feed engine
  function applyPage(page, replace) {
    const list = Array.isArray(page.items) ? page.items : [];
    if (replace) {
      resetMasonry();
      state.items = [];
      state.itemIds = new Set();
      state.cardEls = new Map();
      hideEmpty();
    }
    if (page.board) state.boardInfo = page.board;
    let added = 0;
    const pageShown = state.items.length; // 0 means first visible batch gets eager treatment
    for (const raw of list) {
      const pin = sanitizePin(raw);
      if (!pin || state.itemIds.has(pin.id)) continue;
      state.itemIds.add(pin.id);
      const idx = state.items.length;
      state.items.push(pin);
      const el = buildCard(pin, pageShown === 0 ? idx : 99);
      state.cardEls.set(pin.id, el);
      placeInShortestCol(el, estimateCardHeight(pin));
      added++;
    }
    syncSavedUI();
    if (state.mode === "home" && added > 0) {
      recordSeenPins(state.items.slice(-added));
    }
    state.cursor = page.cursor ?? null;
    if (!state.cursor) state.done = true;
    updateHead();
    return added;
  }

  function fetchPage(cursor) {
    if (state.mode === "home") {
      const p = new URLSearchParams({
        limit: "28",
        cursor: String(cursor ?? "0"),
        country: activeCountryCode(),
      });
      if (deviceId) p.set("device", deviceId);
      const topics = topTasteTopics(5);
      if (topics.length) p.set("topics", topics.join(","));
      const bias = currentMediaBias();
      if (bias !== "balanced") p.set("mediaBias", bias);
      if (taste.seen.length) p.set("seen", taste.seen.slice(-100).join(","));
      return api(`/api/home?${p.toString()}`);
    }
    if (state.mode === "search") {
      const p = new URLSearchParams({ q: state.q, limit: "24", country: activeCountryCode() });
      if (deviceId) p.set("device", deviceId);
      if (state.media === "video" || state.media === "photo") p.set("media", state.media);
      if (cursor) p.set("cursor", String(cursor));
      return api(`/api/search?${p.toString()}`);
    }
    if (state.mode === "board") {
      const p = new URLSearchParams({ url: state.boardRef, limit: "25" });
      if (cursor) p.set("cursor", String(cursor));
      return api(`/api/board?${p.toString()}`);
    }
    return Promise.reject(new Error("No feed for this view"));
  }

  function cancelPrefetch() {
    prefetchGen++;
    clearTimeout(prefetchTimer);
    state.prefetch = null;
  }

  async function fetchAndApply(seq, replace) {
    let emptyRounds = 0;
    for (;;) {
      let page;
      try {
        page = await fetchPage(state.cursor);
      } catch (err) {
        if (seq !== loadSeq) return false;
        state.loading = false;
        if (replace && state.items.length === 0) {
          resetMasonry();
          grid.textContent = "";
          state.done = true;
          setSentinel("idle");
          showEmpty({
            iconName: "refresh",
            title: "Couldn't load ideas",
            text: (err && err.message) || "Something went wrong. Give it another go.",
            actionLabel: "Try again",
            onAction: () => startFeed(),
          });
          updateHead();
        } else {
          state.done = true;
          setSentinel("note", "Couldn't load more ideas right now — try again in a moment.");
        }
        return false;
      }
      if (seq !== loadSeq) return false;
      const added = applyPage(page, replace);
      replace = false;
      if (added > 0 || state.done || !state.cursor) break;
      if (++emptyRounds >= 3) { state.done = true; break; }
    }
    return true;
  }

  function schedulePrefetch(seq) {
    clearTimeout(prefetchTimer);
    if (state.done || state.mode === "saved" || !state.cursor) return;
    const gen = ++prefetchGen;
    const cursor = state.cursor;
    prefetchTimer = setTimeout(async () => {
      if (gen !== prefetchGen || seq !== loadSeq || state.loading || state.done || state.prefetch) return;
      try {
        const page = await fetchPage(cursor);
        if (gen === prefetchGen && seq === loadSeq && state.cursor === cursor && !state.loading && !state.done && !state.prefetch) {
          state.prefetch = { seq, page };
        }
      } catch { /* prefetch is best-effort */ }
    }, 350);
  }

  function maybeFill(seq) {
    requestAnimationFrame(() => {
      if (seq !== loadSeq || state.loading || state.done || viewerOpen) return;
      if (sentinel.getBoundingClientRect().top < window.innerHeight + 600) loadMore();
    });
  }

  function afterPage(seq) {
    if (seq !== loadSeq) return;
    updateHead();
    if (state.items.length === 0) {
      setSentinel("idle");
      if (state.mode === "search") {
        showEmpty({ iconName: "search", title: `No ideas for “${state.q}” yet`, text: "Try a shorter keyword, or explore one of the topics above." });
      } else if (state.mode === "board") {
        showEmpty({ iconName: "grid", title: "This board came back empty", text: "No pins came back from that board. Check the link and try again." });
      } else {
        showEmpty({ iconName: "image", title: "No ideas came back", text: "Give it another try in a moment.", actionLabel: "Refresh", onAction: () => startFeed() });
      }
      return;
    }
    if (state.done) { setSentinel("end"); return; }
    setSentinel("idle");
    schedulePrefetch(seq);
    maybeFill(seq);
  }

  async function startFeed() {
    const seq = ++loadSeq;
    cancelPrefetch();
    state.loading = false;
    state.done = false;
    state.cursor = null;
    state.items = [];
    state.itemIds = new Set();
    state.cardEls = new Map();
    state.boardInfo = null;
    if (state.mode === "saved") {
      refreshSavedView();
      return;
    }
    renderSkeletons(10);
    hideEmpty();
    setSentinel("idle");
    updateHead();
    state.loading = true;
    let ok = false;
    try {
      ok = await fetchAndApply(seq, true);
    } finally {
      if (seq === loadSeq) state.loading = false;
    }
    if (ok && seq === loadSeq) afterPage(seq);
  }

  const MAX_FEED_ITEMS = 320;

  async function loadMore() {
    if (state.mode === "saved" || state.loading || state.done) return;
    if (state.items.length >= MAX_FEED_ITEMS) {
      state.done = true;
      setSentinel("end");
      return;
    }
    const seq = loadSeq;
    if (state.prefetch && state.prefetch.seq === seq) {
      const page = state.prefetch.page;
      cancelPrefetch();
      state.loading = true;
      setSentinel("loading");
      try {
        applyPage(page, false);
      } finally {
        if (seq === loadSeq) state.loading = false;
      }
      if (seq !== loadSeq) return;
      afterPage(seq);
      return;
    }
    cancelPrefetch();
    state.loading = true;
    setSentinel("loading");
    let ok = false;
    try {
      ok = await fetchAndApply(seq, false);
    } finally {
      if (seq === loadSeq) state.loading = false;
    }
    if (ok && seq === loadSeq) afterPage(seq);
  }

  // ------------------------------------------------------------------ saved
  function isSaved(id) {
    return state.saved.some((p) => p.id === id);
  }

  function syncViewerSaveButton(pin) {
    const on = isSaved(pin.id);
    vSave.classList.toggle("saved", on);
    vSave.setAttribute("aria-pressed", on ? "true" : "false");
    vSave.setAttribute("aria-label", on ? "Remove from Saved" : "Save pin");
    vSave.textContent = "";
    vSave.appendChild(icon("bookmark"));
    const span = document.createElement("span");
    span.className = "lbl";
    span.textContent = on ? "Saved" : "Save";
    vSave.appendChild(span);
  }

  function syncSavedUI() {
    const n = state.saved.length;
    savedCount.textContent = String(n);
    savedCount.classList.toggle("show", n > 0);
    savedBtn.classList.toggle("active", state.mode === "saved");
    savedBtn.setAttribute("aria-pressed", state.mode === "saved" ? "true" : "false");
    const chipCnt = $("chipSavedCount");
    if (chipCnt) {
      chipCnt.textContent = String(n);
      chipCnt.hidden = n === 0;
    }
    for (const btn of state.cardEls.values()) {
      const bm = btn.querySelector(".bm");
      if (!bm) continue;
      const on = isSaved(bm.dataset.saveId);
      bm.classList.toggle("saved", on);
      bm.setAttribute("aria-pressed", on ? "true" : "false");
      bm.setAttribute("aria-label", on ? "Remove from Saved" : "Save pin");
    }
    const pin = currentViewerPin();
    if (viewerOpen && pin) syncViewerSaveButton(pin);
  }

  function refreshSavedView() {
    cancelPrefetch();
    state.loading = false;
    state.done = true;
    state.cursor = null;
    state.items = [];
    state.itemIds = new Set();
    state.cardEls = new Map();
    resetMasonry();
    hideEmpty();
    setSentinel("idle");
    state.saved.forEach((pin, idx) => {
      state.items.push(pin);
      state.itemIds.add(pin.id);
      const el = buildCard(pin, idx);
      state.cardEls.set(pin.id, el);
      placeInShortestCol(el, estimateCardHeight(pin));
    });
    if (!state.saved.length) {
      showEmpty({
        iconName: "bookmark",
        title: "Nothing saved yet",
        text: "Tap the bookmark on any pin and it will wait for you right here.",
      });
    }
    syncSavedUI();
    updateHead();
  }

  function toggleSave(pin) {
    if (!pin || !pin.id) return;
    const clean = sanitizePin(pin);
    if (!clean) return;
    const i = state.saved.findIndex((p) => p.id === clean.id);
    if (i >= 0) {
      state.saved.splice(i, 1);
      toast("Removed from Saved");
    } else {
      state.saved.unshift(clean);
      if (state.saved.length > LIMIT.saved) state.saved.length = LIMIT.saved;
      recordPinTaste("save", clean, 6);
      toast("Saved — find it under Saved");
    }
    writeStore(STORE.saved, state.saved);
    syncSavedUI();
    if (state.mode === "saved") {
      if (viewerOpen) savedPendingSync = true;
      else refreshSavedView();
    }
  }

  function onSavedBtnClick() {
    if (state.mode === "saved") setMode({ mode: "home" });
    else setMode({ mode: "saved" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ------------------------------------------------------------------ recently viewed
  function addViewed(pin) {
    const clean = sanitizePin(pin);
    if (!clean) return;
    const before = state.viewed.map((p) => p.id).join(",");
    state.viewed = [clean, ...state.viewed.filter((p) => p.id !== clean.id)].slice(0, LIMIT.viewed);
    writeStore(STORE.viewed, state.viewed);
    const after = state.viewed.map((p) => p.id).join(",");
    if (before !== after) renderViewedShelf();
  }

  function renderViewedShelf() {
    const show = state.mode === "home" && state.viewed.length > 0;
    homeShelf.classList.toggle("hidden", !show);
    viewedCount.textContent = state.viewed.length ? `· ${state.viewed.length}` : "";
    if (!show) return;
    const list = state.viewed.slice(0, LIMIT.viewedShow);
    const frag = document.createDocumentFragment();
    list.forEach((pin, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "shelf-item";
      b.style.backgroundColor = pin.dominantColor || "#1a1a22";
      b.setAttribute("aria-label", `View ${pin.title || "recent pin"} again`);
      const img = document.createElement("img");
      img.alt = pin.title || "Recently viewed pin";
      img.loading = "lazy";
      img.decoding = "async";
      img.src = pin.thumbnail || pin.small || pin.medium;
      img.addEventListener("error", () => { if (img.src !== pin.medium) img.src = pin.medium; }, { once: false });
      const fade = document.createElement("span");
      fade.className = "shelf-fade";
      b.append(img, fade);
      if (pin.isVideo) {
        const pl = document.createElement("span");
        pl.className = "shelf-play";
        pl.appendChild(playIcon("11"));
        b.appendChild(pl);
      }
      if (pin.title) {
        const t = document.createElement("span");
        t.className = "shelf-title";
        t.textContent = pin.title;
        b.appendChild(t);
      }
      b.addEventListener("click", () => openViewer(list, idx));
      frag.appendChild(b);
    });
    viewedRow.textContent = "";
    viewedRow.appendChild(frag);
  }

  function clearViewed() {
    state.viewed = [];
    writeStore(STORE.viewed, state.viewed);
    renderViewedShelf();
    updateHead();
    toast("Recently viewed cleared");
  }

  // ------------------------------------------------------------------ downloads
  function imageExt(url) {
    try {
      const m = new URL(url).pathname.match(/\.(jpe?g|png|gif|webp|avif)$/i);
      return m ? m[1].toLowerCase().replace("jpeg", "jpg") : "jpg";
    } catch { return "jpg"; }
  }
  function downloadName(pin, isVideo) {
    const base = slugify(pin.title, `${isVideo ? "video" : "pin"}-${String(pin.id).slice(-8)}`);
    return base + (isVideo ? ".mp4" : "." + imageExt(pin.image));
  }
  function imageDlUrl(pin) {
    return `/api/download?url=${encodeURIComponent(pin.image)}&name=${encodeURIComponent(slugify(pin.title, `pin-${String(pin.id).slice(-8)}`))}`;
  }
  function videoDlUrl(pin) {
    const src = videoPrimaryUrl(pin);
    return `/api/video?url=${encodeURIComponent(src)}&name=${encodeURIComponent(slugify(pin.title, `video-${String(pin.id).slice(-8)}`))}`;
  }

  function quickDownload(pin, btn) {
    if (!pin) return;
    const isVideo = hasPlayableVideo(pin);
    recordPinTaste("download", pin, 5);
    const a = document.createElement("a");
    a.href = isVideo ? videoDlUrl(pin) : imageDlUrl(pin);
    a.download = "";
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (btn) {
      btn.classList.add("busy");
      setTimeout(() => btn.classList.remove("busy"), 1600);
    }
    toast(isVideo ? "Video download started — check your downloads" : "Photo download started — check your downloads");
  }

  function renderDownloadButton(pin) {
    const isVideo = hasPlayableVideo(pin);
    vDownload.disabled = false;
    vDownload.classList.remove("done", "failed");
    vDownload.dataset.pin = pin.id;
    vDownload.dataset.dl = "";
    delete vDownload.dataset.busy;
    vDownload.textContent = "";
    vDownload.appendChild(icon("download"));
    const span = document.createElement("span");
    span.id = "vDlLabel";
    span.textContent = isVideo ? "Save video" : "Download";
    vDownload.appendChild(span);
  }

  function resetDownloadButton() {
    const pin = currentViewerPin();
    if (!pin) return;
    const isVideo = hasPlayableVideo(pin);
    vDownload.classList.remove("done", "failed");
    const label = $("vDlLabel");
    if (label) label.textContent = isVideo ? "Save video" : "Download";
  }

  async function handleViewerDownload() {
    const pin = currentViewerPin();
    if (!pin) return;
    const btn = vDownload;
    if (btn.dataset.busy === "1") return;
    const isVideo = hasPlayableVideo(pin);
    recordPinTaste("download", pin, 5);
    const token = String(++dlSeq);
    btn.dataset.dl = token;
    btn.dataset.busy = "1";
    btn.disabled = true;
    btn.classList.remove("done", "failed");
    const stale = () => btn.dataset.dl !== token;
    const setLabel = (t) => {
      if (stale()) return;
      const label = $("vDlLabel");
      if (label) label.textContent = t;
    };
    setLabel(isVideo ? "Preparing…" : "Downloading…");
    const url = isVideo ? videoDlUrl(pin) : imageDlUrl(pin);
    const filename = downloadName(pin, isVideo);
    try {
      const res = await fetch(url, { headers: { Accept: "*/*" } });
      if (!res.ok) {
        let msg = `Download failed (${res.status})`;
        try { const j = await res.json(); if (j && j.error && j.error.message) msg = j.error.message; } catch { /* ignore */ }
        throw new Error(msg);
      }
      const total = Number(res.headers.get("content-length")) || 0;
      const type = res.headers.get("content-type") || "application/octet-stream";
      const chunks = [];
      let received = 0;
      if (res.body && res.body.getReader) {
        const reader = res.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.length;
          if (isVideo) {
            if (total) setLabel("Saving… " + Math.min(100, Math.round((received / total) * 100)) + "%");
            else setLabel("Saving… " + (received / 1048576).toFixed(1) + " MB");
          }
        }
      } else {
        const buf = new Uint8Array(await res.arrayBuffer());
        chunks.push(buf);
        received = buf.length;
      }
      const blob = new Blob(chunks, { type });
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 10000);
      toast(`${isVideo ? "Video" : "Photo"} saved to your device`);
      if (!stale()) {
        btn.classList.add("done");
        setLabel("Saved");
        btn.dataset.busy = "";
        btn.disabled = false;
        setTimeout(() => { if (!stale() && btn.classList.contains("done")) resetDownloadButton(); }, 3000);
      }
    } catch (err) {
      toast((err && err.message) || "Download failed — try again");
      if (!stale()) {
        btn.classList.add("failed");
        setLabel("Failed — retry");
        btn.dataset.busy = "";
        btn.disabled = false;
        setTimeout(() => { if (!stale() && btn.classList.contains("failed")) resetDownloadButton(); }, 2600);
      }
    }
  }

  // ------------------------------------------------------------------ board helpers
  function boardRefFromUrl(url) {
    try {
      const u = new URL(url);
      if (!(u.hostname === "pinterest.com" || u.hostname.endsWith(".pinterest.com"))) return "";
      const parts = u.pathname.split("/").filter(Boolean).map(decodeURIComponent);
      if (parts.length < 2) return "";
      return `${parts[0]}/${parts[1]}`;
    } catch { return ""; }
  }

  function openBoardRef(ref) {
    if (!ref) return;
    closeViewer();
    setMode({ mode: "board", boardRef: ref });
    window.scrollTo({ top: 0 });
  }

  // ------------------------------------------------------------------ viewer media
  function currentViewerPin() {
    return viewerOpen ? state.viewerList[state.viewerIndex] || null : null;
  }

  function cleanupViewerMedia() {
    if (state.hls) {
      try { state.hls.destroy(); } catch { /* ignore */ }
      state.hls = null;
    }
    if (typeof state.cleanupMedia === "function") {
      try { state.cleanupMedia(); } catch { /* ignore */ }
      state.cleanupMedia = null;
    }
    const v = vStage.querySelector("video");
    if (v) {
      try { v.pause(); v.removeAttribute("src"); v.load(); } catch { /* ignore */ }
    }
    vStage.textContent = "";
  }

  function showMediaError(msg, pin) {
    const box = document.createElement("div");
    box.className = "v-err";
    const p = document.createElement("span");
    p.textContent = msg;
    const a = document.createElement("a");
    a.href = pin.pinUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer nofollow";
    a.textContent = "Open on Pinterest";
    box.append(p, a);
    vStage.appendChild(box);
  }

  function renderImageStage(pin, token, spinner) {
    const img = new Image();
    img.className = "v-img";
    img.alt = pin.title || "Pin idea";
    img.decoding = "async";
    img.onload = () => {
      if (token !== state.viewerToken) return;
      img.classList.add("show");
      spinner.remove();
      // Preload the higher-res file, then swap in place with zero flicker.
      const hiSrc = window.innerWidth >= 900 ? pin.image : pin.medium;
      if (hiSrc && hiSrc !== img.src) {
        const hi = new Image();
        hi.decoding = "async";
        hi.onload = () => {
          if (token !== state.viewerToken) return;
          img.src = hi.src;
        };
        hi.src = hiSrc;
      }
    };
    img.onerror = () => {
      if (token !== state.viewerToken) return;
      if (img.src !== pin.image) { img.src = pin.image; return; }
      spinner.remove();
      showMediaError("This image couldn't load here.", pin);
    };
    img.src = pin.medium || pin.image;
    vStage.insertBefore(img, spinner);
  }

  function renderVideoStage(pin, token, spinner) {
    const video = document.createElement("video");
    video.className = "v-video";
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.controls = true;
    video.preload = "metadata";
    video.setAttribute("aria-label", pin.title || "Video pin");
    vStage.insertBefore(video, spinner);

    const unmute = document.createElement("button");
    unmute.type = "button";
    unmute.className = "v-unmute";
    unmute.appendChild(icon("volume"));
    const ul = document.createElement("span");
    ul.textContent = "Tap for sound";
    unmute.appendChild(ul);
    let unmuteTracked = false;
    unmute.addEventListener("click", (e) => {
      e.stopPropagation();
      video.muted = false;
      video.volume = 1;
      unmute.classList.add("hidden");
      if (!unmuteTracked) {
        unmuteTracked = true;
        recordPinTaste("unmute", pin, 3);
      }
      video.play().catch(() => {});
    });
    vStage.appendChild(unmute);

    const onPlaying = () => spinner.remove();
    video.addEventListener("playing", onPlaying);
    video.addEventListener("loadeddata", onPlaying);
    video.addEventListener("volumechange", () => {
      if (!video.muted) unmute.classList.add("hidden");
    });

    const startPlayback = () => { video.play().catch(() => {}); };
    const playDirectMp4 = () => {
      if (!pin.video || !pin.video.mp4 || token !== state.viewerToken) return false;
      video.src = pin.video.mp4;
      video.addEventListener("loadedmetadata", () => { if (token === state.viewerToken) startPlayback(); }, { once: true });
      video.addEventListener("error", () => {
        if (token !== state.viewerToken) return;
        spinner.remove();
        unmute.classList.add("hidden");
        showMediaError("This video couldn't play here.", pin);
      }, { once: true });
      return true;
    };

    if (pin.video && pin.video.hls) {
      const proxySrc = `/api/hls?url=${encodeURIComponent(pin.video.hls)}`;
      const Hls = window.Hls;
      if (Hls && Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          capLevelToPlayerSize: true,
          maxBufferLength: 24,
          backBufferLength: 10,
          startLevel: -1,
        });
        state.hls = hls;
        state.cleanupMedia = () => { try { hls.destroy(); } catch { /* ignore */ } };
        let netRetries = 0;
        let mediaRetries = 0;
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (token === state.viewerToken) startPlayback();
        });
        hls.on(Hls.Events.ERROR, (_ev, data) => {
          if (!data || !data.fatal || token !== state.viewerToken) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR && netRetries < 1) { netRetries++; hls.startLoad(); return; }
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRetries < 1) { mediaRetries++; hls.recoverMediaError(); return; }
          if (state.hls === hls) { try { hls.destroy(); } catch { /* ignore */ } state.hls = null; }
          if (playDirectMp4()) return;
          spinner.remove();
          unmute.classList.add("hidden");
          showMediaError("This video couldn't play here.", pin);
        });
        hls.loadSource(proxySrc);
        hls.attachMedia(video);
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = proxySrc;
        video.addEventListener("loadedmetadata", () => { if (token === state.viewerToken) startPlayback(); }, { once: true });
        video.addEventListener("error", () => {
          if (token !== state.viewerToken) return;
          if (playDirectMp4()) return;
          spinner.remove();
          unmute.classList.add("hidden");
          showMediaError("This video couldn't play here.", pin);
        }, { once: true });
      } else if (!playDirectMp4()) {
        spinner.remove();
        unmute.classList.add("hidden");
        video.remove();
        showMediaError("Video playback isn't supported in this browser.", pin);
      }
    } else if (!playDirectMp4()) {
      spinner.remove();
      unmute.classList.add("hidden");
      video.remove();
      showMediaError("This video couldn't play here.", pin);
    }
  }

  function renderViewerMedia(pin, token) {
    cleanupViewerMedia();
    const color = pin.dominantColor || "#262633";
    vAmbient.style.background = `radial-gradient(closest-side, ${color}, transparent 78%)`;
    const spinner = document.createElement("div");
    spinner.className = "v-spinner";
    vStage.appendChild(spinner);
    if (hasPlayableVideo(pin)) renderVideoStage(pin, token, spinner);
    else renderImageStage(pin, token, spinner);
  }

  // ------------------------------------------------------------------ viewer related
  const STOP_WORDS = new Set([
    "aesthetic", "the", "a", "an", "and", "of", "for", "with", "in", "on", "to", "my", "your",
    "ideas", "idea", "inspiration", "inspo", "wallpaper", "background", "backgrounds", "cute",
    "best", "top", "new", "viral", "trending", "pin", "pins", "video", "videos", "this", "that",
    "from", "it", "is", "are", "at", "by", "or", "you", "me",
  ]);

  function cleanQueryWords(text, max = 3) {
    const words = String(text || "").toLowerCase().replace(/[^a-z0-9\s]+/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w));
    return words.slice(0, max).join(" ");
  }

  function relatedQuery(pin) {
    const fromTitle = cleanQueryWords(pin.title, 3);
    if (fromTitle) return fromTitle;
    const fromBoard = cleanQueryWords(pin.board && pin.board.name, 3);
    if (fromBoard) return fromBoard;
    return "aesthetic";
  }

  let relatedAbort = null;

  async function fetchRelatedList(pin, signal) {
    const cacheKey = `${pin.id}:${activeCountryCode()}`;
    const cached = state.relatedCache.get(cacheKey);
    if (cached) return cached;

    const tags = Array.isArray(pin.visualTags) ? pin.visualTags.slice(0, 6) : [];
    const q = relatedQuery(pin);
    const params = new URLSearchParams({
      q: tags[0] || q || "aesthetic",
      exclude: pin.id,
      limit: "14",
      country: activeCountryCode(),
    });
    if (tags.length) params.set("tags", tags.join(","));
    if (pin.altText) params.set("alt", pin.altText.slice(0, 200));
    if (pin.board && pin.board.id) params.set("boardId", pin.board.id);
    if (pin.dominantColor) params.set("color", pin.dominantColor);
    if (pin.width && pin.height) params.set("aspect", (pin.width / pin.height).toFixed(2));
    params.set("media", pin.isVideo ? "video" : "photo");

    let items = [];
    try {
      const data = await api(`/api/related?${params.toString()}`, { signal });
      items = (Array.isArray(data.items) ? data.items : []).map(sanitizePin).filter((p) => p && p.id !== pin.id);
    } catch (err) {
      if (err && err.name === "AbortError") throw err;
      items = [];
    }

    if (items.length < 4 && pin.board && pin.board.name) {
      const bq = cleanQueryWords(pin.board.name, 3);
      if (bq && bq !== q) {
        try {
          const data = await api(`/api/related?q=${encodeURIComponent(bq)}&exclude=${encodeURIComponent(pin.id)}&limit=14&country=${encodeURIComponent(activeCountryCode())}`, { signal });
          const more = (Array.isArray(data.items) ? data.items : []).map(sanitizePin).filter((p) => p && p.id !== pin.id);
          const seen = new Set(items.map((x) => x.id));
          for (const m of more) {
            if (!seen.has(m.id)) { seen.add(m.id); items.push(m); }
          }
        } catch (err) {
          if (err && err.name === "AbortError") throw err;
        }
      }
    }

    const finalList = items.slice(0, 14);
    if (finalList.length) {
      state.relatedCache.set(cacheKey, finalList);
      if (state.relatedCache.size > 120) state.relatedCache.delete(state.relatedCache.keys().next().value);
    }
    return finalList;
  }

  function renderRelatedSkeletons() {
    vRelated.textContent = "";
    vRelCount.textContent = "";
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 6; i++) {
      const d = document.createElement("div");
      d.className = "rel-sk";
      frag.appendChild(d);
    }
    vRelated.appendChild(frag);
  }

  function renderRelatedList(items, pin, token) {
    vRelated.textContent = "";
    vRelCount.textContent = items.length ? `${items.length} match${items.length === 1 ? "" : "es"}` : "";
    if (!items.length) {
      const e = document.createElement("div");
      e.className = "rel-empty";
      e.textContent = "No more ideas like this one yet.";
      vRelated.appendChild(e);
      return;
    }
    const frag = document.createDocumentFragment();
    items.forEach((p, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "rel-card";
      b.style.backgroundColor = p.dominantColor || "#1a1a22";
      b.setAttribute("aria-label", p.title ? `Open ${p.title} like this` : "Open similar pin");
      const img = document.createElement("img");
      img.alt = p.title || "";
      img.loading = "lazy";
      img.decoding = "async";
      img.src = p.thumbnail || p.small || p.medium;
      img.addEventListener("load", () => img.classList.add("loaded"), { once: true });
      const onErr = () => {
        if (img.src !== p.medium) img.src = p.medium;
        else img.removeEventListener("error", onErr);
      };
      img.addEventListener("error", onErr);
      b.appendChild(img);
      if (p.isVideo) {
        const pl = document.createElement("span");
        pl.className = "rel-play";
        pl.appendChild(playIcon("10"));
        b.appendChild(pl);
      }
      if (p.title) {
        const t = document.createElement("span");
        t.className = "rel-title";
        t.textContent = p.title;
        b.appendChild(t);
      }
      b.addEventListener("click", () => {
        recordPinTaste("related", p, 3);
        if (token === state.viewerToken) openViewer(items, i);
      });
      frag.appendChild(b);
    });
    vRelated.appendChild(frag);
  }

  async function loadRelatedFor(pin, token) {
    if (relatedAbort) {
      try { relatedAbort.abort(); } catch { /* ignore */ }
      relatedAbort = null;
    }
    const cacheKey = `${pin.id}:${activeCountryCode()}`;
    const cached = state.relatedCache.get(cacheKey);
    if (cached) {
      renderRelatedList(cached.filter((p) => p.id !== pin.id), pin, token);
      return;
    }
    renderRelatedSkeletons();
    const ctrl = new AbortController();
    relatedAbort = ctrl;
    try {
      const list = (await fetchRelatedList(pin, ctrl.signal)).filter((p) => p.id !== pin.id);
      if (token !== state.viewerToken) return;
      renderRelatedList(list, pin, token);
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (token !== state.viewerToken) return;
      renderRelatedList([], pin, token);
    } finally {
      if (relatedAbort === ctrl) relatedAbort = null;
    }
  }

  // ------------------------------------------------------------------ viewer render
  function renderMeta(pin) {
    vMeta.textContent = "";
    const person = pin.pinner || {};
    const display = person.name || person.username || "Pinterest creator";
    const av = document.createElement("span");
    av.className = "v-avatar";
    av.textContent = (display.trim().charAt(0) || "P").toUpperCase();
    const info = document.createElement("div");
    info.className = "v-person";
    const strong = document.createElement("strong");
    strong.textContent = display;
    info.appendChild(strong);
    if (person.username) {
      const u = document.createElement("span");
      u.textContent = "@" + person.username;
      info.appendChild(u);
    }
    vMeta.append(av, info);
    if (pin.board && pin.board.url) {
      const ref = boardRefFromUrl(pin.board.url);
      if (ref) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "v-open-pin v-board-chip";
        b.title = `Open board: ${pin.board.name}`;
        b.textContent = pin.board.name;
        b.addEventListener("click", () => openBoardRef(ref));
        vMeta.appendChild(b);
      }
    }
    const open = document.createElement("a");
    open.className = "v-open-pin";
    open.href = pin.pinUrl;
    open.target = "_blank";
    open.rel = "noopener noreferrer nofollow";
    open.textContent = "Open pin";
    vMeta.appendChild(open);
  }

  function renderViewer() {
    const pin = currentViewerPin();
    if (!pin) return;
    const token = ++state.viewerToken;
    addViewed(pin);
    vScroll.scrollTop = 0;
    const total = state.viewerList.length;
    vPrev.disabled = state.viewerIndex <= 0;
    vNext.disabled = state.viewerIndex >= total - 1;

    vSource.textContent = "";
    const dot = document.createElement("span");
    dot.className = "dot";
    dot.textContent = ((pin.domain || "P").trim().charAt(0) || "P").toUpperCase();
    const label = document.createElement("span");
    label.textContent = pin.domain || "Pinterest";
    vSource.append(dot, label);

    vTitle.textContent = pin.title || "Untitled idea";
    const desc = (pin.description || "").trim();
    vDesc.textContent = desc;
    vDesc.classList.remove("open");
    vDesc.classList.toggle("hidden", !desc);
    vMoreDesc.classList.add("hidden");
    vMoreDesc.textContent = "Show more";
    if (desc.length > 190) vMoreDesc.classList.remove("hidden");

    vLink.textContent = "";
    if (pin.sourceUrl) {
      try {
        const u = new URL(pin.sourceUrl);
        const shown = (u.hostname.replace(/^www\./, "") + (u.pathname !== "/" ? u.pathname : "")).slice(0, 64);
        vLink.appendChild(icon("external"));
        vLink.appendChild(document.createTextNode(shown));
        vLink.href = pin.sourceUrl;
        vLink.classList.remove("hidden");
      } catch {
        vLink.classList.add("hidden");
        vLink.removeAttribute("href");
      }
    } else {
      vLink.classList.add("hidden");
      vLink.removeAttribute("href");
    }

    renderMeta(pin);
    if (vTags) {
      vTags.textContent = "";
      const tags = Array.isArray(pin.visualTags) ? pin.visualTags.slice(0, 6) : [];
      if (tags.length) {
        const frag = document.createDocumentFragment();
        for (const t of tags) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "v-tag";
          b.textContent = t;
          b.addEventListener("click", () => {
            addRecent(t);
            closeViewer();
            runSearch(t, "");
            window.scrollTo({ top: 0, behavior: "smooth" });
          });
          frag.appendChild(b);
        }
        vTags.appendChild(frag);
        vTags.classList.remove("hidden");
      } else {
        vTags.classList.add("hidden");
      }
    }
    recordPinTaste("open", pin, 2);
    startDwell(pin);
    renderDownloadButton(pin);
    syncViewerSaveButton(pin);
    renderRelatedSkeletons();
    renderViewerMedia(pin, token);
    loadRelatedFor(pin, token);
  }

  // ------------------------------------------------------------------ viewer open / close / nav
  function openViewer(list, index) {
    const pins = (Array.isArray(list) ? list : []).slice(0, 100).filter((p) => p && p.id && p.image && isPinimg(p.image));
    if (!pins.length) return;
    if (!viewerOpen) lastFocusEl = document.activeElement;
    viewerOpen = true;
    state.viewerList = pins;
    state.viewerIndex = clamp(Number(index) || 0, 0, pins.length - 1);
    viewer.classList.remove("hidden");
    html.classList.add("locked");
    renderViewer();
    try { viewerPanel.focus({ preventScroll: true }); } catch { viewerPanel.focus(); }
  }

  function closeViewer() {
    if (!viewerOpen) return;
    flushDwell();
    viewerOpen = false;
    state.viewerToken++;
    cleanupViewerMedia();
    viewer.classList.add("hidden");
    html.classList.remove("locked");
    if (lastFocusEl && typeof lastFocusEl.focus === "function" && document.contains(lastFocusEl)) {
      try { lastFocusEl.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
    lastFocusEl = null;
    if (savedPendingSync && state.mode === "saved") {
      savedPendingSync = false;
      refreshSavedView();
    }
  }

  function stepViewer(delta) {
    if (!viewerOpen) return;
    const next = state.viewerIndex + delta;
    if (next < 0 || next >= state.viewerList.length) return;
    flushDwell();
    state.viewerIndex = next;
    renderViewer();
  }

  async function copyPinLink() {
    const pin = currentViewerPin();
    if (!pin) return;
    try {
      await navigator.clipboard.writeText(pin.pinUrl);
      toast("Pin link copied");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = pin.pinUrl;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        toast("Pin link copied");
      } catch {
        toast("Couldn't copy link");
      }
      ta.remove();
    }
  }

  // ------------------------------------------------------------------ events
  function bindEvents() {
    brandLink.addEventListener("click", (e) => {
      e.preventDefault();
      setMode({ mode: "home" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    savedBtn.addEventListener("click", onSavedBtnClick);
    clearViewedBtn.addEventListener("click", clearViewed);

    // suggestions
    suggestPanel.addEventListener("mousedown", (e) => {
      if (e.target.closest(".sugg-item, .sugg-head button")) e.preventDefault();
    });
    document.addEventListener("pointerdown", (e) => {
      if (!e.target.closest || !e.target.closest(".search-wrap")) closeSuggest();
    }, true);

    searchInput.addEventListener("focus", () => {
      if (!suppressSuggest) openSuggestFromInput();
    });
    searchInput.addEventListener("blur", () => {
      suppressSuggest = false;
      setTimeout(() => {
        if (document.activeElement !== searchInput) closeSuggest();
      }, 130);
    });
    searchInput.addEventListener("input", () => {
      suppressSuggest = false;
      suggestSeq++;
      clearTimeout(suggestTimer);
      if (suggestAbort) { try { suggestAbort.abort(); } catch { /* ignore */ } }
      setSearchClear();
      renderLocalSuggestPanel();
      ensureSuggestOpen();
      const q = searchInput.value.trim().toLowerCase();
      if (q.length >= 2) requestServerSuggest(q);
    });
    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!suggestPanel.classList.contains("open")) openSuggestFromInput();
        const rows = Array.from(suggestPanel.querySelectorAll(".sugg-item"));
        if (!rows.length) return;
        e.preventDefault();
        const dir = e.key === "ArrowDown" ? 1 : -1;
        suggestActive = suggestActive < 0
          ? (dir === 1 ? 0 : rows.length - 1)
          : (suggestActive + dir + rows.length) % rows.length;
        setSuggestActive(rows);
      } else if (e.key === "Enter") {
        if (suggestPanel.classList.contains("open") && suggestActive >= 0) {
          const rows = suggestPanel.querySelectorAll(".sugg-item");
          const row = rows[suggestActive];
          if (row) {
            e.preventDefault();
            pickSuggestion(row.dataset.q || "");
          }
        }
      } else if (e.key === "Escape") {
        if (suggestPanel.classList.contains("open")) {
          e.preventDefault();
          e.stopPropagation();
          closeSuggest();
        }
      } else if (e.key === "Tab") {
        closeSuggest();
      }
    });
    searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const raw = searchInput.value.trim().replace(/\s+/g, " ").slice(0, 120);
      if (!raw) {
        openSuggestFromInput();
        return;
      }
      closeSuggest();
      addRecent(raw);
      const keepVideo = state.mode === "search" && state.media === "video" && raw.toLowerCase() === state.q.toLowerCase();
      runSearch(raw, keepVideo ? "video" : "");
      searchInput.blur();
    });
    searchClear.addEventListener("click", () => {
      searchInput.value = "";
      setSearchClear();
      suggestSeq++;
      clearTimeout(suggestTimer);
      if (suggestAbort) { try { suggestAbort.abort(); } catch { /* ignore */ } }
      searchInput.focus();
      openSuggestFromInput();
    });

    // viewer
    viewerBackdrop.addEventListener("click", closeViewer);
    vClose.addEventListener("click", closeViewer);
    vPrev.addEventListener("click", () => stepViewer(-1));
    vNext.addEventListener("click", () => stepViewer(1));
    vDownload.addEventListener("click", handleViewerDownload);
    vSave.addEventListener("click", () => {
      const pin = currentViewerPin();
      if (pin) toggleSave(pin);
    });
    vCopy.addEventListener("click", copyPinLink);
    vMoreDesc.addEventListener("click", () => {
      const open = vDesc.classList.toggle("open");
      vMoreDesc.textContent = open ? "Show less" : "Show more";
    });

    // swipe between pins on touch screens
    let touchStart = null;
    viewerMedia.addEventListener("touchstart", (e) => {
      if (!viewerOpen || e.touches.length !== 1) { touchStart = null; return; }
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, target: e.target };
    }, { passive: true });
    viewerMedia.addEventListener("touchend", (e) => {
      if (!touchStart || !viewerOpen) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      const startedOn = touchStart.target;
      touchStart = null;
      if (startedOn && startedOn.closest && startedOn.closest("video, button, a")) return;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) stepViewer(dx < 0 ? 1 : -1);
    }, { passive: true });

    // keyboard
    document.addEventListener("keydown", (e) => {
      if (tasteModalOpen) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeTasteModal();
        }
        return;
      }
      if (apiModalOpen) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeApiModal();
        }
        return;
      }
      if (!viewerOpen) {
        if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement !== searchInput) {
          const t = e.target;
          if (t && t.closest && t.closest("input, textarea, select, [contenteditable='true']")) return;
          e.preventDefault();
          searchInput.focus();
        }
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        closeViewer();
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        const t = e.target;
        if (t && t.closest && t.closest("input, textarea, select, video, [contenteditable='true']")) return;
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        stepViewer(e.key === "ArrowRight" ? 1 : -1);
      }
    });

    // responsive masonry relayout on breakpoint changes
    const relayout = debounce(() => {
      if (!state.items.length) return;
      if (masonryColsWanted().count !== masonry.count) layoutCardsInMasonry();
    }, 160);
    window.addEventListener("resize", relayout);
    window.addEventListener("orientationchange", relayout);

    // infinite scroll (generous margin for zero-pause scrolling)
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (en.isIntersecting) { loadMore(); break; }
      }
    }, { rootMargin: "900px 0px" });
    io.observe(sentinel);

    // back-to-top button (rAF throttled)
    if (toTopBtn) {
      let ticking = false;
      window.addEventListener("scroll", () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          toTopBtn.classList.toggle("show", window.scrollY > 520);
          ticking = false;
        });
      }, { passive: true });
      toTopBtn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    // footer shortcuts
    if (footerHome) footerHome.addEventListener("click", () => { setMode({ mode: "home" }); window.scrollTo({ top: 0, behavior: "smooth" }); });
    if (footerVideos) footerVideos.addEventListener("click", () => { runSearch("aesthetic video", "video"); window.scrollTo({ top: 0, behavior: "smooth" }); });
    if (footerApi) footerApi.addEventListener("click", openApiModal);

    // API Explorer controls
    if (apiBtn) apiBtn.addEventListener("click", openApiModal);
    if (apiClose) apiClose.addEventListener("click", closeApiModal);
    if (apiBackdrop) apiBackdrop.addEventListener("click", closeApiModal);
    if (apiForm) apiForm.addEventListener("submit", (e) => { e.preventDefault(); runApiExplorer(); });
    if (apiCopyUrl) apiCopyUrl.addEventListener("click", () => copyText(fullApiUrl(), "URL copied"));
    if (apiCopyCurl) apiCopyCurl.addEventListener("click", () => copyText(`curl -s "${fullApiUrl()}"`, "cURL copied"));

    // Personalization & Country controls
    if (tasteBtn) tasteBtn.addEventListener("click", openTasteModal);
    if (tasteClose) tasteClose.addEventListener("click", closeTasteModal);
    if (tasteBackdrop) tasteBackdrop.addEventListener("click", closeTasteModal);
    if (tasteCountry) {
      tasteCountry.addEventListener("change", () => {
        taste.countryOverride = tasteCountry.value || "AUTO";
        saveTasteNow();
        syncTasteUI();
        updateHead();
        toast(`Region set to ${taste.countryOverride === "AUTO" ? `Auto (${activeCountryName()})` : activeCountryName()}`);
        if (state.mode === "home") startFeed();
      });
    }
    if (tasteReset) tasteReset.addEventListener("click", resetTasteProfile);
    window.addEventListener("beforeunload", () => {
      flushDwell();
      saveTasteNow();
    });
  }

  // ------------------------------------------------------------------ API Explorer
  const API_ENDPOINTS = [
    { path: "/api/home?limit=6&cursor=0&country=BD", desc: "Personalized & country-aware home feed" },
    { path: "/api/search?q=happy%20birthday%20poster&country=BD&sort=popular&limit=6", desc: "Search + country + sort (popular/video)" },
    { path: "/api/search?q=cinematic%20video%20edit&country=BD&limit=4&media=video", desc: "Video-only search (HLS + MP4)" },
    { path: "/api/search?q=bengali%20saree&country=BD&limit=6&media=photo", desc: "Photo-only regional search" },
    { path: "/api/related?q=happy%20birthday%20poster&tags=Birthday%20Greeting%20Poster&country=BD&limit=6", desc: "Same-design visual similarity match" },
    { path: "/api/track?device=demo-device&event=search&query=birthday%20poster&country=BD", desc: "Track events per device (GET or POST)" },
    { path: "/api/profile?device=demo-device", desc: "Live device taste profile & analytics" },
    { path: "/api/categories?country=BD", desc: "All regional categories & topics" },
    { path: "/api/trending?country=BD", desc: "Country trending queries & topics" },
    { path: "/api/suggest?q=poster&country=BD&limit=8", desc: "Country-aware ranked suggestions" },
    { path: "/api/geo", desc: "Detected country, language & regions" },
    { path: "/api/feed?type=home&country=BD&limit=6", desc: "Unified A-to-Z feed router" },
    { path: "/api/board?url=nasa/humans-in-space&limit=6", desc: "Board feed by user/slug or URL" },
    { path: "/api/health", desc: "Service health, cache & tracked devices" },
    { path: "/api", desc: "Full JSON endpoint manifest (v4)" },
  ];

  let apiModalOpen = false;
  let apiBuilt = false;

  function fullApiUrl() {
    const raw = (apiUrlInput ? apiUrlInput.value : "").trim() || "/api/health";
    const path = raw.startsWith("/") ? raw : `/${raw}`;
    return `${location.origin}${path}`;
  }

  async function copyText(text, okMsg) {
    try {
      await navigator.clipboard.writeText(text);
      toast(okMsg);
    } catch {
      toast("Couldn't copy");
    }
  }

  function buildApiList() {
    if (apiBuilt || !apiList) return;
    apiBuilt = true;
    const frag = document.createDocumentFragment();
    API_ENDPOINTS.forEach((ep, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "api-ep" + (idx === 0 ? " active" : "");
      const code = document.createElement("code");
      code.textContent = ep.path.split("?")[0];
      const desc = document.createElement("span");
      desc.textContent = ep.desc;
      btn.append(code, desc);
      btn.addEventListener("click", () => {
        apiList.querySelectorAll(".api-ep").forEach((el) => el.classList.remove("active"));
        btn.classList.add("active");
        if (apiUrlInput) apiUrlInput.value = ep.path;
        runApiExplorer();
      });
      frag.appendChild(btn);
    });
    apiList.appendChild(frag);
    if (apiUrlInput) apiUrlInput.value = API_ENDPOINTS[0].path;
  }

  async function runApiExplorer() {
    if (!apiUrlInput || !apiOutput || !apiStats || !apiRunBtn) return;
    const raw = apiUrlInput.value.trim();
    if (!raw.startsWith("/api")) {
      apiStats.textContent = "Path must start with /api";
      return;
    }
    apiRunBtn.disabled = true;
    apiRunBtn.textContent = "Running…";
    apiStats.textContent = "Requesting…";
    const t0 = performance.now();
    try {
      const res = await fetch(raw, { headers: { Accept: "application/json" } });
      const elapsed = Math.round(performance.now() - t0);
      const cache = res.headers.get("X-Cache") || "";
      const serverMs = res.headers.get("X-Response-Time") || "";
      const text = await res.text();
      let formatted = text;
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2);
      } catch { /* plain text */ }
      if (formatted.length > 24000) formatted = `${formatted.slice(0, 24000)}\n… (truncated)`;
      apiOutput.textContent = formatted;
      const parts = [`HTTP ${res.status}`, `${elapsed}ms`];
      if (serverMs) parts.push(`server ${serverMs}`);
      if (cache) parts.push(`cache ${cache}`);
      apiStats.textContent = parts.join(" · ");
    } catch (err) {
      apiOutput.textContent = String(err && err.message ? err.message : "Request failed");
      apiStats.textContent = "Request failed";
    } finally {
      apiRunBtn.disabled = false;
      apiRunBtn.textContent = "Run";
    }
  }

  function openApiModal() {
    if (!apiModal) return;
    buildApiList();
    apiModalOpen = true;
    apiModal.classList.remove("hidden");
    html.classList.add("locked");
    if (apiPanel) apiPanel.focus();
  }

  function closeApiModal() {
    if (!apiModal || !apiModalOpen) return;
    apiModalOpen = false;
    apiModal.classList.add("hidden");
    if (!viewerOpen) html.classList.remove("locked");
  }

  // ------------------------------------------------------------------ boot
  function normalizeBoardRef(raw) {
    const s = String(raw || "").trim();
    if (/^https?:\/\//i.test(s)) return boardRefFromUrl(s);
    return s.replace(/^\/+|\/+$/g, "").slice(0, 200);
  }

  function initialView() {
    const p = new URLSearchParams(location.search);
    const q = (p.get("q") || "").trim().slice(0, 120);
    const board = (p.get("board") || "").trim();
    const rawMedia = (p.get("media") || "").toLowerCase();
    const media = rawMedia === "video" || rawMedia === "photo" ? rawMedia : "";
    if (q) return { mode: "search", q, media };
    if (board) return { mode: "board", boardRef: normalizeBoardRef(board) };
    return { mode: "home" };
  }

  function loadPersisted() {
    const dedupe = (arr) => {
      const seen = new Set();
      return arr.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
    };
    state.saved = dedupe(readStore(STORE.saved).map(sanitizePin).filter(Boolean)).slice(0, LIMIT.saved);
    state.viewed = dedupe(readStore(STORE.viewed).map(sanitizePin).filter(Boolean)).slice(0, LIMIT.viewed);
    state.recents = readStore(STORE.recents).map((r) => str(r, 120)).filter(Boolean).slice(0, LIMIT.recents);
  }

  function boot() {
    loadTaste();
    loadPersisted();
    buildChips();
    bindEvents();

    const init = initialView();
    state.mode = init.mode;
    state.q = init.q || "";
    state.media = init.media || "";
    state.boardRef = init.boardRef || "";

    syncSearchInputFromState();
    syncChips();
    syncSavedUI();
    syncTasteUI();
    renderViewedShelf();
    updateHead();
    startFeed();
    refreshGeoCountry();
  }

  boot();
})();
