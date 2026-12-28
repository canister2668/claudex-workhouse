<script lang="ts">
  // One short question, then the session is gone from the list and can be
  // brought back for a few seconds. The server keeps the actual countdown.
  import { onDestroy, tick } from "svelte";
  import { Trash2 } from "@lucide/svelte";
  import type { ApiRequestOptions } from "./api-client";
  import { t } from "./i18n";
  import { sessionMayRun, type SessionMenuTarget } from "./session-menu";
  import { uuid } from "./uuid";

  type Props = {
    api: (path: string, init?: RequestInit, options?: ApiRequestOptions) => Promise<any>;
    deviceName: (id: string | null) => string;
    deviceOnline: (id: string | null) => boolean;
    ondeleted: (target: SessionMenuTarget) => void;
    onrestored: (target: SessionMenuTarget) => void;
  };
  let { api, deviceName, deviceOnline, ondeleted, onrestored }: Props = $props();

  let target: SessionMenuTarget | null = $state(null);
  let running = $state(false);
  let busy = $state(false);
  let failure = $state("");
  let removed: Array<{ id: string; target: SessionMenuTarget; busy: boolean; failure: string }> = $state([]);
  let confirmButton: HTMLButtonElement | undefined = $state();
  let opener: HTMLElement | null = null;
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  onDestroy(() => timers.forEach(clearTimeout));

  export async function ask(next: SessionMenuTarget) {
    if (busy) return;
    opener = document.activeElement as HTMLElement | null;
    target = next; running = sessionMayRun(next.status); failure = "";
    await tick(); confirmButton?.focus();
  }
  function close() { if (busy) return; target = null; opener?.isConnected && opener.focus(); }
  async function remove() {
    if (!target || busy) return;
    const current = target; busy = true; failure = "";
    try {
      const { deletion } = await api("/api/sessions/delete", { method: "POST", headers: { "Idempotency-Key": uuid() }, body: JSON.stringify({ provider: current.provider, taskId: current.taskId, threadId: current.threadId, stop: running }) });
      target = null;
      removed = [...removed, { id: deletion.id, target: current, busy: false, failure: "" }].slice(-3);
      timers.set(deletion.id, setTimeout(() => dismiss(deletion.id), deletion.undoMs));
      ondeleted(current);
    } catch (error) {
      // It started, or kept, running after the menu was opened: ask again with the right words.
      if ((error as { code?: string })?.code === "SESSION_RUNNING") running = true;
      else failure = error instanceof Error ? error.message : String(error);
    } finally { busy = false; }
  }
  function dismiss(id: string) { clearTimeout(timers.get(id)); timers.delete(id); removed = removed.filter(item => item.id !== id); }
  async function undo(id: string) {
    const item = removed.find(entry => entry.id === id);
    if (!item || item.busy) return;
    item.busy = true; clearTimeout(timers.get(id));
    try { await api(`/api/sessions/delete/${id}/undo`, { method: "POST", headers: { "Idempotency-Key": uuid() } }); dismiss(id); onrestored(item.target); }
    catch (error) { item.busy = false; item.failure = error instanceof Error ? error.message : String(error); timers.set(id, setTimeout(() => dismiss(id), 6000)); }
  }
</script>

<svelte:window onkeydown={(event) => { if (target && event.key === "Escape") { event.stopPropagation(); close(); } }}/>

{#if target}
  <div class="modal-backdrop session-delete-backdrop" role="presentation" onclick={(event) => event.target === event.currentTarget && close()}>
    <div class="modal session-delete" role="alertdialog" aria-modal="true" aria-labelledby="session-delete-title" aria-describedby="session-delete-body" aria-busy={busy}>
      <h2 id="session-delete-title">{$t(running ? "session.deleteRunningAsk" : "session.deleteAsk")}</h2>
      <p class="session-delete-name">{target.title || $t("session.untitled")}</p>
      <p id="session-delete-body">{$t("session.deleteKeepsFiles")}{#if target.moved}{" "}{$t("session.deleteMovedOrigin")}{/if}{#if !deviceOnline(target.executionHostId)}{" "}{$t("session.deleteDeviceAway", { device: deviceName(target.executionHostId) })}{/if}</p>
      {#if failure}<p class="session-delete-error" role="alert">{failure}</p>{/if}
      <div class="session-delete-actions">
        <button type="button" class="ui-btn" onclick={close} disabled={busy}>{$t("common.cancel")}</button>
        <button type="button" class="ui-btn session-delete-confirm" bind:this={confirmButton} onclick={remove} disabled={busy}><Trash2 size={16}/>{$t(running ? "session.stopAndDelete" : "common.delete")}</button>
      </div>
    </div>
  </div>
{/if}

{#if removed.length}
  <div class="session-undo-stack" role="status">
    {#each removed as item (item.id)}
      <div class="session-undo"><span>{item.failure || $t("session.deleted", { title: item.target.title || $t("session.untitled") })}</span>{#if !item.failure}<button type="button" onclick={() => undo(item.id)} disabled={item.busy}>{$t("panel.undo")}</button>{/if}</div>
    {/each}
  </div>
{/if}
