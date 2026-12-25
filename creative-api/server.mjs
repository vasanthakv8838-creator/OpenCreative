import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { pathToFileURL } from "node:url";
import path from "node:path";

export const GENERATION_KINDS = Object.freeze([
  "image", "video", "music", "speech", "background-removal", "image-to-3d", "pose", "scene"
]);
const SAFE_MIME = /^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm|quicktime)|audio\/(mpeg|wav|ogg|mp4|webm)|model\/(gltf\+json|gltf-binary|obj)|application\/(json|octet-stream))$/i;
const MAX_BODY = 12 * 1024 * 1024;
const MAX_PROMPT = 8000;
const allowedOrigins = (process.env.OPENCREATIVE_ALLOWED_ORIGINS || "").split(",").map(value => value.trim()).filter(Boolean);

function json(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(data), "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(data);
}
function authorized(req, token) {
  const supplied = req.headers.authorization || "";
  const expected = "Bearer " + token;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error("Request body is too large."), { statusCode: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Request body must be valid JSON."), { statusCode: 400 }); }
}
function validateResult(result) {
  if (!result || result.status !== "succeeded" || !Array.isArray(result.assets) || result.assets.length < 1 || result.assets.length > 10) {
    throw new Error("Provider must return status='succeeded' and 1–10 assets.");
  }
  const assets = result.assets.map(asset => {
    if (!asset || typeof asset.url !== "string" || asset.url.length > 4096) throw new Error("Provider asset URL is invalid.");
    let parsed;
    try { parsed = new URL(asset.url); } catch { throw new Error("Provider asset URL must be an absolute URL."); }
    if (!["https:", "http:", "data:"].includes(parsed.protocol)) throw new Error("Provider asset URL protocol is not allowed.");
    if (parsed.protocol === "data:" && asset.url.length > 2 * 1024 * 1024) throw new Error("Inline provider asset is too large.");
    if (typeof asset.mimeType !== "string" || !SAFE_MIME.test(asset.mimeType)) throw new Error("Provider asset MIME type is not allowed.");
    return { url: asset.url, mimeType: asset.mimeType, name: String(asset.name || "generated-asset").slice(0, 120) };
  });
  return { status: "succeeded", assets, metadata: result.metadata && typeof result.metadata === "object" ? result.metadata : {} };
}

export function createCreativeApiServer({ provider = null, token = process.env.OPENCREATIVE_API_TOKEN, rateLimit = 8, windowMs = 60_000 } = {}) {
  const hits = new Map();
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://localhost");
    const origin = req.headers.origin;
    if (origin) {
      if (!allowedOrigins.includes(origin)) return json(res, 403, { error: "This app origin is not allowed by the API server." });
      res.setHeader("access-control-allow-origin", origin);
      res.setHeader("vary", "Origin");
      res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
      res.setHeader("access-control-allow-headers", "authorization, content-type");
      res.setHeader("access-control-max-age", "600");
    }
    if (req.method === "OPTIONS") {
      if (!origin) return json(res, 400, { error: "Origin header is required for preflight." });
      res.writeHead(204); return res.end();
    }
    if (req.method === "GET" && url.pathname === "/health") return json(res, 200, { ok: true, providerReady: Boolean(provider), kinds: GENERATION_KINDS });
    if (req.method !== "POST" || url.pathname !== "/api/generate") return json(res, 404, { error: "Not found." });
    if (!token || !authorized(req, token)) return json(res, 401, { error: "Valid bearer token required." });
    const ip = req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter(time => now - time < windowMs);
    if (recent.length >= rateLimit) return json(res, 429, { error: "Rate limit reached. Try again later." });
    recent.push(now); hits.set(ip, recent);
    try {
      const body = await readJson(req);
      if (!body || !GENERATION_KINDS.includes(body.kind)) return json(res, 400, { error: "Unsupported generation kind.", allowedKinds: GENERATION_KINDS });
      if (typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > MAX_PROMPT) return json(res, 400, { error: "Prompt must contain 1–8000 characters." });
      if (body.inputs !== undefined && (!Array.isArray(body.inputs) || body.inputs.length > 8 || body.inputs.some(x => typeof x !== "string" || x.length > 2_000_000))) return json(res, 400, { error: "Inputs must be up to 8 bounded data/reference strings." });
      if (!provider || typeof provider.generate !== "function") return json(res, 503, { error: "No generation provider is configured. Install a trusted provider adapter on the server." });
      const result = await provider.generate({ kind: body.kind, prompt: body.prompt.trim(), inputs: body.inputs || [], options: body.options && typeof body.options === "object" ? body.options : {} });
      return json(res, 200, validateResult(result));
    } catch (error) {
      const status = Number.isInteger(error.statusCode) ? error.statusCode : 502;
      return json(res, status, { error: status === 502 ? "Provider request failed or returned an invalid result." : error.message });
    }
  });
  return server;
}

async function main() {
  const token = process.env.OPENCREATIVE_API_TOKEN;
  if (!token || token.length < 24) throw new Error("Set OPENCREATIVE_API_TOKEN to a random value of at least 24 characters.");
  let provider = null;
  const modulePath = process.env.OPENCREATIVE_PROVIDER_MODULE;
  if (modulePath) {
    const loaded = await import(pathToFileURL(path.resolve(modulePath)).href);
    provider = loaded.default || loaded.provider || loaded;
  }
  const server = createCreativeApiServer({ provider, token });
  const host = process.env.OPENCREATIVE_HOST || "127.0.0.1";
  const port = Number(process.env.PORT || 8787);
  server.listen(port, host, () => console.log("OpenCreative API listening on http://" + host + ":" + port));
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) main().catch(error => { console.error(error.message); process.exitCode = 1; });
