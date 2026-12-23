import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Long-lived Claude token (`claude setup-token`, about one year).
 *
 * The secret lives in its own 0600 file under the data directory (path
 * configurable). Everything else here — issue date, expiry, verification
 * outcome, the user's credential preference — is non-secret metadata in a
 * separate file. The token is never written to SQLite, logs, task metadata,
 * or API responses; callers only ever see `maskClaudeToken()` output.
 *
 * The only process that receives the token is a Claude worker (and the
 * short `claude -p` verification probe), through CLAUDE_CODE_OAUTH_TOKEN.
 */

export const CLAUDE_OAUTH_TOKEN_PREFIX = "sk-ant-oat01-";
const TOKEN_RE = /^sk-ant-oat01-[A-Za-z0-9_-]{20,512}$/;
const TOKEN_CHARS_RE = /^[A-Za-z0-9_-]+$/;
const DAY_MS = 86_400_000;
export const DEFAULT_TOKEN_VALIDITY_DAYS = 365;
export const TOKEN_NOTICE_DAYS = 30;
export const TOKEN_WARN_DAYS = 7;

export type ClaudeCredentialPreference = "token" | "login";
export type ClaudeTokenVerification = "ok" | "invalid" | "error" | "unverified";
export type ClaudeActiveCredential = "app-token" | "env-token" | "login" | "api-key";
export type ClaudeTokenLevel = "ok" | "notice" | "warn" | "expired" | "unknown";

export type ClaudeTokenMeta = {
  /** App-issued token metadata; null when no token is stored. */
  app: {
    issuedAt: string;
    expiresAt: string;
    expiresEstimated: boolean;
    masked: string;
    verification: ClaudeTokenVerification;
    verifiedAt: string | null;
    invalidDetectedAt: string | null;
  } | null;
  /** User-entered issue date for a token supplied only through the environment. */
  env: {
    fingerprint: string;
    issuedAt: string | null;
    invalidDetectedAt: string | null;
  } | null;
  /** null = automatic: use a usable token when one exists. */
  preference: ClaudeCredentialPreference | null;
};

const EMPTY_META: ClaudeTokenMeta = { app: null, env: null, preference: null };

// ANSI CSI/OSC/charset sequences, same coverage as bin/claude-auth-pty.py.
const ANSI_RE = /\x1B(?:\][^\x07\x1B]*(?:\x07|\x1B\\)|\[[0-?]*[ -/]*[@-~]|[()][A-Z0-9]|[@-_])/g;
const BORDER_RE = /^[\s│┃║|]+|[\s│┃║|]+$/g;

export function stripTerminalText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n").replace(/\r/g, "\n")
    .replace(ANSI_RE, "")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
}

export function isClaudeOauthToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN_RE.test(value);
}

/**
 * Finds the token `claude setup-token` printed. The screen is stripped of
 * ANSI/OSC first; a token hard-wrapped across terminal lines is rejoined as
 * long as each continuation line consists only of token characters (the
 * following prose line, "Store this token securely…", has spaces and stops
 * the join). Returns the last complete token on screen, or null.
 */
export function extractSetupToken(raw: string): string | null {
  const lines = stripTerminalText(raw).split("\n").map(line => line.replace(BORDER_RE, ""));
  let found: string | null = null;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    const at = line.lastIndexOf(CLAUDE_OAUTH_TOKEN_PREFIX);
    if (at < 0) continue;
    const tail = line.slice(at);
    const head = /^sk-ant-oat01-[A-Za-z0-9_-]*/.exec(tail)?.[0] ?? "";
    let token = head;
    if (head.length === tail.length) {
      for (let next = index + 1; next < lines.length; next++) {
        const piece = lines[next]!;
        // A line holding another token (a redraw) starts over instead of joining.
        if (!piece || !TOKEN_CHARS_RE.test(piece) || piece.includes("sk-ant-")) break;
        token += piece;
        index = next;
      }
    }
    if (TOKEN_RE.test(token)) found = token;
  }
  return found;
}

