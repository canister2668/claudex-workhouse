import fs from "node:fs";
import { Readable } from "node:stream";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

// Embedded apps are operator-registered local web apps (for example a
// self-hosted editor) that Workhouse shows inside its own viewer. Each app runs
// as its own loopback service; Workhouse authenticates the user exactly as for
// every other /api/ route, then relays /api/apps/<id>/... to the app unchanged,
// so the app must serve itself under that same base path.

export const EMBEDDED_APP_PREFIX = "/api/apps/";
export const EMBEDDED_APP_GATE_HEADER = "x-workhouse-app-gate";
export const EMBEDDED_APP_ICONS = ["app-window", "sparkles", "wand", "palette", "book-open", "image"] as const;
export type EmbeddedAppIcon = typeof EMBEDDED_APP_ICONS[number];

export type EmbeddedApp = {
  id: string;
  title: string;
  icon: EmbeddedAppIcon;
  upstream: URL;
  gateTokenFile: string | null;
};
export type EmbeddedAppPublic = { id: string; title: string; icon: EmbeddedAppIcon; path: string };

// Same policy the embedded app itself sends. It replaces the shell's
// frame-ancestors 'none' so the viewer may frame the app, and admits the blob:
// and data: URLs editors use for previews. Scripts stay 'self' only.
export const EMBEDDED_APP_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'";

const ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);

export function parseEmbeddedApps(value: unknown): EmbeddedApp[] {
  const list = Array.isArray((value as any)?.apps) ? (value as any).apps : [];
  const apps: EmbeddedApp[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object" || item.enabled === false) continue;
    const id = String(item.id ?? "");
    if (!ID.test(id) || apps.some(app => app.id === id)) continue;
    let upstream: URL;
    try { upstream = new URL(String(item.upstream ?? "")); } catch { continue; }
    // Only loopback services: this is a relay for local apps, not a general proxy.
    if (upstream.protocol !== "http:" || !LOOPBACK.has(upstream.hostname) || upstream.username || upstream.password) continue;
    upstream.pathname = "/"; upstream.search = ""; upstream.hash = "";
    const title = String(item.title ?? id).trim().slice(0, 40) || id;
    const icon = (EMBEDDED_APP_ICONS as readonly string[]).includes(item.icon) ? item.icon as EmbeddedAppIcon : "app-window";
    const gateTokenFile = typeof item.gateTokenFile === "string" && item.gateTokenFile.startsWith("/") ? item.gateTokenFile : null;
    apps.push({ id, title, icon, upstream, gateTokenFile });
  }
  return apps;
}

export function readEmbeddedApps(file: string): EmbeddedApp[] {
  try { return parseEmbeddedApps(JSON.parse(fs.readFileSync(file, "utf8"))); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
}

export function publicEmbeddedApp(app: EmbeddedApp): EmbeddedAppPublic {
  return { id: app.id, title: app.title, icon: app.icon, path: `${EMBEDDED_APP_PREFIX}${app.id}/` };
}

// Request headers that must not reach the app: the hop-by-hop set, the user's
// Workhouse/Cloudflare credentials, and the gate header (set by us only).
const DROP_REQUEST = new Set(["host", "connection", "keep-alive", "transfer-encoding", "upgrade", "proxy-connection", "te", "trailer", "content-length", "cookie", "cf-access-jwt-assertion", "cf-access-authenticated-user-email", "cf-connecting-ip", "cf-ray", "cf-ipcountry", "cf-visitor", "cdn-loop", "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto", "x-real-ip", "x-claudex-proxy-auth", EMBEDDED_APP_GATE_HEADER]);
// fetch() transparently decodes gzip/br bodies, so the upstream's
// content-encoding and content-length describe bytes we never forward. Passing
// them on made browsers truncate the page (white screen). The edge re-compresses.
const PASS_RESPONSE = ["content-type", "content-disposition", "cache-control", "etag", "last-modified", "vary", "location", "x-accel-buffering"];

export function embeddedAppRequestHeaders(headers: FastifyRequest["headers"], gate: string | null) {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (value === undefined || DROP_REQUEST.has(name)) continue;
    out[name] = Array.isArray(value) ? value.join(", ") : String(value);
  }
  if (gate) out[EMBEDDED_APP_GATE_HEADER] = gate;
  return out;
}

