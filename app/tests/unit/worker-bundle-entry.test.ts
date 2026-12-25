import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build } from "esbuild";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// A packaged Worker is one bundled file. A module that asks "was I started
// directly?" by path alone answers yes there, and takes over every command.
describe("bundled Worker command line", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "worker-bundle-"));
  const cli = path.join(directory, "cli.js");
  const run = (args: string[], input = "") => spawnSync(process.execPath, [cli, ...args], {
    input, encoding: "utf8", env: { PATH: process.env.PATH, HOME: directory, USERPROFILE: directory }
  });
  beforeAll(async () => {
    fs.writeFileSync(path.join(directory, "package.json"), '{"type":"module"}');
    await build({
      entryPoints: [path.resolve("src/server/desktop-worker/cli.ts")], outfile: cli, bundle: true, platform: "node", format: "esm", target: "node22",
      external: ["node-pty", "better-sqlite3"], logLevel: "silent",
      banner: { js: 'import{createRequire as bundleRequire}from"node:module";const require=bundleRequire(import.meta.url);' }
    });
  });
  afterAll(() => fs.rmSync(directory, { recursive: true, force: true }));

  it("answers an ordinary command", () => {
    const result = run(["status"]);
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ paired: false });
  });

  it("checks work folders in its own child process and does nothing else", () => {
    const result = run(["--work-folder-check-child"], JSON.stringify({ workspace: directory, items: [], mode: "report" }));
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("[]");
  });
});