/** "valid for 1 year" → 365; null when the CLI printed no period. */
export function parseTokenValidityDays(raw: string): { days: number; approximate: boolean } | null {
  const text = stripTerminalText(raw).replace(/\s+/g, " ");
  if (/valid for less than a day/i.test(text)) return { days: 1, approximate: true };
  const match = /valid for (\d{1,4}|an?|one) (year|month|week|day)s?\b/i.exec(text);
  if (!match) return null;
  const count = /^\d+$/.test(match[1]!) ? Number(match[1]) : 1;
  const unit = match[2]!.toLowerCase();
  const days = unit === "year" ? count * 365 : unit === "month" ? count * 30 : unit === "week" ? count * 7 : count;
  return days > 0 && days <= 3650 ? { days, approximate: false } : null;
}

export function maskClaudeToken(token: string): string {
  if (!token.startsWith(CLAUDE_OAUTH_TOKEN_PREFIX) || token.length < CLAUDE_OAUTH_TOKEN_PREFIX.length + 8) return "sk-ant-…";
  return `${CLAUDE_OAUTH_TOKEN_PREFIX}…${token.slice(-4)}`;
}

/** Non-reversible identity of an environment-supplied token, so a typed issue date follows only that token. */
export function tokenFingerprint(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex").slice(0, 16);
}

export function computeTokenExpiry(issuedAt: string, validity: { days: number; approximate: boolean } | null): { expiresAt: string; estimated: boolean } {
  const issued = Date.parse(issuedAt);
  const days = validity?.days ?? DEFAULT_TOKEN_VALIDITY_DAYS;
  return { expiresAt: new Date(issued + days * DAY_MS).toISOString(), estimated: !validity || validity.approximate };
}

/**
 * Whole days left until expiry (D-n). Day boundaries are counted on the UTC
 * calendar, so a token issued today with a 365-day validity reads D-365.
 */
export function tokenDeadline(expiresAt: string | null | undefined, now = Date.now()): { daysLeft: number | null; level: ClaudeTokenLevel } {
  const expires = typeof expiresAt === "string" ? Date.parse(expiresAt) : Number.NaN;
  if (!Number.isFinite(expires)) return { daysLeft: null, level: "unknown" };
  if (expires <= now) return { daysLeft: Math.min(0, Math.floor((expires - now) / DAY_MS)), level: "expired" };
  const startOfDay = (value: number) => Math.floor(value / DAY_MS);
  const daysLeft = startOfDay(expires) - startOfDay(now);
  return { daysLeft, level: daysLeft <= TOKEN_WARN_DAYS ? "warn" : daysLeft <= TOKEN_NOTICE_DAYS ? "notice" : "ok" };
}

// ---------------------------------------------------------------- storage

export function defaultClaudeTokenFile(dataDir: string): string {
  return path.join(dataDir, "provider-auth", "claude-oauth-token");
}

/** Secret file path: CLAUDEX_WORKHOUSE_CLAUDE_OAUTH_TOKEN_FILE, then config `claudeOauthTokenFile`, then the data-dir default. */
export function resolveClaudeTokenFile(config: { dataDir: string; claudeOauthTokenFile?: string | null }, env: NodeJS.ProcessEnv = process.env): string {
  const override = env.CLAUDEX_WORKHOUSE_CLAUDE_OAUTH_TOKEN_FILE?.trim() || config.claudeOauthTokenFile?.trim();
  return override && path.isAbsolute(override) ? override : defaultClaudeTokenFile(config.dataDir);
}

export function claudeTokenMetaFile(dataDir: string): string {
  return path.join(dataDir, "provider-auth", "claude-long-lived-token.json");
}