// The relay forwards path and query only. Resolving the raw request target
// against the upstream would let an absolute-form request line
// (`GET http://other.host/api/apps/<id>/ HTTP/1.1`) replace the upstream host,
// and the gate token would be sent to that host.
export function embeddedAppTarget(rawUrl: string, upstream: URL): URL | null {
  let incoming: URL;
  try { incoming = new URL(rawUrl, "http://claudex.invalid"); } catch { return null; }
  if (!rawUrl.startsWith("/") || incoming.origin !== "http://claudex.invalid") return null;
  const target = new URL(`${incoming.pathname}${incoming.search}`, upstream.origin);
  return target.origin === upstream.origin ? target : null;
}

function gateToken(app: EmbeddedApp) {
  if (!app.gateTokenFile) return null;
  try { return fs.readFileSync(app.gateTokenFile, "utf8").trim() || null; } catch { return null; }
}

async function relay(apps: () => EmbeddedApp[], request: FastifyRequest, reply: FastifyReply) {
  const appId = String((request.params as Record<string, string>).appId ?? "");
  const app = apps().find(item => item.id === appId);
  if (!app) throw Object.assign(new Error("Embedded app is not registered."), { statusCode: 404, code: "EMBEDDED_APP_NOT_FOUND" });
  const target = embeddedAppTarget(request.raw.url ?? request.url, app.upstream);
  if (!target) throw Object.assign(new Error("Embedded app request target is invalid."), { statusCode: 400, code: "EMBEDDED_APP_TARGET_INVALID" });
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const abort = new AbortController();
  reply.raw.on("close", () => { if (!reply.raw.writableFinished) abort.abort(); });
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers: embeddedAppRequestHeaders(request.headers, gateToken(app)),
      body: hasBody ? Readable.toWeb((request.body as Readable | undefined) ?? request.raw) as any : undefined,
      duplex: hasBody ? "half" : undefined,
      redirect: "manual",
      signal: abort.signal
    } as RequestInit);
  } catch (error) {
    if (abort.signal.aborted) return reply.hijack();
    throw Object.assign(new Error(`${app.title} is not running.`), { statusCode: 502, code: "EMBEDDED_APP_UNAVAILABLE", cause: error });
  }
  reply.code(upstream.status);
  for (const name of PASS_RESPONSE) {
    const value = upstream.headers.get(name);
    if (value) reply.header(name, value);
  }
  if (!upstream.body) return reply.send();
  return reply.send(Readable.fromWeb(upstream.body as any));
}

export function registerEmbeddedApps(app: FastifyInstance, file: string) {
  const apps = () => readEmbeddedApps(file);
  app.get("/api/embedded-apps", async () => ({ apps: apps().map(publicEmbeddedApp) }));
  void app.register(async child => {
    // Bodies are relayed as raw streams, whatever their content type.
    child.removeAllContentTypeParsers();
    child.addContentTypeParser("*", (_request, payload, done) => done(null, payload));
    const options = {
      method: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"] as const,
      bodyLimit: 512 * 1024 * 1024,
      // Streaming model output must not be buffered by gzip; the app compresses
      // its own static assets.
      compress: false as const,
      // An editor page issues many small file reads; the shared 180/min guard
      // is sized for the shell, not for a whole embedded app.
      config: { rateLimit: { max: 6000, timeWindow: "1 minute" } },
      handler: (request: FastifyRequest, reply: FastifyReply) => relay(apps, request, reply)
    };
    child.route({ ...options, method: [...options.method], url: "/api/apps/:appId" });
    child.route({ ...options, method: [...options.method], url: "/api/apps/:appId/*" });
  });
}
