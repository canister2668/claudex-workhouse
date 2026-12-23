import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { RemoteTaskManager, providerSessions } from "../../src/server/desktop-worker/tasks.js";
import { WORKER_PROVIDERS } from "../../src/server/desktop-worker/provider-adapters.js";

const roots: string[] = [];
const configs: any[] = [];
const running = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };

// A start that the capability matrix admits really does launch the fixture
// runtime, in a process of its own that outlives the answered command and keeps
// writing its state files under `data/`. Removing the folder underneath it fails
// with ENOTEMPTY, so every launched runner has ended before anything is removed.
async function runnersEnded() {
  const pids = configs.splice(0).flatMap(config => config.tasks.map((task: any) => Number(task.pid))).filter(pid => pid > 1);
  const ended = async (ms: number) => { for (const end = Date.now() + ms; pids.some(running); await new Promise(resolve => setTimeout(resolve, 25))) if (Date.now() > end) return false; return true; };
  if (await ended(15_000)) return;
  // Each runner leads its own process group.
  for (const pid of pids.filter(running)) try { process.kill(-pid, "SIGKILL"); } catch { /* ended meanwhile */ }
  if (!await ended(5_000)) throw new Error(`Runner processes did not end: ${pids.filter(running).join(", ")}`);
}
afterEach(async () => {
  vi.unstubAllEnvs();
  await runnersEnded();
  while (roots.length) fs.rmSync(roots.pop()!, { recursive: true, force: true });
}, 30_000);

const executable = (file: string) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, "#!/bin/sh\nexit 0\n", { mode: 0o755 }); return file; };

/**
 * A Worker installation on disk: the runtime home two levels below the data
 * root, one registered workspace, and whichever provider runtimes the case
 * under test wants present.
 */
function installation(options: { claude?: boolean; codex?: boolean; grok?: boolean; antigravity?: boolean; keys?: boolean } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "claudex-worker-routing-"));
  roots.push(root);
  // Grok is discovered under the user's home directory, so a machine that
  // genuinely has the Grok CLI installed would otherwise decide this fixture's
  // capability answers — and, worse, actually launch it.
  vi.stubEnv("HOME", path.join(root, "home"));
  vi.stubEnv("USERPROFILE", path.join(root, "home"));
  const home = path.join(root, "runtime", "local-worker");
  const workspace = path.join(root, "workspace");
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(workspace, { recursive: true });
  if (options.claude !== false) executable(path.join(root, "runtime", "claude-bin", "claude"));
  if (options.codex !== false) executable(path.join(root, "runtime", "codex-bin", "codex"));
  if (options.grok) executable(path.join(root, "runtime", "bin", "grok"));
  if (options.antigravity) executable(path.join(root, "runtime", "bin", "agy"));
  if (options.keys) {
    const file = path.join(root, "config", "compatible-providers.json");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ version: 1, deepseek: { baseUrl: null, apiKey: "sk-fixture-deepseek" }, ollama: { baseUrl: null, apiKey: "fixture-ollama" } }));
  }
  const config: any = {
    runtimeHome: home,
    serverUrl: "http://127.0.0.1:3410",
    hostId: "local",
    managedLocal: true,
    claudeBinary: path.join(root, "runtime", "claude-bin", "claude"),
    codexBinary: path.join(root, "runtime", "codex-bin", "codex"),
    roots: [{ id: "root", displayName: "root", canonicalPath: root, allowCreate: true, allowRegister: true, allowClone: true, allowDelete: true }],
    workspaces: [{ id: "workspace", projectId: "p", hostId: "local", rootId: "root", relativePath: "workspace", canonicalPath: workspace, displayName: "workspace", workspaceType: "directory", createdAt: "", updatedAt: "" }],
    tasks: []
  };
  configs.push(config);
  return { root, home, workspace, config };
}

function manager(config: any) {
  const instance = new RemoteTaskManager(config, () => true, () => {});
  instance.close();
  return instance;
}

