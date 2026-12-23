// Display helpers for the long-lived Claude token summary the server attaches
// to the Claude account (`account.claudeToken`). The server sends only a
// masked value and dates; nothing here ever sees the token itself.

export type ClaudeTokenLevel = "ok" | "notice" | "warn" | "expired" | "unknown";
export type ClaudeTokenStatus = {
  activeCredential: "app-token" | "env-token" | "login" | "api-key";
  preference: "token" | "login" | null;
  source: "app" | "env" | null;
  masked: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  expiresEstimated: boolean;
  daysLeft: number | null;
  level: ClaudeTokenLevel;
  verification: "ok" | "invalid" | "error" | "unverified";
  verifiedAt: string | null;
  invalid: boolean;
  envTokenPresent: boolean;
  appTokenPresent: boolean;
  tokenFileCustom: boolean;
};

/** Days before expiry at which the home screen starts showing a reminder. */
export const TOKEN_BANNER_DAYS = 30;

/** YYYY-MM-DD of an ISO time, on the UTC calendar the server counts days on. */
export function tokenDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString().slice(0, 10) : "";
}

/** "D-365", "D-Day"; empty when unknown or expired. */
export function tokenDdayLabel(daysLeft: number | null | undefined): string {
  if (typeof daysLeft !== "number" || daysLeft < 0) return "";
  return daysLeft === 0 ? "D-Day" : `D-${daysLeft}`;
}

/** The token whose expiry should be on the home screen, or null. */
export function tokenNeedsAttention(token: ClaudeTokenStatus | null | undefined): boolean {
  if (!token || !token.source) return false;
  if (token.invalid) return true;
  if (token.level === "expired") return true;
  return typeof token.daysLeft === "number" && token.daysLeft <= TOKEN_BANNER_DAYS;
}
