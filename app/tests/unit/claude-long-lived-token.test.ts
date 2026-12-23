import { afterEach, describe, expect, test } from "vitest";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  claudeCredentialEnvironment,
  claudeTokenStatus,
  computeTokenExpiry,
  defaultClaudeTokenFile,
  extractSetupToken,
  isClaudeTokenRejected,
  maskClaudeToken,
  parseTokenValidityDays,
  readClaudeTokenMeta,
  readStoredClaudeToken,
  recordClaudeTokenRejected,
  removeAppClaudeToken,
  resolveClaudeCredential,
  resolveClaudeTokenFile,
  setClaudeCredentialPreference,
  setEnvTokenIssuedAt,
  storeIssuedClaudeToken,
  tokenDeadline,
  updateClaudeTokenMeta
} from "../../src/server/claude-long-lived-token.js";
import { ProviderAuthManager, classifyClaudeTokenProbe } from "../../src/server/provider-auth.js";
import { tokenDdayLabel, tokenNeedsAttention } from "../../src/web/claude-token.js";

const TOKEN = "sk-ant-oat01-FAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKE_abc-DEF1234567890ab12";
const OTHER = "sk-ant-oat01-OTHEROTHEROTHEROTHEROTHEROTHEROTHER-zz99";
const DAY = 86_400_000;
const roots: string[] = [];
const temp = () => { const dir = fs.mkdtempSync(path.join(process.cwd(), ".claudex-workhouse-token-test-")); roots.push(dir); return dir; };
const waitFor = async (check: () => boolean, timeout = 8000) => { const end = Date.now() + timeout; while (Date.now() < end) { if (check()) return; await new Promise(resolve => setTimeout(resolve, 25)); } throw new Error("condition timed out"); };
const sourceRoot = path.resolve(process.cwd(), "..");

afterEach(() => {
  for (const name of ["FAKE_CLAUDE_STATE", "FAKE_CLAUDE_MODE", "FAKE_CLAUDE_PING_ENV", "FAKE_CLAUDE_BAD_TOKEN", "FAKE_CLAUDE_NO_TOKEN", "FAKE_CLAUDE_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN", "CLAUDEX_WORKHOUSE_CLAUDE_OAUTH_TOKEN_FILE"]) delete process.env[name];
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});

describe("token extraction", () => {
  test("reads a token after stripping ANSI and OSC sequences", () => {
    const screen = `\x1b]0;claude\x07\x1b[32m✓ Long-lived authentication token created successfully!\x1b[0m\r\n\r\nYour OAuth token (valid for 1 year):\r\n\r\n\x1b[1m${TOKEN}\x1b[22m\r\n\r\nStore this token securely. You won't be able to see it again.`;
    expect(extractSetupToken(screen)).toBe(TOKEN);
  });
  test("rejoins a token hard-wrapped across lines and inside box borders", () => {
    expect(extractSetupToken(`Your OAuth token:\n${TOKEN.slice(0, 30)}\n${TOKEN.slice(30, 60)}\n${TOKEN.slice(60)}\n\nStore this token securely.`)).toBe(TOKEN);
    expect(extractSetupToken(`│ ${TOKEN.slice(0, 40)} │\n│ ${TOKEN.slice(40)} │\n│ Store this token │`)).toBe(TOKEN);
  });
  test("does not swallow the next prose line or accept truncated tokens", () => {
    expect(extractSetupToken(`${TOKEN}\nStore this token securely.`)).toBe(TOKEN);
    expect(extractSetupToken("sk-ant-oat01-short\nStore this")).toBeNull();
    expect(extractSetupToken("export CLAUDE_CODE_OAUTH_TOKEN=<token>")).toBeNull();
    expect(extractSetupToken("")).toBeNull();
  });
  test("returns the last token when the screen was redrawn", () => {
    expect(extractSetupToken(`${OTHER}\n\x1b[2J\x1b[H${TOKEN}\n`)).toBe(TOKEN);
  });
  test("parses the printed validity period", () => {
    expect(parseTokenValidityDays("Your OAuth token (valid for 1 year):")).toEqual({ days: 365, approximate: false });
    expect(parseTokenValidityDays("valid for 30 days")).toEqual({ days: 30, approximate: false });
    expect(parseTokenValidityDays("valid for less than a day")).toEqual({ days: 1, approximate: true });
    expect(parseTokenValidityDays("Your OAuth token:")).toBeNull();
  });
});

