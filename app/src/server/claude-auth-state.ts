import fs from "node:fs";
import path from "node:path";

/**
 * Non-secret local metadata for Claude account lifecycle (last authentication
 * timestamp and worker-detected login time-limit expiry). Never stores tokens,
 * OAuth codes, or credential-file contents.
 */
export type ClaudeAuthMeta = {
  lastAuthenticatedAt: string | null;
  reloginRequired: boolean;
  reloginDetectedAt: string | null;
  reloginReason: string | null;
};

const EMPTY_META: ClaudeAuthMeta = {
  lastAuthenticatedAt: null,
  reloginRequired: false,
  reloginDetectedAt: null,
  reloginReason: null
};

const CLAUDE_LOGIN_EXPIRED_RE =
  /(?:this\s+login\s+reached\s+its\s+time\s+limit|reached\s+its\s+time\s+limit\s+and\s+cannot\s+be\s+renewed|failed\s+to\s+authenticate[^\r\n]*(?:time\s+limit|cannot\s+be\s+renewed|expired)|oauth\s+(?:session|token)\s+expired|run\s+[`'"]?claude\s+auth\s+login[`'"]?\s+to\s+sign\s+in\s+again)/i;

export function isClaudeLoginExpiredError(text: string | null | undefined): boolean {
  if (typeof text !== "string" || !text.trim()) return false;
  return CLAUDE_LOGIN_EXPIRED_RE.test(text);
}

export function claudeAuthMetaFile(dataDir: string): string {
  return path.join(dataDir, "provider-auth", "claude-auth-meta.json");
}

function isoOrNull(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  return Number.isFinite(Date.parse(value)) ? value : null;
}

export function readClaudeAuthMeta(dataDir: string): ClaudeAuthMeta {
  try {
    const file = claudeAuthMetaFile(dataDir);
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink()) return { ...EMPTY_META };
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
    return {
      lastAuthenticatedAt: isoOrNull(parsed?.lastAuthenticatedAt),
      reloginRequired: parsed?.reloginRequired === true,
      reloginDetectedAt: isoOrNull(parsed?.reloginDetectedAt),
      reloginReason: typeof parsed?.reloginReason === "string" && parsed.reloginReason.length <= 120 ? parsed.reloginReason : null
    };
  } catch {
    return { ...EMPTY_META };
  }
}

function writeClaudeAuthMeta(dataDir: string, meta: ClaudeAuthMeta): ClaudeAuthMeta {
  const file = claudeAuthMetaFile(dataDir);
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  try { fs.chmodSync(dir, 0o700); } catch { /* best-effort permissions */ }
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(meta)}\n`, { encoding: "utf8", mode: 0o600 });
  fs.renameSync(temp, file);
  return meta;
}

export function recordClaudeAuthenticated(dataDir: string, at = new Date().toISOString()): ClaudeAuthMeta {
  return writeClaudeAuthMeta(dataDir, {
    lastAuthenticatedAt: at,
    reloginRequired: false,
    reloginDetectedAt: null,
    reloginReason: null
  });
}

export function recordClaudeReloginRequired(dataDir: string, reason = "login_time_limit", at = new Date().toISOString()): ClaudeAuthMeta {
  const current = readClaudeAuthMeta(dataDir);
  return writeClaudeAuthMeta(dataDir, {
    lastAuthenticatedAt: current.lastAuthenticatedAt,
    reloginRequired: true,
    reloginDetectedAt: at,
    reloginReason: reason.slice(0, 120)
  });
}

export function clearClaudeReloginRequired(dataDir: string): ClaudeAuthMeta {
  const current = readClaudeAuthMeta(dataDir);
  if (!current.reloginRequired) return current;
  return writeClaudeAuthMeta(dataDir, {
    ...current,
    reloginRequired: false,
    reloginDetectedAt: null,
    reloginReason: null
  });
}

export function claudeEnvAuthHints(env: NodeJS.ProcessEnv = process.env): {
  oauthTokenPresent: boolean;
  apiKeyEnvPresent: boolean;
} {
  return {
    oauthTokenPresent: Boolean(env.CLAUDE_CODE_OAUTH_TOKEN?.trim()),
    apiKeyEnvPresent: Boolean(env.ANTHROPIC_API_KEY?.trim())
  };
}
