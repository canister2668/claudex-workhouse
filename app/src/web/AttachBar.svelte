<script lang="ts" context="module">
  export type Attachment = { path: string; name: string; size: number };
</script>

<script lang="ts">
  import { uuid } from "./uuid";
  import { responseFailure } from "./api-client";
  import { ChevronLeft, CloudDownload, CloudUpload, Folder, LoaderCircle, Paperclip, Plus, X } from "@lucide/svelte";
  import { formatFileSize, locale, t } from "./i18n";

  import { anchorComposerPanel } from "./composer-overlay";
  export let mobileMenuId: string | null = null;
  let attachTrigger: HTMLButtonElement, attachMenu: HTMLDivElement;

  export let attachments: Attachment[] = [];
  export let disabled = false;

  let input: HTMLInputElement;
  let uploading = false;
  let error = "";

  function clipboardName(file: File, index: number) {
    if (file.name && file.name !== "image.png") return file.name;
    const extension = file.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
    return `clipboard-${new Date().toISOString().replace(/[:.]/g, "-")}-${index + 1}.${extension}`;
  }

  async function uploadFiles(files: File[], fromClipboard = false) {
    if (!files.length) return false;
    uploading = true; error = "";
    try {
      const form = new FormData();
      for (const [index, file] of files.entries()) form.append("file", file, fromClipboard ? clipboardName(file, index) : file.name);
      const response = await fetch("/api/uploads", { method: "POST", body: form, headers: { "X-Claudex-Workhouse-Request": "1", Accept: "application/json" } });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw responseFailure(response, body);
      attachments = [...attachments, ...(body.files ?? [])];
      return true;
    } catch (e) { error = e instanceof Error ? e.message : String(e); }
    finally { uploading = false; }
    return false;
  }

  async function onFiles() {
    const files = Array.from(input.files ?? []);
    if (!files.length) return;
    await uploadFiles(files);
    input.value = "";
  }

  // A file already in the user's Drive is fetched by the server, so it never
  // passes through the browser upload at all. Only what the user picks
  // here is imported — nothing reads the prompt.
  let protonOpen = false, protonBusy = false, protonError = "", protonPath = "";
  let protonFolders: string[] = [], protonFiles: Array<{ name: string; remotePath: string; size: number | null }> = [];

  async function loadProton(next = protonPath) {
    protonBusy = true; protonError = "";
    try {
      const response = await fetch(`/api/proton-drive/inbox?path=${encodeURIComponent(next)}`, { headers: { "X-Claudex-Workhouse-Request": "1", Accept: "application/json" } });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw body.code === "PROTON_DISABLED" ? new Error($t("proton.enableFirst")) : responseFailure(response, body);
      protonPath = next; protonFolders = body.folders ?? []; protonFiles = body.files ?? [];
    } catch (e) { protonError = e instanceof Error ? e.message : String(e); }
    finally { protonBusy = false; }
  }

  async function openProton() { protonOpen = true; await loadProton(""); }

  async function importProton(remotePath: string) {
    if (protonBusy) return;
    protonBusy = true; protonError = "";
    try {
      const response = await fetch("/api/proton-drive/imports", {
        method: "POST",
        headers: { "X-Claudex-Workhouse-Request": "1", Accept: "application/json", "Content-Type": "application/json", "Idempotency-Key": uuid() },
        body: JSON.stringify({ remotePath })
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw responseFailure(response, body);
      attachments = [...attachments, body.attachment];
      protonOpen = false;
    } catch (e) { protonError = e instanceof Error ? e.message : String(e); }
    finally { protonBusy = false; }
  }

  export async function handlePaste(event: ClipboardEvent) {
    if (disabled || uploading) return false;
    const images = Array.from(event.clipboardData?.files ?? []).filter(file => file.type.startsWith("image/"));
    if (!images.length) return false;
    event.preventDefault();
    return uploadFiles(images, true);
  }
</script>

{#if mobileMenuId}
  <button type="button" class="composer-attach-trigger" bind:this={attachTrigger} popovertarget={mobileMenuId} aria-label={$t("rev3Composer.attachMenu")} title={$t("rev3Composer.attachMenu")} disabled={disabled||uploading}><Plus size={16}/></button>
  <div class="composer-attach-popover" id={mobileMenuId} bind:this={attachMenu} popover="auto" use:anchorComposerPanel={()=>attachTrigger} role="group" aria-label={$t("rev3Composer.attachMenu")}>
    <strong class="sheet-title">{$t("rev3Composer.attachMenu")}</strong>
    <button type="button" disabled={disabled||uploading} aria-label={$t("rev3Composer.attachFile")} onclick={()=>{attachMenu.hidePopover();input.click();}}><Paperclip size={15}/><span>{$t("rev3Composer.attachFile")}<small>{$t("attachment.hint")}</small></span></button>
    <button type="button" disabled={disabled||uploading} aria-label={$t("rev3Composer.attachCloud")} onclick={()=>{attachMenu.hidePopover();void openProton();}}><CloudUpload size={15}/><span>{$t("rev3Composer.attachCloud")}<small>{$t("proton.pickerTitle")}</small></span></button>
  </div>
{/if}
<button type="button" class="icon-button attach" class:desktop-attachment={mobileMenuId} onclick={() => input.click()} disabled={disabled || uploading} aria-label={$t("attachment.add")} title={$t("attachment.hint")}><Paperclip size={18}/></button>
<input bind:this={input} type="file" multiple hidden onchange={onFiles}/>
<button type="button" class="icon-button attach proton" class:desktop-attachment={mobileMenuId} onclick={openProton} disabled={disabled || uploading} aria-label={$t("proton.attach")} title={$t("proton.attach")}><CloudDownload size={18}/></button>
{#if protonOpen}
  <div class="modal-backdrop" role="presentation" onclick={(event)=>{if(event.target===event.currentTarget)protonOpen=false;}}>
    <div class="modal proton-picker" role="dialog" aria-modal="true" aria-labelledby="proton-picker-title">
      <header>
        <h2 id="proton-picker-title">{$t("proton.pickerTitle")}</h2>
        <button class="icon-button" aria-label={$t("a11y.closeDialog")} onclick={()=>protonOpen=false}><X size={20}/></button>
      </header>
      <p class="proton-picker-body">{$t("proton.pickerBody")}</p>
      <p class="proton-picker-path"><code>{protonPath || "/"}</code></p>
      {#if protonError}<p class="proton-picker-error" role="alert">{protonError}</p>{/if}
      {#if protonBusy}<p class="proton-picker-status"><LoaderCircle class="spin" size={16}/>{$t("proton.importing")}</p>{/if}
      <ul class="proton-picker-list">
        {#if protonPath}
          <li><button type="button" onclick={()=>loadProton(protonPath.split("/").slice(0,-1).join("/"))} disabled={protonBusy}><ChevronLeft size={15}/><span>{$t("proton.up")}</span></button></li>
        {/if}
        {#each protonFolders as folder (folder)}
          <li><button type="button" onclick={()=>loadProton(protonPath?`${protonPath}/${folder}`:folder)} disabled={protonBusy}><Folder size={15}/><span>{folder}</span></button></li>
        {/each}
        {#each protonFiles as file (file.remotePath)}
          <li><button type="button" class="file" onclick={()=>importProton(file.remotePath)} disabled={protonBusy}><CloudDownload size={15}/><span>{file.name}</span>{#if file.size!==null}<em>{formatFileSize(file.size,$locale)}</em>{/if}</button></li>
        {/each}
        {#if !protonBusy && !protonFolders.length && !protonFiles.length}<li class="empty">{$t("proton.empty")}</li>{/if}
      </ul>
    </div>
  </div>
{/if}
{#if attachments.length || uploading || error}
  <div class="attach-chips">
    {#each attachments as item, index}
      <span class="attach-chip"><code>{item.name}</code><em>{formatFileSize(item.size,$locale)}</em><button type="button" aria-label={$t("attachment.remove")} onclick={() => (attachments = attachments.filter((_, i) => i !== index))}><X size={13}/></button></span>
    {/each}
    {#if uploading}<span class="attach-status">{$t("attachment.uploading")}</span>{/if}
    {#if error}<span class="attach-status err">{error}</span>{/if}
  </div>
{/if}

<style>
  .composer-attach-popover{position:fixed;inset:auto;left:var(--panel-left,0);top:var(--panel-top,0);max-height:var(--panel-height,100%);margin:0;padding:var(--space-1);border:1px solid var(--line-strong);border-radius:var(--radius-lg);background:var(--surface);color:var(--text);box-shadow:var(--shadow-lg)}
  .composer-attach-popover:popover-open{display:grid;gap:var(--space-1)}
  .composer-attach-popover button{display:flex;align-items:center;gap:var(--space-2);min-height:calc(var(--space-6) + var(--space-1));padding:var(--space-2) var(--space-3);border:0;border-radius:var(--radius-sm);background:transparent;color:var(--text);font-size:var(--text-sm);font-weight:600;text-align:start}
  .sheet-title{display:none}
  .composer-attach-popover button span{display:grid;gap:var(--space-1)}
  .composer-attach-popover small{font-size:var(--text-xs);font-weight:400;color:var(--muted)}
  .composer-attach-popover button:is(:hover,:focus-visible){background:var(--surface-2)}
  @media(max-width:760px){
    .composer-attach-popover{inset:auto 0 max(0px,calc(100% - var(--viewport-top,0px) - var(--viewport-height,100dvh)));width:100%;max-width:100%;border-radius:var(--radius-lg) var(--radius-lg) 0 0;padding:var(--space-2) var(--space-2) max(var(--space-3),env(safe-area-inset-bottom))}
    .sheet-title{display:block;padding:var(--space-1) var(--space-2);border-bottom:1px solid var(--line);color:var(--muted);font-size:var(--text-xs)}
    .composer-attach-popover:popover-open::before{content:"";display:block;width:var(--space-6);height:var(--space-1);margin:0 auto var(--space-1);border-radius:var(--radius-pill);background:var(--line-strong)}
    .composer-attach-popover::backdrop{background:var(--overlay-medium)}
  }
</style>