describe("masking", () => {
  test("keeps the prefix and the last four characters only", () => {
    expect(maskClaudeToken(TOKEN)).toBe("sk-ant-oat01-…ab12");
    expect(maskClaudeToken(TOKEN)).not.toContain("FAKEFAKE");
    expect(maskClaudeToken("nonsense")).toBe("sk-ant-…");
  });
});

describe("expiry and D-day", () => {
  const issued = "2026-12-17T03:00:00.000Z";
  test("uses the printed period as a confirmed expiry", () => {
    expect(computeTokenExpiry(issued, { days: 365, approximate: false })).toEqual({ expiresAt: "2027-12-17T03:00:00.000Z", estimated: false });
  });
  test("falls back to issuedAt + 365 days and marks it estimated", () => {
    expect(computeTokenExpiry(issued, null)).toEqual({ expiresAt: "2027-12-17T03:00:00.000Z", estimated: true });
  });
  test("counts D-n on calendar days with notice and warning thresholds", () => {
    const now = Date.parse(issued);
    expect(tokenDeadline("2027-12-17T03:00:00.000Z", now)).toEqual({ daysLeft: 365, level: "ok" });
    expect(tokenDeadline(new Date(now + 31 * DAY).toISOString(), now)).toEqual({ daysLeft: 31, level: "ok" });
    expect(tokenDeadline(new Date(now + 30 * DAY).toISOString(), now)).toEqual({ daysLeft: 30, level: "notice" });
    expect(tokenDeadline(new Date(now + 8 * DAY).toISOString(), now)).toEqual({ daysLeft: 8, level: "notice" });
    expect(tokenDeadline(new Date(now + 7 * DAY).toISOString(), now)).toEqual({ daysLeft: 7, level: "warn" });
    expect(tokenDeadline(new Date(now + 60_000).toISOString(), now)).toEqual({ daysLeft: 0, level: "warn" });
  });
  test("reports expired and unknown", () => {
    const now = Date.parse(issued);
    expect(tokenDeadline(new Date(now - 1).toISOString(), now).level).toBe("expired");
    expect(tokenDeadline(null, now)).toEqual({ daysLeft: null, level: "unknown" });
  });
  test("web helpers label D-day and decide the home reminder", () => {
    expect(tokenDdayLabel(365)).toBe("D-365");
    expect(tokenDdayLabel(0)).toBe("D-Day");
    expect(tokenDdayLabel(null)).toBe("");
    const base = { source: "app", invalid: false, level: "ok", daysLeft: 31 } as any;
    expect(tokenNeedsAttention(base)).toBe(false);
    expect(tokenNeedsAttention({ ...base, daysLeft: 30, level: "notice" })).toBe(true);
    expect(tokenNeedsAttention({ ...base, invalid: true })).toBe(true);
    expect(tokenNeedsAttention({ ...base, level: "expired", daysLeft: -2 })).toBe(true);
    expect(tokenNeedsAttention({ ...base, source: null })).toBe(false);
  });
});

