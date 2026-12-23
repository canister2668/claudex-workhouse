<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import { SlidersHorizontal, X } from "@lucide/svelte";
  import { t } from "./i18n";
  import { anchorComposerPanel } from "./composer-overlay";

  import { providerDisplayName } from "./provider-display";

  let {title,provider,anchor,onclose,children}:{
    title:string;provider?:string;anchor:HTMLElement|null;onclose:()=>void;children:Snippet;
  }=$props();
  let panel:HTMLDialogElement;
  onMount(()=>{
    const previous=document.activeElement;
    const phone=window.matchMedia("(max-width:760px)");
    function present(){
      if(panel.open)panel.close();
      if(panel.matches(":popover-open"))panel.hidePopover();
      if(phone.matches){
        panel.removeAttribute("popover");
        panel.showModal();
      }else{
        panel.setAttribute("popover","auto");
        panel.showPopover();
        panel.querySelector<HTMLElement>("header button")?.focus({preventScroll:true});
      }
    }
    function onToggle(){
      if(!phone.matches&&!panel.open&&!panel.matches(":popover-open"))onclose();
    }
    present();
    const placement=anchorComposerPanel(panel,()=>anchor);
    phone.addEventListener("change",present);
    panel.addEventListener("toggle",onToggle);
    return ()=>{
      phone.removeEventListener("change",present);
      panel.removeEventListener("toggle",onToggle);
      placement.destroy();
      if(panel.open)panel.close();
      if(panel.matches(":popover-open"))panel.hidePopover();
      if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});
    };
  });
  function dismissOutside(event:MouseEvent){
    if(event.target!==panel)return;
    const rect=panel.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)onclose();
  }
</script>
<dialog class="composer-settings-panel" bind:this={panel} aria-label={title} oncancel={(event)=>{event.preventDefault();onclose();}} onclick={dismissOutside}>
  <header><SlidersHorizontal size={16}/><strong>{title}</strong>{#if provider}<span class="provider"><i style:background={'var(--provider-'+provider+')'}></i>{providerDisplayName(provider)}</span>{/if}<button type="button" aria-label={$t("a11y.closeDialog")} title={$t("a11y.closeDialog")} onclick={onclose}><X size={18}/></button></header>
  <div class="settings-content">{@render children()}</div>
</dialog>
<style>
  .composer-settings-panel{position:fixed;inset:auto;margin:0;left:var(--panel-left,0);top:var(--panel-top,0);width:min(100%,calc(var(--space-6) * 14));max-height:min(var(--panel-height,100%),var(--viewport-height,100dvh));overflow:auto;overscroll-behavior:contain;padding:0;color:var(--text);background:var(--surface);border:1px solid var(--line-strong);border-radius:var(--radius-lg);box-shadow:var(--shadow-lg)}
  .composer-settings-panel:popover-open{display:block}
  .composer-settings-panel::backdrop{background:transparent}
  header{display:flex;align-items:center;justify-content:space-between;gap:var(--space-2);padding:var(--space-1) var(--space-3);border-bottom:1px solid var(--line);background:var(--surface);position:sticky;top:0;z-index:1}
  .provider{display:inline-flex;align-items:center;gap:var(--space-1);color:var(--muted);font-size:var(--text-xs)}
  .provider i{width:var(--space-2);height:var(--space-2);border-radius:var(--radius-pill)}
  strong{font-size:var(--text-sm);font-weight:700}
  header button{margin-left:auto;display:grid;place-items:center;width:calc(var(--space-6) + var(--space-1));height:calc(var(--space-6) + var(--space-1));border:0;border-radius:var(--radius-sm);background:transparent;color:var(--muted)}
  header button:is(:hover,:focus-visible){background:var(--surface-2)}
  .settings-content{display:grid;gap:var(--space-3);padding:var(--space-3);font-size:var(--text-sm)}
  .settings-content :global(footer){display:flex;align-items:center;justify-content:flex-end;gap:var(--space-2)}
  .settings-content :global(.composer-field),.settings-content :global(label:has(>select)){display:grid;gap:var(--space-1);min-width:0}
  .settings-content :global(select){max-width:100%;min-width:0}
  .settings-content :global(label>select){width:100%;min-height:calc(var(--space-6) + var(--space-1));padding-inline:var(--space-2);border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:var(--bg);color:var(--text);font:inherit}
  .settings-content :global(.composer-danger),.settings-content :global(.composer-danger-notice){display:grid;gap:var(--space-1);padding:var(--space-2);border:1px solid var(--err);border-radius:var(--radius-md);background:var(--err-soft);color:var(--err)}
  .settings-content :global(.danger-confirm){display:flex;gap:var(--space-2);align-items:center}
  .settings-content :global(footer .primary){flex:none;width:auto;min-height:calc(var(--space-6) + var(--space-1));margin:0;border-radius:var(--radius-pill);padding-inline:var(--space-3);font-weight:600}
  @media(max-width:760px){
    .composer-settings-panel{inset:auto 0 max(0px,calc(100% - var(--viewport-top,0px) - var(--viewport-height,100dvh)));width:100%;max-width:100%;max-height:calc(var(--viewport-height,100dvh) - var(--space-4));border-radius:var(--radius-lg) var(--radius-lg) 0 0;padding-bottom:env(safe-area-inset-bottom)}
    .composer-settings-panel::before{content:"";display:block;margin:var(--space-2) auto;width:var(--space-6);height:var(--space-1);background:var(--line-strong);border-radius:var(--radius-pill)}
    .composer-settings-panel::backdrop{background:var(--overlay-medium)}
  }
</style>
