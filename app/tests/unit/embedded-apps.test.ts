import { describe, expect, it } from "vitest";
import Fastify from "fastify";
import http from "node:http";
import net from "node:net";
import type { AddressInfo } from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EMBEDDED_APP_GATE_HEADER, embeddedAppRequestHeaders, embeddedAppTarget, parseEmbeddedApps, publicEmbeddedApp, registerEmbeddedApps } from "../../src/server/embedded-apps.js";
import { normalizeEmbeddedApps } from "../../src/web/embedded-apps.js";

describe("embedded app registry", () => {
  it("keeps loopback http apps and drops everything else", () => {
    const apps = parseEmbeddedApps({ apps: [
      { id: "demo", title: "Demo", upstream: "http://127.0.0.1:3420/ignored?x=1", icon: "sparkles", gateTokenFile: "/data/gate" },
      { id: "demo", title: "duplicate", upstream: "http://127.0.0.1:1" },
      { id: "remote", upstream: "http://example.com:80" },
      { id: "tls", upstream: "https://127.0.0.1:1" },
      { id: "creds", upstream: "http://user:pw@127.0.0.1:1" },
      { id: "Bad/Id", upstream: "http://127.0.0.1:1" },
      { id: "off", upstream: "http://127.0.0.1:1", enabled: false },
      { id: "plain", upstream: "http://localhost:9", icon: "unknown", gateTokenFile: "relative" }
    ] });
    expect(apps.map(app => app.id)).toEqual(["demo", "plain"]);
    expect(apps[0].upstream.toString()).toBe("http://127.0.0.1:3420/");
    expect(apps[1]).toMatchObject({ title: "plain", icon: "app-window", gateTokenFile: null });
    expect(publicEmbeddedApp(apps[0])).toEqual({ id: "demo", title: "Demo", icon: "sparkles", path: "/api/apps/demo/" });
  });

  it("never forwards user credentials or a client-supplied gate", () => {
    const headers = embeddedAppRequestHeaders({ cookie: "CF_Authorization=x", "cf-access-jwt-assertion": "jwt", host: "agents", [EMBEDDED_APP_GATE_HEADER]: "forged", "x-api-key": "provider-key", accept: "text/html" } as any, "real");
    expect(headers).toEqual({ "x-api-key": "provider-key", accept: "text/html", [EMBEDDED_APP_GATE_HEADER]: "real" });
  });

  it("only lets the web client frame /api/apps/<id>/", () => {
    expect(normalizeEmbeddedApps({ apps: [
      { id: "demo", title: " Demo ", icon: "sparkles", path: "/api/apps/demo/" },
      { id: "evil", title: "x", path: "https://evil.example/" },
      { id: "../x", path: "/api/apps/../x/" }
    ] })).toEqual([{ id: "demo", title: "Demo", icon: "sparkles", path: "/api/apps/demo/" }]);
  });
});

