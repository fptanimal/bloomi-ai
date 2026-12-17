import { SYSTEM, cleanInput, planMessages, chatMessages, parsePlan } from "./prompt.js";

const b64u = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), c => c.charCodeAt(0));
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
let jwksCache = { at: 0, keys: [] };

async function getJwks() {
  if (Date.now() - jwksCache.at < 3600e3 && jwksCache.keys.length) return jwksCache.keys;
  const r = await fetch(JWKS_URL, { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!r.ok) throw new Error("jwks");
  jwksCache = { at: Date.now(), keys: (await r.json()).keys || [] };
  return jwksCache.keys;
}

/* Xác thực Firebase ID token bằng WebCrypto. Trả về uid hoặc null. */
export async function verifyFirebaseToken(token, projectId, keys) {
  try {
    const [h, p, sig] = String(token).split(".");
    if (!h || !p || !sig) return null;
    const dec = x => JSON.parse(new TextDecoder().decode(b64u(x)));
    const head = dec(h), pay = dec(p);
    if (head.alg !== "RS256") return null;
    const jwk = (keys || await getJwks()).find(k => k.kid === head.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64u(sig), new TextEncoder().encode(h + "." + p));
    if (!ok) return null;
    const now = Math.floor(Date.now() / 1000);
    if (pay.aud !== projectId || pay.iss !== "https://securetoken.google.com/" + projectId) return null;
    if (!pay.sub || typeof pay.sub !== "string" || pay.exp <= now || pay.iat > now + 60) return null;
    return pay.sub;
  } catch (e) { return null; }
}

const dayVN = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/* Tăng bộ đếm một cách nguyên tử. Trả về số lượt đã dùng, hoặc null nếu đã hết lượt. */
async function take(db, key, limit) {
  const r = await db.prepare(
    "INSERT INTO usage (key, day, n) VALUES (?1, ?2, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 WHERE n < ?3 RETURNING n"
  ).bind(key, dayVN(), limit).first();
  return r ? r.n : null;
}
const refund = (db, key) => db.prepare("UPDATE usage SET n = MAX(0, n - 1) WHERE key = ?1 AND day = ?2").bind(key, dayVN()).run();

function cors(req, env, allowEmptyOrigin = false) {
  const origin = req.headers.get("Origin") || "";
  const allow = String(env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const ok = origin ? (allow.includes("*") || allow.includes(origin)) : allowEmptyOrigin;
  return {
    "Access-Control-Allow-Origin": ok ? (origin || "*") : "null-denied",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (o, status, h) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...h } });

export function selectProvider(env) {
  const pref = String(env.AI_PROVIDER || "").toLowerCase().trim();
  if (pref === "anthropic" && env.ANTHROPIC_API_KEY) return "anthropic";
  if (pref === "gemini" && env.GEMINI_API_KEY) return "gemini";
  if (env.GEMINI_API_KEY) return "gemini";
  if (env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}

export function formatGeminiBody(messages) {
  return {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: messages.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
    generationConfig: { maxOutputTokens: 700 },
  };
}

async function callGemini(env, messages) {
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(formatGeminiBody(messages)),
  });
  if (!r.ok) throw new Error("gemini " + r.status);
  const j = await r.json();
  return (((j.candidates || [])[0] || {}).content?.parts || []).map(p => p.text || "").join("");
}

async function callClaude(env, messages) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: env.ANTHROPIC_MODEL || env.MODEL || "claude-haiku-4-5", max_tokens: 700, system: SYSTEM, messages }),
  });
  if (!r.ok) throw new Error("claude " + r.status);
  const j = await r.json();
  return (j.content || []).filter(c => c.type === "text").map(c => c.text).join("");
}

const callAI = (env, provider, messages) => provider === "gemini" ? callGemini(env, messages) : callClaude(env, messages);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const isHealth = url.pathname === "/health" && req.method === "GET";
    const h = cors(req, env, isHealth);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (isHealth) {
      if (h["Access-Control-Allow-Origin"] === "null-denied") return json({ error: "origin" }, 403, h);
      const provider = selectProvider(env);
      return json({ ok: true, configured: !!provider, provider }, 200, h);
    }
    if (url.pathname !== "/help" || req.method !== "POST") return json({ error: "not_found" }, 404, h);
    if (h["Access-Control-Allow-Origin"] === "null-denied") return json({ error: "origin" }, 403, h);

    const raw = await req.text();
    if (raw.length > 6000) return json({ error: "too_large" }, 413, h);
    let body; try { body = JSON.parse(raw); } catch (e) { return json({ error: "bad_json" }, 400, h); }

    const limit = parseInt(env.DAILY_LIMIT, 10) || 5;
    const auth = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const uid = auth ? await verifyFirebaseToken(auth, env.FIREBASE_PROJECT_ID) : null;
    if (auth && !uid) return json({ error: "bad_token" }, 401, h);
    const ip = req.headers.get("CF-Connecting-IP") || "unknown";
    const key = uid ? "u:" + uid : "g:" + ip;

    const input = cleanInput(body);
    const chat = body.mode === "chat";
    if (chat && !input.message) return json({ error: "empty_message" }, 400, h);

    const provider = selectProvider(env);
    if (!provider) return json({ error: "no_api_key" }, 503, h);

    const used = await take(env.DB, key, limit);
    if (used == null) return json({ error: "limit", limit, remaining: 0 }, 429, h);

    try {
      const text = await callAI(env, provider, chat ? chatMessages(input, body.history) : planMessages(input));
      if (chat) return json({ reply: text.trim().slice(0, 1200), remaining: limit - used }, 200, h);
      const plan = parsePlan(text);
      if (!plan) throw new Error("parse");
      return json({ ...plan, remaining: limit - used }, 200, h);
    } catch (e) {
      await refund(env.DB, key);
      return json({ error: "ai_failed" }, 502, h);
    }
  },
};
