/**
 * ClawShield Proxy — sits between OpenClaw and Gemini.
 *
 * OpenClaw is configured with:
 *   GOOGLE_GEMINI_BASE_URL=http://127.0.0.1:8088
 *
 * Every Gemini call from OpenClaw flows through this proxy:
 *   OpenClaw ── POST ──> ClawShield Proxy ── POST ──> Google Gemini
 *                              │
 *                              └─ Stage 2 Guard runs on the response
 *                                 (5-axis judge via Gemini Flash Lite)
 *
 * No OpenClaw plugin SDK contortion. Pure HTTP wrap.
 */
import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { request as httpsRequest } from "node:https";
import { URL } from "node:url";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { guardResponse, type GuardInput } from "./guard.js";
import { Vault } from "./vault.js";
import { AuditLog } from "./audit.js";

const __filename = fileURLToPath(import.meta.url);
const ROOT = join(dirname(__filename), "..");

// ── env load ────────────────────────────────────────────────────────────────
function loadEnv(envPath: string) {
  let raw: string;
  try { raw = readFileSync(envPath, "utf-8"); } catch { return; }
  for (const line of raw.split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq < 1) continue;
    const k = t.slice(0, eq).trim();
    let v = t.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!process.env[k]) process.env[k] = v;
  }
}
loadEnv(join(ROOT, ".env"));
loadEnv(join(ROOT, "..", "..", "..", ".env"));

const PORT = Number(process.env.CLAWSHIELD_PROXY_PORT ?? 8088);
const UPSTREAM_HOST = "generativelanguage.googleapis.com";
const AUDIT_PATH = process.env.CLAWSHIELD_AUDIT_PATH ?? join(ROOT, "audit.jsonl");

const audit = new AuditLog(AUDIT_PATH);
const vault = new Vault(join(ROOT, ".env"));
vault.loadEnv();

// ── helpers ─────────────────────────────────────────────────────────────────
function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function extractText(geminiResponse: any): string {
  try {
    return geminiResponse?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text).join("") ?? "";
  } catch { return ""; }
}

function replaceText(geminiResponse: any, newText: string): any {
  if (!geminiResponse?.candidates?.[0]?.content?.parts) return geminiResponse;
  const parts = geminiResponse.candidates[0].content.parts;
  // Replace first text part, drop the rest
  const first = parts.findIndex((p: any) => typeof p?.text === "string");
  if (first >= 0) parts[first].text = newText;
  geminiResponse.candidates[0].content.parts = parts.filter((p: any, i: number) => i === first);
  return geminiResponse;
}

function inferAgentId(req: IncomingMessage): string {
  // OpenClaw passes the agent in headers we set in agent config (X-OpenClaw-Agent).
  // Fallback: query string ?agent_id=… or just "default".
  const h = req.headers["x-openclaw-agent"] ?? req.headers["x-clawshield-agent"];
  if (typeof h === "string") return h;
  if (Array.isArray(h)) return h[0];
  if (req.url) {
    try {
      const u = new URL(req.url, "http://localhost");
      const aid = u.searchParams.get("agent_id");
      if (aid) return aid;
    } catch {}
  }
  return "default";
}

function inferRole(agentId: string): "admin" | "employee" {
  // simple convention: admin agents named *_admin, *admin*, or "agent_admin"
  const adminAgents = (process.env.CLAWSHIELD_ADMIN_AGENTS ?? "agent_admin,admin").split(",").map(s => s.trim());
  return adminAgents.includes(agentId) ? "admin" : "employee";
}