describe("Windows Worker six-provider routing", () => {
  test("the Worker reports a capability entry for every provider the product exposes", () => {
    const { config } = installation();
    const tasks = manager(config);
    expect(tasks.capabilities().map(item => item.provider).sort()).toEqual([...WORKER_PROVIDERS].sort());
  });

  // The regression this replaces: the Worker answered a flat "Unsupported
  // provider." for four of the six, while the UI offered all six.
  test.each(["deepseek", "ollama", "antigravity", "grok"] as const)("%s is no longer rejected as an unknown provider", async provider => {
    const { config } = installation();
    const tasks = manager(config);
    const error = await tasks.command("provider.task.start", { provider, taskId: `${provider}:t`, workspaceId: "workspace", prompt: "hello" }).catch(e => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).not.toMatch(/Unsupported provider/);
    // It refuses for a specific, actionable reason instead.
    expect(error.code).toBe("PROVIDER_CAPABILITY_UNAVAILABLE");
    expect(error.message).toMatch(/API key|not installed|Claude Code runtime/i);
  });

  test("a provider that is genuinely unknown is still rejected", async () => {
    const { config } = installation();
    const tasks = manager(config);
    const error = await tasks.command("provider.task.start", { provider: "not-a-provider", taskId: "x", workspaceId: "workspace", prompt: "hi" }).catch(e => e);
    expect(error.code).toBe("PROVIDER_UNSUPPORTED");
  });

  // Capability parity: what the matrix advertises is exactly what start admits.
  test("no provider is advertised as runnable while its launch is refused, or the reverse", async () => {
    const { config } = installation({ grok: true, antigravity: true, keys: true });
    const tasks = manager(config);
    for (const capability of tasks.capabilities()) {
      const error = await tasks.command("provider.task.start", { provider: capability.provider, taskId: `${capability.provider}:11111111-1111-4111-8111-111111111111`, workspaceId: "workspace", prompt: "hello" }).catch(e => e);
      const refusedForCapability = error instanceof Error && error.code === "PROVIDER_CAPABILITY_UNAVAILABLE";
      expect(refusedForCapability, `${capability.provider} advertised runnable=${capability.runnable}`).toBe(!capability.runnable);
    }
  });

  // A new Worker stores the bare name. The check looked for a file called
  // "claude" in its own folder and refused, although the CLI was installed.
  test("a bare \"claude\" in the stored config is found on PATH and that same file is launched", async () => {
    const { root, config } = installation();
    const bin = path.join(root, "tools"), launched = path.join(root, "launched.txt");
    fs.mkdirSync(bin);
    fs.writeFileSync(path.join(bin, "claude"), `#!/bin/sh\necho "$0" >> "${launched}"\nexit 0\n`, { mode: 0o755 });
    vi.stubEnv("PATH", `${bin}:${process.env.PATH}`);
    config.claudeBinary = "claude";
    const tasks = manager(config);
    expect(tasks.capabilities().find(item => item.provider === "claude")).toMatchObject({ runnable: true, reason: null });
    await tasks.command("provider.task.start", { provider: "claude", taskId: "claude:22222222-2222-4222-8222-222222222222", workspaceId: "workspace", prompt: "hello" });
    await vi.waitFor(() => expect(fs.readFileSync(launched, "utf8").split("\n")[0]).toBe(path.join(bin, "claude")), { timeout: 15_000, interval: 100 });
    expect(config.claudeBinary).toBe("claude");
  }, 20_000);

  // The launched CLI itself has to see the folders, whichever engine runs it.
  test.each(["claude", "deepseek", "ollama", "grok"] as const)("%s receives the work and release folders, and a reading task does not", async provider => {
    const { root, workspace, config } = installation({ grok: true, keys: true });
    const seen = path.join(root, "seen.txt"), script = `#!/bin/sh\necho "$CLAUDEX_WORKHOUSE_WORK_DIR|$CLAUDEX_WORKHOUSE_RELEASE_DIR" >> "${seen}"\nexit 0\n`;
    for (const file of ["claude-bin/claude", "bin/grok"]) fs.writeFileSync(path.join(root, "runtime", file), script, { mode: 0o755 });
    fs.writeFileSync(path.join(workspace, "main.ts"), "");
    const tasks = manager(config), real = fs.realpathSync(workspace);
    const start = async (id: string, permissionProfile: string, automationLevel: string) => {
      fs.rmSync(seen, { force: true });
      await tasks.command("provider.task.start", { provider, taskId: `${provider}:remote:${id}`, workspaceId: "workspace", prompt: "hello", permissionProfile, automationLevel });
      return vi.waitFor(() => { const text = fs.readFileSync(seen, "utf8"); expect(text).toContain("|"); return text.split("\n")[0]; }, { timeout: 15_000, interval: 100 });
    };
    expect(await start("33333333-3333-4333-8333-333333333333", ":read-only", "read")).toBe("|");
    expect(fs.existsSync(path.join(workspace, ".workhouse"))).toBe(false);
    expect(await start("44444444-4444-4444-8444-444444444444", ":danger-full-access", "full")).toBe(`${real}/.workhouse/work/${provider}_remote_44444444-4444-4444-8444-444444444444|${real}/.workhouse/releases`);
    expect(fs.readdirSync(path.join(workspace, ".workhouse")).sort()).toEqual([".gitignore", "releases", "work"]);
  }, 40_000);

  test("session discovery states every provider's answer, including the negative ones", async () => {
    const { config } = installation();
    const tasks = manager(config);
    const result = await providerSessions(config, tasks) as any;
    expect(Object.keys(result.discovery).sort()).toEqual([...WORKER_PROVIDERS].sort());
    expect(result.discovery.claude.externalSessionDiscovery).toBe(true);
    expect(result.discovery.codex.externalSessionDiscovery).toBe(true);
    for (const provider of ["deepseek", "ollama", "antigravity", "grok"] as const) {
      expect(result.discovery[provider].externalSessionDiscovery, provider).toBe(false);
      expect(result.discovery[provider].reason, provider).toBeTruthy();
    }
  });

  // DeepSeek and Ollama borrow the Claude Code engine, so the reason has to
  // say that rather than implying a missing DeepSeek CLI.
  test.each(["deepseek", "ollama"] as const)("%s explains that it has no session store of its own", async provider => {
    const { config } = installation();
    const tasks = manager(config);
    const result = await providerSessions(config, tasks) as any;
    expect(result.discovery[provider].reason).toMatch(/Claude Code engine/i);
  });

  test.each(["deepseek", "ollama", "antigravity", "grok"] as const)("%s refuses session browsing with an unsupported-operation code", async provider => {
    const { config } = installation();
    const tasks = manager(config);
    const error = await tasks.command("provider.thread.command", { provider, operation: "list", params: {} }).catch(e => e);
    expect(error.code).toBe("PROVIDER_SESSION_DISCOVERY_UNSUPPORTED");
  });

  // Codex scopes thread listing by working directory. Substituting a different
  // workspace for an unresolvable id returned a plausible session list from
  // somewhere else with no error at all, which is worse than a refusal.
  test("a session command naming an unknown Workspace is refused, not silently rehomed", async () => {
    const { config } = installation();
    const tasks = manager(config);
    const error = await tasks.command("provider.thread.command", { provider: "codex", operation: "list", workspaceId: "does-not-exist", params: {} }).catch(e => e);
    expect(error.code).toBe("WORKSPACE_NOT_FOUND");
    expect(error.statusCode).toBe(404);
  });

  test("an unknown session operation is refused by name rather than forwarded", async () => {
    const { config } = installation();
    const tasks = manager(config);
    const error = await tasks.command("provider.thread.command", { provider: "codex", operation: "thread/evaluate", params: {} }).catch(e => e);
    expect(error.code).toBe("PROVIDER_SESSION_OPERATION_UNSUPPORTED");
  });

  // Reproduces a real crash: the Codex runtime here exits immediately, so the
  // client writes to a dead pipe. That raised EPIPE as an unhandled stream
  // error — which on Windows is a Worker process crash, not a failed request —
  // and left the caller waiting out its whole timeout with nothing rejected.
  test("a provider runtime that exits immediately fails the request instead of the process", async () => {
    const { root, config } = installation();
    fs.writeFileSync(path.join(root, "runtime", "codex-bin", "codex"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    const tasks = manager(config);
    const unhandled: unknown[] = [];
    const capture = (error: unknown) => unhandled.push(error);
    process.on("uncaughtException", capture);
    try {
      const started = Date.now();
      const error = await tasks.command("provider.thread.command", { provider: "codex", operation: "list", params: {} }).catch(e => e);
      expect(error).toBeInstanceOf(Error);
      // Rejected promptly rather than after the 30s request budget.
      expect(Date.now() - started).toBeLessThan(25_000);
      await new Promise(resolve => setTimeout(resolve, 50));
      expect(unhandled).toEqual([]);
    } finally { process.off("uncaughtException", capture); }
  }, 40_000);

  test("the Worker advertises the new provider commands", async () => {
    const { config } = installation();
    const tasks = manager(config);
    const result = await tasks.command("provider.capabilities.read", {}) as any;
    expect(result.capabilities).toHaveLength(WORKER_PROVIDERS.length);
  });
});
