<script lang="ts">
  // Long-lived Claude token (`claude setup-token`) status on the Claude
  // account card: expiry with D-day, which credential tasks run with, the
  // credential priority, and verify/delete. Only the masked token is shown.
  import { KeyRound } from "@lucide/svelte";
  import { t } from "../i18n";
  import { tokenDate, tokenDdayLabel, type ClaudeTokenStatus } from "../claude-token";

  type ClaudeTokenAction = { type: "verify" } | { type: "delete" } | { type: "preference"; value: "token" | "login" } | { type: "issued-at"; value: string | null };

  export let token: ClaudeTokenStatus;
  export let busy = false;
  export let onaction: (action: ClaudeTokenAction) => void = () => {};

  let issuedAtInput = "";

  $: inUse = (token.source === "app" && token.activeCredential === "app-token") || (token.source === "env" && token.activeCredential === "env-token");
  $: tone = token.invalid || token.level === "expired" || token.level === "warn" ? "err" : token.level === "notice" || (token.source === "app" && token.verification !== "ok") ? "warn" : "ok";
  $: expiry = token.expiresAt
    ? `${$t("claudeToken.expiresOn", { date: tokenDate(token.expiresAt) })} (${[token.expiresEstimated ? $t("claudeToken.estimated") : "", tokenDdayLabel(token.daysLeft)].filter(Boolean).join(", ")})`
    : $t("claudeToken.expiryUnknown");
  $: headline = token.invalid
    ? $t("claudeToken.invalid")
    : token.level === "expired"
      ? $t("claudeToken.expired")
      : `${$t(inUse ? "claudeToken.inUse" : "claudeToken.stored")} · ${expiry}`;
  $: verificationNote = token.source === "app" && !token.invalid
    ? token.verification === "error" ? $t("claudeToken.verifyFailed") : token.verification === "unverified" ? $t("claudeToken.unverified") : ""
    : "";
  $: credentialName = $t(token.activeCredential === "app-token" ? "claudeToken.credentialAppToken" : token.activeCredential === "env-token" ? "claudeToken.credentialEnvToken" : token.activeCredential === "api-key" ? "claudeToken.credentialApiKey" : "claudeToken.credentialLogin");
</script>

<div class="claude-token-panel" data-tone={tone}>
  {#if token.source}
    <div class="claude-token-status">
      <KeyRound size={16} aria-hidden="true"/>
      <span>
        <strong>{headline}</strong>
        <small>{[token.masked ?? "", $t(token.source === "app" ? "claudeToken.sourceApp" : "claudeToken.sourceEnv"), verificationNote].filter(Boolean).join(" · ")}</small>
      </span>
    </div>
    {#if token.source === "env" && !token.issuedAt}
      <form class="claude-token-issued" onsubmit={(event) => { event.preventDefault(); if (issuedAtInput) onaction({ type: "issued-at", value: issuedAtInput }); }}>
        <label for="claude-token-issued-at">{$t("claudeToken.issuedAtLabel")}</label>
        <div><input id="claude-token-issued-at" type="date" bind:value={issuedAtInput} max={new Date().toISOString().slice(0, 10)}/><button type="submit" disabled={busy || !issuedAtInput}>{$t("claudeToken.issuedAtSave")}</button></div>
        <small>{$t("claudeToken.issuedAtHelp")}</small>
      </form>
    {/if}
  {/if}
  <p class="claude-token-credential">{$t("claudeToken.activeCredential", { name: credentialName })}</p>
  {#if token.source}
    <label class="claude-token-preference">
      <span>{$t("claudeToken.preference")}</span>
      <select value={token.preference ?? "token"} disabled={busy} onchange={(event) => onaction({ type: "preference", value: (event.currentTarget as HTMLSelectElement).value === "login" ? "login" : "token" })}>
        <option value="token">{$t("claudeToken.preferToken")}</option>
        <option value="login">{$t("claudeToken.preferLogin")}</option>
      </select>
    </label>
  {/if}
  {#if token.appTokenPresent}
    <div class="provider-auth-actions">
      <button type="button" disabled={busy} onclick={() => onaction({ type: "verify" })}>{$t(busy ? "claudeToken.verifying" : "claudeToken.verify")}</button>
      <button type="button" class="auth-logout" disabled={busy} onclick={() => onaction({ type: "delete" })}>{$t("claudeToken.delete")}</button>
    </div>
    <small class="claude-token-note">{$t("claudeToken.deleteNotice")}</small>
  {/if}
</div>