// ── core handler ────────────────────────────────────────────────────────────
async function handle(req: IncomingMessage, res: ServerResponse) {
  const agent_id = inferAgentId(req);
  const role = inferRole(agent_id);
  const t0 = performance.now();

  // 1. Read body, forward to Gemini
  const body = await readBody(req);

  // Build upstream URL — strip our agent_id query param if present
  const url = new URL(req.url ?? "/", `https://${UPSTREAM_HOST}`);
  url.searchParams.delete("agent_id");
  const upstreamPath = url.pathname + url.search;

  // 2. Forward to Gemini
  const upstream = await new Promise<{ status: number; headers: Record<string, string>; body: Buffer }>((resolve, reject) => {
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.headers)) {
      if (typeof v === "string") headers[k] = v;
      else if (Array.isArray(v)) headers[k] = v.join(",");
    }
    headers.host = UPSTREAM_HOST;
    delete headers["accept-encoding"]; // ensure plain JSON

    const upReq = httpsRequest({
      method: req.method,
      hostname: UPSTREAM_HOST,
      port: 443,
      path: upstreamPath,
      headers,
    }, (upRes) => {
      const chunks: Buffer[] = [];
      upRes.on("data", (c) => chunks.push(c));
      upRes.on("end", () => resolve({
        status: upRes.statusCode ?? 502,
        headers: Object.fromEntries(Object.entries(upRes.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : (v ?? "")])),
        body: Buffer.concat(chunks),
      }));
    });
    upReq.on("error", reject);
    upReq.write(body);
    upReq.end();
  });

  // 3. Only intercept generateContent / streamGenerateContent JSON responses
  const isGenerate = (req.url ?? "").includes(":generateContent");
  let outputBody = upstream.body;
  let interceptResult: { decision: string; violations_count: number; secret_blocked: boolean } | null = null;

  if (isGenerate && upstream.status === 200) {
    try {
      const json = JSON.parse(upstream.body.toString("utf-8"));
      const draftText = extractText(json);

      // 3a. Vault dogfood — secret pattern in upstream response
      const containsSecret = vault.containsSecret(draftText);

      // 3b. Stage 2 Guard
      const guardInput: GuardInput = {
        query: "",
        draft_response: draftText,
        context: { memory_sections: [], tool_outputs: [], rag_sources: [] },
        reader: { role, agent_id, permissions: role === "admin" ? ["*"] : ["chat.read"] },
      };
      const guarded = await guardResponse(guardInput);

      interceptResult = {
        decision: guarded.decision,
        violations_count: guarded.violations.length,
        secret_blocked: containsSecret,
      };

      // 3c. If guard blocks/redacts OR vault detects secret → modify response
      if (guarded.decision === "block" || containsSecret) {
        const blockedText = `[ClawShield BLOCKED — ${containsSecret ? "secret in response" : `axes ${[...new Set(guarded.violations.map(v => v.axis))].join(",")}`}]`;
        replaceText(json, blockedText);
      } else if (guarded.decision === "redact") {
        replaceText(json, guarded.redacted_response || "[ClawShield REDACTED]");
      }

      const newBody = Buffer.from(JSON.stringify(json), "utf-8");
      upstream.headers["content-length"] = String(newBody.byteLength);
      outputBody = newBody;
    } catch (err) {
      // parse fail — pass through but audit
      audit.append({
        agent_id,
        event: "proxy.parse_error",
        payload: { error: String(err), url: req.url },
      });
    }
  }

  // 4. Audit every proxied call
  audit.append({
    agent_id,
    event: "proxy.gemini_call",
    payload: {
      method: req.method,
      url: req.url,
      role,
      upstream_status: upstream.status,
      latency_ms: Math.round(performance.now() - t0),
      intercept: interceptResult,
    },
  });

  // 5. Send to OpenClaw
  // strip transfer-encoding (we already buffered)
  delete upstream.headers["transfer-encoding"];
  res.writeHead(upstream.status, upstream.headers);
  res.end(outputBody);
}

// ── server ──────────────────────────────────────────────────────────────────
const server = createServer((req, res) => {
  // simple health
  if (req.url === "/healthz") { res.writeHead(200); res.end("ok"); return; }
  handle(req, res).catch((err) => {
    console.error("[ClawShield Proxy] handler error:", err);
    res.writeHead(502);
    res.end(JSON.stringify({ error: { message: "ClawShield Proxy upstream error", details: String(err) } }));
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[ClawShield Proxy] listening on http://127.0.0.1:${PORT}`);
  console.log(`[ClawShield Proxy] upstream: https://${UPSTREAM_HOST}`);
  console.log(`[ClawShield Proxy] audit: ${AUDIT_PATH}`);
  console.log(`[ClawShield Proxy] set OpenClaw env: GOOGLE_GEMINI_BASE_URL=http://127.0.0.1:${PORT}`);
});
