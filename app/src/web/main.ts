// SPDX-License-Identifier: AGPL-3.0-only
// This file is part of Claudex Workhouse.

import { mount } from "svelte";
import App from "./App.svelte";
import ConnectionIndicator from "./ConnectionIndicator.svelte";
import { isAbortError, isConnectionError, reportConnectionLost, startConnectionMonitor } from "./connection";
import { showFatal } from "./fatal-error";
import { initializeLocale } from "./i18n";
import { normalizePalette, normalizeSkin, normalizeTextSize } from "./ui-theme";

// Browsers report a ResizeObserver callback that changes layout as an "error",
// but the pending notifications are simply delivered next frame. Not a crash.
const BENIGN_ERROR = /^ResizeObserver loop (completed with undelivered notifications|limit exceeded)/;
window.addEventListener("error", (event) => BENIGN_ERROR.test(event.message ?? "") || showFatal(`JS ERROR: ${event.message}\n${event.error?.stack ?? `${event.filename}:${event.lineno}`}`));
// A dropped connection, a timeout or a cancelled request is not a crash. The
// small connection indicator covers those; only real errors open the panel.
window.addEventListener("unhandledrejection", (event) => {
  if (isConnectionError(event.reason)) {
    if (!isAbortError(event.reason)) reportConnectionLost();
    event.preventDefault();
    return;
  }
  showFatal(`PROMISE ERROR: ${event.reason?.message ?? String(event.reason)}\n${event.reason?.stack ?? ""}`);
});
import "./styles.css";
import "./sessions.css";
import "./redesign.css";

// Apply the saved theme before first paint so there is no flash of the wrong scheme.
const savedTheme = localStorage.getItem("deck-theme");
if (savedTheme === "light" || savedTheme === "dark") document.documentElement.dataset.theme = savedTheme;
const savedPalette = normalizePalette(localStorage.getItem("deck-palette"));
if (savedPalette !== "forest") document.documentElement.dataset.palette = savedPalette;
const savedSkin = normalizeSkin(localStorage.getItem("deck-skin"));
if (savedSkin !== "soft") document.documentElement.dataset.skin = savedSkin;
const savedSessionTextSize = normalizeTextSize(localStorage.getItem("deck-session-text-size"));
if (savedSessionTextSize !== "medium") document.documentElement.dataset.sessionTextSize = savedSessionTextSize;
const savedConversationTextSize = normalizeTextSize(localStorage.getItem("deck-conversation-text-size"));
if (savedConversationTextSize !== "medium") document.documentElement.dataset.conversationTextSize = savedConversationTextSize;

startConnectionMonitor();
try {
  mount(ConnectionIndicator, { target: document.body });
  mount(App, { target: document.getElementById("app")! });
  void initializeLocale();
} catch (error) {
  showFatal(`MOUNT ERROR: ${error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : String(error)}`);
}

// The service worker is push-only: it has no fetch handler and never caches the
// shell, API responses, or transcripts. Register it only when a previous
// installation already has a worker; App.svelte registers it on push setup.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      if (registrations.length) navigator.serviceWorker.register("/sw.js").catch(() => {});
    }).catch(() => {});
  });
}
