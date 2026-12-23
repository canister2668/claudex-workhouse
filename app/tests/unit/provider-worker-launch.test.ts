import { describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { MISSING_WORKER_GRACE_MS, missingWorkerFailedTask, waitForWorkerSpawn, workerSpawnFailedTask } from "../../src/server/provider-worker-launch.js";
import type { DeckTask } from "../../src/server/types.js";

const baseTask = (patch: Partial<DeckTask> = {}): DeckTask => ({
  id: "claude:abc", provider: "claude", nativeId: "abc", threadId: null, projectId: "p", cwd: "/tmp", title: "t", prompt: "p",
  status: "pending", createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(), result: null, error: null, log: "",
  owned: true, pid: null, pgid: null, processStart: null, commandMarker: "claudex-workhouse:abc", metadata: {}, ...patch
} as DeckTask);

describe("waitForWorkerSpawn", () => {
  it("rejects instead of crashing the process when the worker cwd is gone", async () => {
    const missing = path.join(os.tmpdir(), `workhouse-missing-${process.pid}-${Date.now()}`);
    const child = spawn(process.execPath, ["-e", "0"], { cwd: missing, detached: true, stdio: "ignore" });
    await expect(waitForWorkerSpawn(child)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("resolves for a worker that starts", async () => {
    const child = spawn(process.execPath, ["-e", "0"], { stdio: "ignore" });
    await expect(waitForWorkerSpawn(child)).resolves.toBeUndefined();
  });

  it("marks the row failed with the spawn error code", () => {
    const failed = workerSpawnFailedTask(baseTask({ pid: 12 }), Object.assign(new Error("x"), { code: "ENOENT" }), "2026-12-18T00:00:00.000Z");
    expect(failed).toMatchObject({ status: "failed", pid: null, error: "Worker process could not start (ENOENT).", metadata: { interruptionCause: "worker-spawn-failed" } });
  });
});

describe("missingWorkerFailedTask", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "workhouse-launch-"));
  const stateFile = path.join(dir, "state.json");
  const deadPid = () => { const child = spawn(process.execPath, ["-e", "0"], { stdio: "ignore" }); return new Promise<number>(resolve => child.once("exit", () => resolve(child.pid!))); };

  it("fails a pending row whose worker died before writing state", async () => {
    const failed = missingWorkerFailedTask(baseTask({ pid: await deadPid() }), stateFile, "claudex-workhouse:", Date.now());
    expect(failed).toMatchObject({ status: "failed", metadata: { interruptionCause: "worker-process-lost" } });
  });

  it("leaves a live worker, an existing state file, other markers and non-pending rows alone", () => {
    expect(missingWorkerFailedTask(baseTask({ pid: process.pid }), stateFile, "claudex-workhouse:")).toBeNull();
    expect(missingWorkerFailedTask(baseTask({ status: "running" }), stateFile, "claudex-workhouse:")).toBeNull();
    expect(missingWorkerFailedTask(baseTask(), stateFile, "claudex-workhouse-grok:")).toBeNull();
    fs.writeFileSync(stateFile, "{}");
    try { expect(missingWorkerFailedTask(baseTask(), stateFile, "claudex-workhouse:")).toBeNull(); }
    finally { fs.rmSync(stateFile, { force: true }); }
  });

  it("waits out the grace period when no pid was ever recorded", () => {
    const created = Date.parse("2026-12-18T00:00:00.000Z");
    const task = baseTask({ createdAt: new Date(created).toISOString() });
    expect(missingWorkerFailedTask(task, stateFile, "claudex-workhouse:", created + MISSING_WORKER_GRACE_MS - 1)).toBeNull();
    expect(missingWorkerFailedTask(task, stateFile, "claudex-workhouse:", created + MISSING_WORKER_GRACE_MS + 1)).toMatchObject({ status: "failed" });
  });
});

describe("provider wiring", () => {
  it("every detached provider launch waits for spawn and refreshes missing workers", () => {
    for (const file of ["claude.ts", "compatible.ts", "grok.ts", "antigravity.ts"]) {
      const source = fs.readFileSync(new URL(`../../src/server/providers/${file}`, import.meta.url), "utf8");
      expect(source, file).toMatch(/spawn\([\s\S]*?\);\s*try\{await waitForWorkerSpawn\(child\);\}/);
      expect(source, file).toContain("catch{return this.refreshMissingWorker(task);}");
    }
  });
});
