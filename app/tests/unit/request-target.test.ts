import { afterAll, beforeAll, describe, expect, it } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import net from "node:net";
import type { AddressInfo } from "node:net";
import { nonCanonicalRequestTarget } from "../../src/server/security/request-target.js";

describe("nonCanonicalRequestTarget", () => {
  it("accepts canonical origin-form targets", () => {
    for (const url of ["/", "/api/tasks", "/api/tasks?x=%61", "/api/apps/demo/%E2%9C%93", "/assets/app.js", "/health/live", "/caf%C3%A9"]) {
      expect(nonCanonicalRequestTarget(url), url).toBeNull();
    }
  });

  it("refuses targets whose /api/ prefix only appears after decoding", () => {
    expect(nonCanonicalRequestTarget("/%61pi/tasks")).toBe("encoded-api-prefix");
    expect(nonCanonicalRequestTarget("/ap%69/tasks?x=1")).toBe("encoded-api-prefix");
    expect(nonCanonicalRequestTarget("/%61%70%69")).toBe("encoded-api-prefix");
    expect(nonCanonicalRequestTarget("/api%2Ftasks")).toBe("encoded-api-prefix");
  });

  it("refuses absolute-form and other non-path targets", () => {
    expect(nonCanonicalRequestTarget("http://x/api/tasks")).toBe("absolute-form");
    expect(nonCanonicalRequestTarget("*")).toBe("absolute-form");
    expect(nonCanonicalRequestTarget("")).toBe("absolute-form");
  });
});

// Same shape as index.ts: the target check runs first, then an auth hook that
// keys on the raw `/api/` prefix. Requests go over a real socket because
// inject() normalises absolute-form targets before routing.
describe("auth prefix hook behind the request-target guard", () => {
  let app: FastifyInstance;
  let port = 0;
  beforeAll(async () => {
    app = Fastify();
    app.addHook("onRequest", async request => {
      if (nonCanonicalRequestTarget(request.raw.url ?? request.url)) throw Object.assign(new Error("rejected"), { statusCode: 400 });
    });
    app.addHook("onRequest", async request => {
      if (!request.url.startsWith("/api/")) return;
      if (request.headers.authorization !== "owner") throw Object.assign(new Error("denied"), { statusCode: 401 });
    });
    app.get("/api/tasks", async () => "protected");
    await app.listen({ port: 0, host: "127.0.0.1" });
    port = (app.server.address() as AddressInfo).port;
  });
  afterAll(async () => { await app.close(); });

  const rawGet = (target: string, headers = "") => new Promise<{ status: number; body: string }>((resolve, reject) => {
    const socket = net.connect(port, "127.0.0.1", () => socket.write(`GET ${target} HTTP/1.1\r\nHost: 127.0.0.1\r\n${headers}Connection: close\r\n\r\n`));
    let data = "";
    socket.on("data", chunk => { data += chunk; });
    socket.on("error", reject);
    socket.on("end", () => resolve({ status: Number(data.split(" ")[1]), body: data.split("\r\n\r\n").slice(1).join("") }));
  });

  it("never reaches the handler without credentials", async () => {
    for (const target of ["/api/tasks", "/%61pi/tasks", "/ap%69/tasks", "http://x/api/tasks", "/%61%70%69/tasks"]) {
      const response = await rawGet(target);
      expect(response.body, target).not.toContain("protected");
      expect([400, 401], target).toContain(response.status);
    }
  });

  it("still serves the canonical route to the owner", async () => {
    const response = await rawGet("/api/tasks", "Authorization: owner\r\n");
    expect(response).toMatchObject({ status: 200, body: expect.stringContaining("protected") });
  });
});

describe("server wiring", () => {
  it("registers the request-target guard as the first onRequest hook", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync(new URL("../../src/server/index.ts", import.meta.url), "utf8");
    const first = source.indexOf('app.addHook("onRequest"');
    expect(first).toBeGreaterThan(0);
    expect(source.slice(first, first + 200)).toContain("nonCanonicalRequestTarget");
  });
});