describe("worker environment", () => {
  const base = { PATH: "/usr/bin", ANTHROPIC_API_KEY: "sk-ant-api03-key", ANTHROPIC_AUTH_TOKEN: "proxy-token", CLAUDE_CODE_OAUTH_TOKEN: OTHER };
  test("injects the token and removes API keys", () => {
    const env = claudeCredentialEnvironment(base, { kind: "app-token", token: TOKEN });
    expect(env.CLAUDE_CODE_OAUTH_TOKEN).toBe(TOKEN);
    expect(env).not.toHaveProperty("ANTHROPIC_API_KEY");
    expect(env).not.toHaveProperty("ANTHROPIC_AUTH_TOKEN");
    expect(env.CLAUDE_CODE_SUBPROCESS_ENV_SCRUB).toBe("1");
    expect(env.CLAUDEX_WORKHOUSE_CLAUDE_CREDENTIAL).toBe("app-token");
    expect(env.PATH).toBe("/usr/bin");
    expect(base.ANTHROPIC_API_KEY).toBe("sk-ant-api03-key");
  });
  test("login-first removes an inherited token; API-key mode keeps billing variables", () => {
    const login = claudeCredentialEnvironment(base, { kind: "login" });
    expect(login).not.toHaveProperty("CLAUDE_CODE_OAUTH_TOKEN");
    expect(login.CLAUDEX_WORKHOUSE_CLAUDE_CREDENTIAL).toBe("login");
    const api = claudeCredentialEnvironment(base, { kind: "api-key" });
    expect(api.ANTHROPIC_API_KEY).toBe("sk-ant-api03-key");
    expect(api).not.toHaveProperty("CLAUDE_CODE_OAUTH_TOKEN");
  });
});

describe("storage and credential resolution", () => {
  const setup = () => { const root = temp(), dataDir = path.join(root, "data"); return { root, dataDir, tokenFile: defaultClaudeTokenFile(dataDir) }; };

  test("stores the secret 0600 apart from secret-free metadata", () => {
    const { dataDir, tokenFile } = setup();
    const meta = storeIssuedClaudeToken({ dataDir, tokenFile, token: TOKEN, validityText: "valid for 1 year", issuedAt: "2026-12-17T00:00:00.000Z" });
    expect(fs.statSync(tokenFile).mode & 0o777).toBe(0o600);
    expect(readStoredClaudeToken(tokenFile)).toBe(TOKEN);
    expect(meta.app).toMatchObject({ masked: "sk-ant-oat01-…ab12", expiresAt: "2027-12-17T00:00:00.000Z", expiresEstimated: false, verification: "unverified" });
    const metaFiles = fs.readdirSync(path.dirname(tokenFile)).filter(name => name !== path.basename(tokenFile));
    for (const name of metaFiles) expect(fs.readFileSync(path.join(path.dirname(tokenFile), name), "utf8")).not.toContain(TOKEN);
  });
  test("an unverified or rejected app token is never used", () => {
    const { dataDir, tokenFile } = setup();
    storeIssuedClaudeToken({ dataDir, tokenFile, token: TOKEN, validityText: "" });
    expect(resolveClaudeCredential({ dataDir, tokenFile, env: {} })).toEqual({ kind: "login" });
    updateClaudeTokenMeta(dataDir, meta => ({ ...meta, app: { ...meta.app!, verification: "ok" } }));
    expect(resolveClaudeCredential({ dataDir, tokenFile, env: {} })).toEqual({ kind: "app-token", token: TOKEN });
    recordClaudeTokenRejected(dataDir, "app-token", TOKEN);
    expect(resolveClaudeCredential({ dataDir, tokenFile, env: {} })).toEqual({ kind: "login" });
    expect(claudeTokenStatus({ dataDir, tokenFile, env: {} })).toMatchObject({ source: "app", invalid: true, activeCredential: "login" });
  });
  test("honours login-first and API-credit billing", () => {
    const { dataDir, tokenFile } = setup();
    storeIssuedClaudeToken({ dataDir, tokenFile, token: TOKEN, validityText: "valid for 1 year" });
    updateClaudeTokenMeta(dataDir, meta => ({ ...meta, app: { ...meta.app!, verification: "ok" } }));
    expect(resolveClaudeCredential({ dataDir, tokenFile, env: {}, apiCreditsActive: true })).toEqual({ kind: "api-key" });
    setClaudeCredentialPreference(dataDir, "login");
    expect(resolveClaudeCredential({ dataDir, tokenFile, env: { CLAUDE_CODE_OAUTH_TOKEN: OTHER } })).toEqual({ kind: "login" });
    setClaudeCredentialPreference(dataDir, "token");
    expect(resolveClaudeCredential({ dataDir, tokenFile, env: { CLAUDE_CODE_OAUTH_TOKEN: OTHER } })).toEqual({ kind: "app-token", token: TOKEN });
  });
  test("an environment-only token has an unknown expiry until the user enters its issue date", () => {
    const { dataDir, tokenFile } = setup();
    const env = { CLAUDE_CODE_OAUTH_TOKEN: OTHER };
    expect(claudeTokenStatus({ dataDir, tokenFile, env })).toMatchObject({ source: "env", activeCredential: "env-token", expiresAt: null, level: "unknown", masked: "sk-ant-oat01-…zz99" });
    setEnvTokenIssuedAt(dataDir, OTHER, "2026-12-01T00:00:00.000Z");
    const status = claudeTokenStatus({ dataDir, tokenFile, env, now: Date.parse("2026-12-17T00:00:00.000Z") });
    expect(status).toMatchObject({ source: "env", issuedAt: "2026-12-01T00:00:00.000Z", expiresAt: "2027-12-01T00:00:00.000Z", expiresEstimated: true, daysLeft: 349 });
    // A different env token does not inherit the date.
    expect(claudeTokenStatus({ dataDir, tokenFile, env: { CLAUDE_CODE_OAUTH_TOKEN: TOKEN } }).issuedAt).toBeNull();
    expect(JSON.stringify(readClaudeTokenMeta(dataDir))).not.toContain(OTHER);
  });
  test("deleting removes the secret file and the metadata", () => {
    const { dataDir, tokenFile } = setup();
    storeIssuedClaudeToken({ dataDir, tokenFile, token: TOKEN, validityText: "" });
    removeAppClaudeToken({ dataDir, tokenFile });
    expect(fs.existsSync(tokenFile)).toBe(false);
    expect(readClaudeTokenMeta(dataDir).app).toBeNull();
  });
  test("the secret path is configurable", () => {
    const { dataDir } = setup();
    expect(resolveClaudeTokenFile({ dataDir })).toBe(defaultClaudeTokenFile(dataDir));
    expect(resolveClaudeTokenFile({ dataDir, claudeOauthTokenFile: "/secure/claude-token" })).toBe("/secure/claude-token");
    expect(resolveClaudeTokenFile({ dataDir, claudeOauthTokenFile: "/secure/a" }, { CLAUDEX_WORKHOUSE_CLAUDE_OAUTH_TOKEN_FILE: "/secure/b" })).toBe("/secure/b");
    expect(resolveClaudeTokenFile({ dataDir, claudeOauthTokenFile: "relative/path" })).toBe(defaultClaudeTokenFile(dataDir));
  });
});

