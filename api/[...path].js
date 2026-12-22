import { handleApi } from "../lib/core.mjs";

// Long-running downloads / HLS remux can take a while; Hobby plan allows up to 60s.
export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  const raw = req.url || "/";
  if (raw !== "/api" && !raw.startsWith("/api/") && !raw.startsWith("/api?")) {
    // Some runtimes hand the function a stripped path; rebuild it from the catch-all param.
    const q = req.query || {};
    const rawPath = safeDecode(q.path ?? q["...path"]);
    const qs = raw.includes("?") ? raw.slice(raw.indexOf("?")) : "";
    req.url = `/api/${rawPath}${qs}`;
  }
  return handleApi(req, res);
}

function safeDecode(pathParam) {
  if (Array.isArray(pathParam)) return pathParam.map((p) => String(p)).join("/");
  if (typeof pathParam === "string") return pathParam;
  return "";
}
