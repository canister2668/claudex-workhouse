import type { ChildProcess } from "node:child_process";
import fs from "node:fs";
import type { DeckTask } from "./types.js";

// Shared launch safety for the detached provider workers (Claude, the
// Anthropic-compatible providers, Grok and Antigravity). Codex already has
// both guards inline in providers/codex.ts.

/**
 * Resolves once the OS has started the child and rejects with the spawn error
 * otherwise. Must be called in the same tick as the spawn call: a ChildProcess that
 * emits "error" with no listener (missing or unmounted cwd, ENOENT, EAGAIN)
 * throws from the event loop and takes the whole server down.
 */
export function waitForWorkerSpawn(child: ChildProcess): Promise<void> {
  return new Promise((resolve, reject) => {
    child.once("spawn", () => resolve());
    child.once("error", reject);
  });
}

export function workerSpawnFailedTask(task: DeckTask, error: unknown, at = new Date().toISOString()): DeckTask {
  const code = (error as NodeJS.ErrnoException)?.code;
  return {
    ...task,
    status: "failed",
    updatedAt: at,
    pid: null,
    pgid: null,
    error: `Worker process could not start${code ? ` (${code})` : ""}.`,
    metadata: { ...task.metadata, activity: "failed", interruptionCause: "worker-spawn-failed", interruptionDetectedAt: at }
  };
}

/** How long a pending task without a recorded pid may wait for its first state file. */
export const MISSING_WORKER_GRACE_MS = 120_000;

function pidAlive(pid: number) {
  try { process.kill(pid, 0); return true; }
  catch (error) { return (error as NodeJS.ErrnoException).code !== "ESRCH"; }
}

/**
 * A worker that died before writing its first state file (module load error,
 * crash at startup, launch interrupted after the pending row was written)
 * leaves a "pending" row that nothing ever refreshes: stop needs a processStart
 * the worker never recorded, and the session-turn gate keeps follow-ups queued
 * behind it. Returns the failed row to persist, or null while the worker may
 * still be starting.
 */
export function missingWorkerFailedTask(task: DeckTask, stateFile: string, markerPrefix: string, nowMs = Date.now()): DeckTask | null {
  if (task.status !== "pending" || !task.commandMarker?.startsWith(markerPrefix)) return null;
  if (fs.existsSync(stateFile)) return null;
  if (task.pid) {
    if (pidAlive(task.pid)) return null;
  } else {
    const created = Date.parse(task.createdAt);
    if (!Number.isFinite(created) || nowMs - created < MISSING_WORKER_GRACE_MS) return null;
  }
  const at = new Date(nowMs).toISOString();
  return {
    ...task,
    status: "failed",
    updatedAt: at,
    error: task.error ?? "Worker process exited before it reported any state.",
    metadata: { ...task.metadata, activity: "failed", interruptionCause: "worker-process-lost", interruptionDetectedAt: at }
  };
}