describe("verification probe classification", () => {
  test("401 Invalid bearer token is an invalid token, other failures are errors", () => {
    expect(classifyClaudeTokenProbe({ exitCode: 0, stdout: '{"type":"result","is_error":false,"result":"pong"}', stderr: "" })).toBe("ok");
    expect(classifyClaudeTokenProbe({ exitCode: 1, stdout: '{"is_error":true,"result":"API Error: 401 Invalid bearer token"}', stderr: "" })).toBe("invalid");
    expect(classifyClaudeTokenProbe({ exitCode: 0, stdout: '{"is_error":true,"result":"authentication_error"}', stderr: "" })).toBe("invalid");
    expect(classifyClaudeTokenProbe({ exitCode: 1, stdout: "", stderr: "getaddrinfo ENOTFOUND" })).toBe("error");
    expect(classifyClaudeTokenProbe({ exitCode: null, stdout: "", stderr: "", timedOut: true })).toBe("error");
    expect(isClaudeTokenRejected("OAuth token has expired")).toBe(true);
  });
});

describe("setup-token flow through the official CLI PTY bridge", () => {
  const fake = (root: string) => {
    const binary = path.join(root, "claude-fake");
    fs.copyFileSync(path.resolve("tests/fixtures/fake-claude-auth.sh"), binary); fs.chmodSync(binary, 0o700);
    process.env.FAKE_CLAUDE_STATE = path.join(root, "logged-in"); process.env.FAKE_CLAUDE_MODE = path.join(root, "mode"); process.env.FAKE_CLAUDE_PING_ENV = path.join(root, "ping-env");
    return binary;
  };
  const config = (root: string, binary: string) => ({ root: sourceRoot, appRoot: sourceRoot, dataRoot: root, dataDir: path.join(root, "data"), claudeBinary: binary, grokBinary: "/bin/false", commandTimeoutMs: 15000, commandOutputLimit: 65536 } as any);
  const run = async (root: string, binary: string) => {
    const logs: unknown[] = [], audit: unknown[] = [];
    const manager = new ProviderAuthManager(config(root, binary), entry => { audit.push(entry); }, { log: (level, message, fields) => logs.push({ level, message, fields }) });
    const started = await manager.start("claude", "setup-token", "owner@example.com");
    expect(started).toMatchObject({ state: "code_required", method: "setup-token" });
    expect(new URL(started.url!).hostname).toBe("claude.ai");
    const events: any[] = []; manager.subscribe("claude", started.attemptId, event => events.push(event));
    await manager.submitCode("claude", started.attemptId, started.inputNonce!, "ONE-TIME-CODE-789");
    await waitFor(() => events.some(event => ["completed", "failed", "timeout"].includes(event.state)), 15000);
    return { manager, events, logs, audit };
  };

  test("stores the issued token, verifies it with claude -p, and exposes only the masked value", async () => {
    const root = temp(), binary = fake(root);
    process.env.ANTHROPIC_API_KEY_BACKUP = process.env.ANTHROPIC_API_KEY ?? "";
    process.env.ANTHROPIC_API_KEY = "sk-ant-api03-should-be-stripped";
    try {
      const { manager, events, logs, audit } = await run(root, binary);
      expect(events.at(-1)).toMatchObject({ type: "auth/completed", state: "completed" });
      expect(fs.readFileSync(path.join(root, "mode"), "utf8")).toBe("setup-token");
      const tokenFile = defaultClaudeTokenFile(path.join(root, "data"));
      expect(readStoredClaudeToken(tokenFile)).toBe(TOKEN);
      expect(fs.statSync(tokenFile).mode & 0o777).toBe(0o600);
      // The probe ran with only the token: API keys stripped, subprocess scrub on.
      expect(fs.readFileSync(path.join(root, "ping-env"), "utf8")).toBe("api_key=\nauth_token=\nscrub=1\noauth_suffix=ab12\n");
      const account = manager.getCached().find(item => item.provider === "claude")!;
      expect(account).toMatchObject({ state: "connected", longLivedToken: true });
      expect(account.claudeToken).toMatchObject({ source: "app", activeCredential: "app-token", masked: "sk-ant-oat01-…ab12", verification: "ok", expiresEstimated: false, daysLeft: 365, level: "ok" });
      for (const value of [events, logs, audit, manager.getCached(), manager.listRecent("owner@example.com")]) {
        expect(JSON.stringify(value)).not.toContain(TOKEN);
        expect(JSON.stringify(value)).not.toContain("ONE-TIME-CODE-789");
      }
      expect(resolveClaudeCredential({ dataDir: path.join(root, "data"), tokenFile, env: {} })).toEqual({ kind: "app-token", token: TOKEN });
      const deleted = await manager.deleteClaudeToken();
      expect(fs.existsSync(tokenFile)).toBe(false);
      expect(deleted.claudeToken).toMatchObject({ source: null, activeCredential: "login" });
      manager.shutdown();
    } finally {
      process.env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY_BACKUP;
      if (!process.env.ANTHROPIC_API_KEY) delete process.env.ANTHROPIC_API_KEY;
      delete process.env.ANTHROPIC_API_KEY_BACKUP;
    }
  }, 30000);

  test("does not activate a token the CLI rejects with 401", async () => {
    const root = temp(), binary = fake(root);
    process.env.FAKE_CLAUDE_BAD_TOKEN = "1";
    const { manager, events } = await run(root, binary);
    expect(events.at(-1)).toMatchObject({ state: "failed", errorCategory: "token_invalid_bearer" });
    const dataDir = path.join(root, "data"), tokenFile = defaultClaudeTokenFile(dataDir);
    expect(readClaudeTokenMeta(dataDir).app?.verification).toBe("invalid");
    expect(resolveClaudeCredential({ dataDir, tokenFile, env: {} })).toEqual({ kind: "login" });
    manager.shutdown();
  }, 30000);

  test("fails with token_not_found when the CLI printed no token", async () => {
    const root = temp(), binary = fake(root);
    process.env.FAKE_CLAUDE_NO_TOKEN = "1";
    const { manager, events, logs } = await run(root, binary);
    expect(events.at(-1)).toMatchObject({ state: "failed", errorCategory: "token_not_found" });
    expect(fs.existsSync(defaultClaudeTokenFile(path.join(root, "data")))).toBe(false);
    expect(JSON.stringify(logs)).not.toContain("Something went wrong");
    manager.shutdown();
  }, 30000);

  // The CLI prints the token and exits at once. The helper is held still over
  // that moment, so the output and the exit are both waiting when it looks.
  const helper = async (script: string, holdMs = 0) => {
    const root = temp(), binary = path.join(root, "claude-fake"), left = path.join(root, "left.pid");
    fs.writeFileSync(binary, `#!/bin/sh\nprintf 'Paste code here > '\nIFS= read -r code\n${script.replaceAll("$LEFT", left)}\n`, { mode: 0o700 });
    const child = spawn("python3", [path.join(sourceRoot, "bin/claude-auth-pty.py"), binary, root, "setup-token", "id", "marker"], { stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = ""; child.stdout.on("data", chunk => { out += chunk; }); child.stderr.on("data", chunk => { err += chunk; });
    const closed = new Promise<void>(resolve => child.once("close", () => resolve()));
    try {
      await waitFor(() => out.includes("helper/code-required"));
      child.stdin.write(`${JSON.stringify({ type: "code", value: "CODE-1" })}\n`);
      await waitFor(() => out.includes("helper/verifying"));
      if (holdMs) { child.kill("SIGSTOP"); await new Promise(resolve => setTimeout(resolve, holdMs)); child.kill("SIGCONT"); }
      const from = Date.now(); await closed;
      return { events: out.trim().split("\n").map(line => JSON.parse(line)), err, tookMs: Date.now() - from };
    } finally {
      child.kill("SIGKILL");
      if (fs.existsSync(left)) try { process.kill(Number(fs.readFileSync(left, "utf8")), "SIGKILL"); } catch { /* already gone */ }
    }
  };

  test("finds the token a CLI printed right before it exited, behind more output than one read returns", async () => {
    const filler = `i=0; while [ $i -lt 150 ]; do printf '%0100d\\n' 0; i=$((i+1)); done`;
    const { events, err } = await helper(`sleep 0.3; printf '%s\\n' "${TOKEN}"; ${filler}; printf '%s\\n' "${OTHER}"; exit 0`, 0);
    expect(events.slice(-2)).toEqual([{ event: "helper/token", token: OTHER, validFor: "" }, { event: "helper/exit", exitCode: 0 }]);
    const held = await helper(`sleep 0.2; printf '%s\\n' "${TOKEN}"; exit 0`, 700);
    expect(held.events.slice(-2)).toEqual([{ event: "helper/token", token: TOKEN, validFor: "" }, { event: "helper/exit", exitCode: 0 }]);
    expect(err + held.err).toBe("");
  }, 30000);

  test("does not wait for a process the CLI left holding the terminal", async () => {
    const { events, tookMs } = await helper(`(trap '' HUP; exec sleep 60) & echo $! > "$LEFT"; printf '%s\\n' "${TOKEN}"; exit 0`);
    expect(events.at(-2)).toMatchObject({ event: "helper/token", token: TOKEN });
    expect(tookMs).toBeLessThan(5000);
  }, 30000);

  test("never prints what was on screen when the token is missing", async () => {
    const { events, err } = await helper("printf 'sk-ant-oat01-part\\n'; exit 0", 300);
    expect(events.at(-1)).toEqual({ event: "helper/failed", category: "token_not_found" });
    expect(JSON.stringify(events) + err).not.toContain("sk-ant-oat01-part");
  }, 30000);
});