function writePrivateFile(file: string, content: string) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const temp = `${file}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  fs.writeFileSync(temp, content, { encoding: "utf8", mode: 0o600 });
  try { fs.chmodSync(temp, 0o600); } catch { /* best effort on filesystems without modes */ }
  fs.renameSync(temp, file);
}

export function readStoredClaudeToken(file: string): string | null {
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 4096) return null;
    const value = fs.readFileSync(file, "utf8").trim();
    return isClaudeOauthToken(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeStoredClaudeToken(file: string, token: string) {
  if (!isClaudeOauthToken(token)) throw new Error("Not a Claude long-lived token.");
  writePrivateFile(file, `${token}\n`);
}

export function deleteStoredClaudeToken(file: string) {
  try { fs.rmSync(file, { force: true }); } catch { /* already gone */ }
}

const iso = (value: unknown) => typeof value === "string" && Number.isFinite(Date.parse(value)) ? value : null;
const verification = (value: unknown): ClaudeTokenVerification => value === "ok" || value === "invalid" || value === "error" ? value : "unverified";

export function readClaudeTokenMeta(dataDir: string): ClaudeTokenMeta {
  try {
    const file = claudeTokenMetaFile(dataDir);
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 16384) return { ...EMPTY_META };
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    const app = parsed?.app && iso(parsed.app.issuedAt) && iso(parsed.app.expiresAt) && typeof parsed.app.masked === "string" && parsed.app.masked.length <= 40
      ? { issuedAt: parsed.app.issuedAt, expiresAt: parsed.app.expiresAt, expiresEstimated: parsed.app.expiresEstimated !== false, masked: parsed.app.masked, verification: verification(parsed.app.verification), verifiedAt: iso(parsed.app.verifiedAt), invalidDetectedAt: iso(parsed.app.invalidDetectedAt) }
      : null;
    const env = parsed?.env && typeof parsed.env.fingerprint === "string" && /^[0-9a-f]{16}$/.test(parsed.env.fingerprint)
      ? { fingerprint: parsed.env.fingerprint, issuedAt: iso(parsed.env.issuedAt), invalidDetectedAt: iso(parsed.env.invalidDetectedAt) }
      : null;
    const preference = parsed?.preference === "token" || parsed?.preference === "login" ? parsed.preference : null;
    return { app, env, preference };
  } catch {
    return { ...EMPTY_META };
  }
}

export function writeClaudeTokenMeta(dataDir: string, meta: ClaudeTokenMeta): ClaudeTokenMeta {
  writePrivateFile(claudeTokenMetaFile(dataDir), `${JSON.stringify(meta)}\n`);
  return meta;
}

export function updateClaudeTokenMeta(dataDir: string, change: (meta: ClaudeTokenMeta) => ClaudeTokenMeta): ClaudeTokenMeta {
  return writeClaudeTokenMeta(dataDir, change(readClaudeTokenMeta(dataDir)));
}

/** Store a freshly issued token and its metadata. Verification starts as "unverified" and must be set by the probe. */
export function storeIssuedClaudeToken(input: { dataDir: string; tokenFile: string; token: string; validityText: string; issuedAt?: string }): ClaudeTokenMeta {
  const issuedAt = input.issuedAt ?? new Date().toISOString();
  const expiry = computeTokenExpiry(issuedAt, parseTokenValidityDays(input.validityText));
  writeStoredClaudeToken(input.tokenFile, input.token);
  return updateClaudeTokenMeta(input.dataDir, meta => ({
    ...meta,
    app: { issuedAt, expiresAt: expiry.expiresAt, expiresEstimated: expiry.estimated, masked: maskClaudeToken(input.token), verification: "unverified", verifiedAt: null, invalidDetectedAt: null }
  }));
}

export function removeAppClaudeToken(input: { dataDir: string; tokenFile: string }): ClaudeTokenMeta {
  deleteStoredClaudeToken(input.tokenFile);
  return updateClaudeTokenMeta(input.dataDir, meta => ({ ...meta, app: null }));
}

// ------------------------------------------------------------- resolution

export type ClaudeCredential =
  | { kind: "app-token"; token: string }
  | { kind: "env-token"; token: string }
  | { kind: "login" }
  | { kind: "api-key" };

/**
 * Which credential a Claude worker will run with. API-credit billing, when
 * the user enabled it, wins (it is an explicit billing choice); otherwise a
 * usable long-lived token wins unless the user picked "login first".
 * An app-issued token is usable only after the ping probe succeeded and no
 * worker has since reported it invalid.
 */
export function resolveClaudeCredential(input: { dataDir: string; tokenFile: string; env?: NodeJS.ProcessEnv; apiCreditsActive?: boolean; meta?: ClaudeTokenMeta }): ClaudeCredential {
  if (input.apiCreditsActive) return { kind: "api-key" };
  const meta = input.meta ?? readClaudeTokenMeta(input.dataDir);
  if (meta.preference === "login") return { kind: "login" };
  if (meta.app && meta.app.verification === "ok" && !meta.app.invalidDetectedAt) {
    const token = readStoredClaudeToken(input.tokenFile);
    if (token) return { kind: "app-token", token };
  }
  const envToken = (input.env ?? process.env).CLAUDE_CODE_OAUTH_TOKEN?.trim();
  if (envToken) return { kind: "env-token", token: envToken };
  return { kind: "login" };
}

/** Credential-selector variables a worker environment may carry; every one is overwritten or removed. */
export const CLAUDE_CREDENTIAL_ENV = "CLAUDEX_WORKHOUSE_CLAUDE_CREDENTIAL";

/**
 * Returns a copy of `base` set up for `credential`. With a token, the token
 * goes into CLAUDE_CODE_OAUTH_TOKEN and ANTHROPIC_API_KEY/ANTHROPIC_AUTH_TOKEN
 * are removed (`claude -p` prefers an API key over the OAuth token), and the
 * CLI is asked to scrub Anthropic credentials from its tool subprocesses.
 * "Login first" removes any inherited CLAUDE_CODE_OAUTH_TOKEN so the stored
 * login is really what runs. API-key mode leaves the billing variables alone.
 */
export function claudeCredentialEnvironment(base: NodeJS.ProcessEnv, credential: ClaudeCredential): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...base, [CLAUDE_CREDENTIAL_ENV]: credential.kind };
  if (credential.kind === "app-token" || credential.kind === "env-token") {
    delete env.ANTHROPIC_API_KEY;
    delete env.ANTHROPIC_AUTH_TOKEN;
    env.CLAUDE_CODE_OAUTH_TOKEN = credential.token;
    env.CLAUDE_CODE_SUBPROCESS_ENV_SCRUB = "1";
  } else if (credential.kind === "login") {
    delete env.CLAUDE_CODE_OAUTH_TOKEN;
  } else {
    delete env.CLAUDE_CODE_OAUTH_TOKEN;
  }
  return env;
}

const TOKEN_REJECTED_RE = /invalid bearer token|\b401\b|authentication_error|oauth token (?:has )?(?:expired|been revoked)|token (?:has )?(?:expired|been revoked)|invalid (?:api key|x-api-key|oauth token)/i;

/** Classifies a failed `claude -p` probe or worker run under a token. */
export function isClaudeTokenRejected(text: string | null | undefined): boolean {
  return typeof text === "string" && TOKEN_REJECTED_RE.test(text);
}

/** Records that a running worker saw its long-lived token rejected. */
export function recordClaudeTokenRejected(dataDir: string, kind: "app-token" | "env-token", token: string | undefined, at = new Date().toISOString()) {
  updateClaudeTokenMeta(dataDir, meta => {
    if (kind === "app-token" && meta.app) return { ...meta, app: { ...meta.app, verification: "invalid", invalidDetectedAt: at } };
    if (kind === "env-token" && token) {
      const fingerprint = tokenFingerprint(token);
      const env = meta.env?.fingerprint === fingerprint ? meta.env : { fingerprint, issuedAt: null, invalidDetectedAt: null };
      return { ...meta, env: { ...env, invalidDetectedAt: at } };
    }
    return meta;
  });
}

// ----------------------------------------------------------------- status

export type ClaudeTokenStatus = {
  /** Which credential the next Claude worker will actually use. */
  activeCredential: ClaudeActiveCredential;
  preference: ClaudeCredentialPreference | null;
  source: "app" | "env" | null;
  masked: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  expiresEstimated: boolean;
  daysLeft: number | null;
  level: ClaudeTokenLevel;
  verification: ClaudeTokenVerification;
  verifiedAt: string | null;
  /** A worker or probe reported the token as expired/invalid. */
  invalid: boolean;
  envTokenPresent: boolean;
  appTokenPresent: boolean;
  tokenFileCustom: boolean;
};

/** Secret-free summary for the API and UI. */
export function claudeTokenStatus(input: { dataDir: string; tokenFile: string; env?: NodeJS.ProcessEnv; apiCreditsActive?: boolean; now?: number }): ClaudeTokenStatus {
  const env = input.env ?? process.env;
  const meta = readClaudeTokenMeta(input.dataDir);
  const appToken = meta.app ? readStoredClaudeToken(input.tokenFile) : null;
  const envToken = env.CLAUDE_CODE_OAUTH_TOKEN?.trim() || null;
  const credential = resolveClaudeCredential({ dataDir: input.dataDir, tokenFile: input.tokenFile, env, apiCreditsActive: input.apiCreditsActive, meta });
  const tokenFileCustom = input.tokenFile !== defaultClaudeTokenFile(input.dataDir);
  const base = { activeCredential: credential.kind, preference: meta.preference, envTokenPresent: Boolean(envToken), appTokenPresent: Boolean(appToken), tokenFileCustom };
  // Show the token the worker uses; with none in use, show the stored app token, then the env token.
  const showApp = Boolean(meta.app && appToken) && (credential.kind !== "env-token");
  if (showApp && meta.app) {
    const deadline = tokenDeadline(meta.app.expiresAt, input.now);
    return { ...base, source: "app", masked: meta.app.masked, issuedAt: meta.app.issuedAt, expiresAt: meta.app.expiresAt, expiresEstimated: meta.app.expiresEstimated, daysLeft: deadline.daysLeft, level: deadline.level, verification: meta.app.verification, verifiedAt: meta.app.verifiedAt, invalid: meta.app.verification === "invalid" || Boolean(meta.app.invalidDetectedAt) };
  }
  if (envToken) {
    const fingerprint = tokenFingerprint(envToken);
    const envMeta = meta.env?.fingerprint === fingerprint ? meta.env : null;
    const issuedAt = envMeta?.issuedAt ?? null;
    const expiry = issuedAt ? computeTokenExpiry(issuedAt, null) : null;
    const deadline = tokenDeadline(expiry?.expiresAt, input.now);
    return { ...base, source: "env", masked: maskClaudeToken(envToken), issuedAt, expiresAt: expiry?.expiresAt ?? null, expiresEstimated: Boolean(expiry), daysLeft: deadline.daysLeft, level: deadline.level, verification: "unverified", verifiedAt: null, invalid: Boolean(envMeta?.invalidDetectedAt) };
  }
  return { ...base, source: null, masked: null, issuedAt: null, expiresAt: null, expiresEstimated: false, daysLeft: null, level: "unknown", verification: "unverified", verifiedAt: null, invalid: false };
}

/** Records a user-entered issue date for the environment token now in use. */
export function setEnvTokenIssuedAt(dataDir: string, envToken: string, issuedAt: string | null): ClaudeTokenMeta {
  const fingerprint = tokenFingerprint(envToken);
  return updateClaudeTokenMeta(dataDir, meta => ({ ...meta, env: { fingerprint, issuedAt, invalidDetectedAt: meta.env?.fingerprint === fingerprint ? meta.env.invalidDetectedAt : null } }));
}

export function setClaudeCredentialPreference(dataDir: string, preference: ClaudeCredentialPreference | null): ClaudeTokenMeta {
  return updateClaudeTokenMeta(dataDir, meta => ({ ...meta, preference }));
}