describe("embedded app relay", () => {
  it("forwards a gzip upstream as decoded bytes without stale length or encoding", async () => {
    const zlib = await import("node:zlib");
    const html = "<html>" + "x".repeat(50_000) + "<script src=\"/entry.js\"></script></html>";
    const gz = zlib.gzipSync(html);
    const upstream = http.createServer((_req, res) => { res.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip", "content-length": gz.length }); res.end(gz); });
    await new Promise<void>(resolve => upstream.listen(0, "127.0.0.1", resolve));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "embedded-apps-"));
    fs.writeFileSync(path.join(dir, "apps.json"), JSON.stringify({ apps: [{ id: "demo", upstream: `http://127.0.0.1:${(upstream.address() as AddressInfo).port}` }] }));
    const app = Fastify();
    registerEmbeddedApps(app, path.join(dir, "apps.json"));
    try {
      const response = await app.inject({ method: "GET", url: "/api/apps/demo/", headers: { "accept-encoding": "gzip" } });
      expect(response.headers["content-encoding"]).toBeUndefined();
      expect(response.headers["content-length"] === undefined || Number(response.headers["content-length"]) === Buffer.byteLength(html)).toBe(true);
      expect(response.body).toBe(html);
    } finally {
      await app.close();
      upstream.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("streams bodies both ways and adds the gate header", async () => {
    const seen: Array<{ method?: string; url?: string; gate?: string; body: string; cookie?: string }> = [];
    const upstream = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", chunk => chunks.push(chunk));
      req.on("end", () => {
        seen.push({ method: req.method, url: req.url, gate: req.headers[EMBEDDED_APP_GATE_HEADER] as string, body: Buffer.concat(chunks).toString(), cookie: req.headers.cookie });
        res.writeHead(201, { "content-type": "text/plain", "set-cookie": "leak=1", "x-internal": "1" });
        res.end("pong");
      });
    });
    await new Promise<void>(resolve => upstream.listen(0, "127.0.0.1", resolve));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "embedded-apps-"));
    fs.writeFileSync(path.join(dir, "gate"), "secret\n");
    const port = (upstream.address() as AddressInfo).port;
    fs.writeFileSync(path.join(dir, "apps.json"), JSON.stringify({ apps: [{ id: "demo", upstream: `http://127.0.0.1:${port}`, gateTokenFile: path.join(dir, "gate") }] }));
    const app = Fastify();
    registerEmbeddedApps(app, path.join(dir, "apps.json"));
    try {
      const list = await app.inject({ method: "GET", url: "/api/embedded-apps" });
      expect(list.json()).toEqual({ apps: [{ id: "demo", title: "demo", icon: "app-window", path: "/api/apps/demo/" }] });
      const response = await app.inject({ method: "PUT", url: "/api/apps/demo/__x/fs/write?p=a.json", headers: { "content-type": "application/json", cookie: "CF_Authorization=x" }, payload: "{\"a\":1}" });
      expect(response.statusCode).toBe(201);
      expect(response.body).toBe("pong");
      expect(response.headers["set-cookie"]).toBeUndefined();
      expect(response.headers["x-internal"]).toBeUndefined();
      expect(seen[0]).toEqual({ method: "PUT", url: "/api/apps/demo/__x/fs/write?p=a.json", gate: "secret", body: "{\"a\":1}", cookie: undefined });
      expect((await app.inject({ method: "GET", url: "/api/apps/missing/" })).statusCode).toBe(404);
    } finally {
      await app.close();
      upstream.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("embedded app relay target", () => {
  const upstream = new URL("http://127.0.0.1:3420/");
  it("keeps path and query on the registered upstream", () => {
    expect(embeddedAppTarget("/api/apps/demo/x?y=1", upstream)?.toString()).toBe("http://127.0.0.1:3420/api/apps/demo/x?y=1");
  });
  it("refuses targets that would name another host", () => {
    expect(embeddedAppTarget("http://attacker.example/api/apps/demo/x", upstream)).toBeNull();
    expect(embeddedAppTarget("//attacker.example/api/apps/demo/x", upstream)).toBeNull();
  });

  it("never sends the gate token to a host named in an absolute-form request line", async () => {
    const hits: Array<{ who: string; gate?: string }> = [];
    const serve = (who: string) => http.createServer((req, res) => { hits.push({ who, gate: req.headers[EMBEDDED_APP_GATE_HEADER] as string }); res.end(who); });
    const registered = serve("registered"), other = serve("other");
    await Promise.all([registered, other].map(server => new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve))));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "embedded-apps-"));
    fs.writeFileSync(path.join(dir, "gate"), "secret\n");
    fs.writeFileSync(path.join(dir, "apps.json"), JSON.stringify({ apps: [{ id: "demo", upstream: `http://127.0.0.1:${(registered.address() as AddressInfo).port}`, gateTokenFile: path.join(dir, "gate") }] }));
    const app = Fastify();
    registerEmbeddedApps(app, path.join(dir, "apps.json"));
    await app.listen({ port: 0, host: "127.0.0.1" });
    try {
      const otherPort = (other.address() as AddressInfo).port;
      await new Promise<void>((resolve, reject) => {
        const socket = net.connect((app.server.address() as AddressInfo).port, "127.0.0.1", () => socket.write(`GET http://127.0.0.1:${otherPort}/api/apps/demo/x HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n`));
        socket.on("data", () => {});
        socket.on("error", reject);
        socket.on("end", () => resolve());
      });
      expect(hits.filter(hit => hit.who === "other")).toEqual([]);
    } finally {
      await app.close();
      registered.close();
      other.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
