<script lang="ts">
  import { AlertTriangle, ArrowLeftRight, ArrowUpDown, Columns2, ExternalLink, LoaderCircle, Maximize2, Minimize2, RotateCw, Rows2, X } from "@lucide/svelte";
  import { onMount } from "svelte";
  import { t } from "./i18n";
  import EmbeddedAppIcon from "./EmbeddedAppIcon.svelte";
  import type { EmbeddedAppInfo } from "./embedded-apps";
  import { selectWorkspaceViewerLayout, type WorkspaceViewerLayout, type WorkspaceViewerLayoutState } from "./workspace-viewer-layout";

  // Shows an operator-registered local web app inside the same window / split /
  // fullscreen frame as the workspace file viewer, so it can sit beside a
  // conversation. The app is served same-origin under /api/apps/<id>/.
  export let app:EmbeddedAppInfo;
  export let onlayoutchange:(state:WorkspaceViewerLayoutState)=>void=()=>{};
  export let onclose:()=>void;

  let dialog:HTMLDialogElement;
  let frame:HTMLIFrameElement|undefined;
  let layoutState:WorkspaceViewerLayoutState={layout:"window",reversed:false};
  let state:"checking"|"loading"|"ready"|"error"="checking";
  let frameKey=0;

  async function check(){
    state="checking";
    try{
      const response=await fetch(app.path,{method:"HEAD",cache:"no-store",credentials:"same-origin"});
      state=response.ok?"loading":"error";
      if(response.ok)frameKey+=1;
    }catch{state="error";}
  }
  function reload(){
    if(state==="ready"&&frame?.contentWindow){try{frame.contentWindow.location.reload();state="loading";return;}catch{/* fall back to a fresh frame */}}
    void check();
  }
  function chooseLayout(next:WorkspaceViewerLayout){
    const nextState=selectWorkspaceViewerLayout(layoutState,next);
    if(nextState===layoutState)return;
    layoutState=nextState;onlayoutchange(layoutState);
  }
  function close(){if(dialog.open)dialog.close();else onclose();}

  onMount(()=>{
    const syncViewport=()=>dialog.style.setProperty("--viewer-vh",`${Math.round(window.visualViewport?.height??window.innerHeight)}px`);
    dialog.show();syncViewport();
    window.visualViewport?.addEventListener("resize",syncViewport);
    void check();
    return()=>{window.visualViewport?.removeEventListener("resize",syncViewport);if(dialog.open)dialog.close();};
  });
</script>

<dialog bind:this={dialog} class="viewer-dialog layout-{layoutState.layout}" class:layout-reversed={layoutState.reversed} onclose={onclose} oncancel={(event)=>{event.preventDefault();close();}} onclick={(event)=>layoutState.layout==="window"&&event.target===event.currentTarget&&close()}>
  <div class="viewer" role="dialog" aria-modal={layoutState.layout==="window"||layoutState.layout==="fullscreen"} aria-labelledby="embedded-app-title">
    <header>
      <span class="app-badge" aria-hidden="true"><EmbeddedAppIcon icon={app.icon} size={17}/></span>
      <span class="viewer-location"><h2 id="embedded-app-title">{app.title}</h2></span>
      <button class="icon-action" aria-label={$t("embeddedApp.reload")} title={$t("embeddedApp.reload")} onclick={reload}><RotateCw size={16}/></button>
      <a class="icon-action" href={app.path} target="_blank" rel="noopener" aria-label={$t("embeddedApp.openNewTab")} title={$t("embeddedApp.openNewTab")}><ExternalLink size={16}/></a>
      <nav class="viewer-layout-controls" aria-label={$t("workspace.viewerLayout")}>
        <button class:active={layoutState.layout==="window"} aria-label={$t("workspace.layoutWindow")} title={$t("workspace.layoutWindow")} aria-pressed={layoutState.layout==="window"} onclick={()=>chooseLayout("window")}><Minimize2 size={17}/></button>
        <button class:active={layoutState.layout==="columns"} aria-label={$t(layoutState.layout==="columns"?"workspace.reverseColumns":"workspace.layoutColumns")} title={$t(layoutState.layout==="columns"?"workspace.reverseColumns":"workspace.layoutColumns")} aria-pressed={layoutState.layout==="columns"} onclick={()=>chooseLayout("columns")}>{#if layoutState.layout==="columns"}<ArrowLeftRight size={17}/>{:else}<Columns2 size={17}/>{/if}</button>
        <button class:active={layoutState.layout==="rows"} aria-label={$t(layoutState.layout==="rows"?"workspace.reverseRows":"workspace.layoutRows")} title={$t(layoutState.layout==="rows"?"workspace.reverseRows":"workspace.layoutRows")} aria-pressed={layoutState.layout==="rows"} onclick={()=>chooseLayout("rows")}>{#if layoutState.layout==="rows"}<ArrowUpDown size={17}/>{:else}<Rows2 size={17}/>{/if}</button>
        <button class:active={layoutState.layout==="fullscreen"} aria-label={$t("workspace.layoutFullscreen")} title={$t("workspace.layoutFullscreen")} aria-pressed={layoutState.layout==="fullscreen"} onclick={()=>chooseLayout("fullscreen")}><Maximize2 size={17}/></button>
      </nav>
      <button class="icon-action" aria-label={$t("a11y.closeDialog")} title={$t("common.close")} onclick={close}><X size={20}/></button>
    </header>
    <main class="app-body">
      {#if state==="error"}
        <div class="app-state" role="alert"><AlertTriangle size={22}/><strong>{$t("embeddedApp.unavailable",{name:app.title})}</strong><small>{$t("embeddedApp.unavailableBody")}</small><button class="retry" onclick={check}>{$t("common.retry")}</button></div>
      {:else}
        {#if state!=="ready"}<div class="app-state overlay" role="status" aria-live="polite"><LoaderCircle class="spin" size={22}/><small>{$t("embeddedApp.loading",{name:app.title})}</small></div>{/if}
        {#if frameKey}
          {#key frameKey}<iframe bind:this={frame} src={app.path} title={$t("embeddedApp.frameTitle",{name:app.title})} allow="clipboard-read; clipboard-write; fullscreen" referrerpolicy="same-origin" onload={()=>state="ready"}></iframe>{/key}
        {/if}
      {/if}
    </main>
  </div>
</dialog>

<style>
  .viewer-dialog{width:100%;max-width:none;height:100%;max-height:none;margin:0;padding:var(--space-4);border:0;background:transparent;color:var(--text)}
  .viewer-dialog[open]{display:grid;place-items:center}
  .viewer{width:min(1480px,100%);height:calc(100dvh - 2rem);background:var(--panel);border:1px solid var(--line);border-radius:var(--radius-lg);display:flex;flex-direction:column;overflow:hidden;box-shadow:var(--shadow-lg)}
  .viewer>header{flex:none;display:flex;align-items:center;gap:var(--space-2);padding:var(--space-2) var(--space-3);border-bottom:1px solid var(--line)}
  .viewer-location{display:grid;min-width:0;flex:1}
  .viewer h2{margin:0;font-size:var(--text-md);font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .app-badge{display:inline-grid;place-items:center;flex:none;width:28px;height:28px;border-radius:var(--radius-sm);background:var(--accent-soft);color:var(--accent-strong)}
  .icon-action{display:inline-flex;align-items:center;justify-content:center;flex:none;min-width:36px;min-height:36px;padding:0;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--surface-2);color:var(--text);text-decoration:none;transition:background .15s,border-color .15s}
  .icon-action:hover{background:var(--surface-3);border-color:var(--accent)}
  .icon-action:focus-visible,.viewer-layout-controls button:focus-visible,.retry:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
  .app-body{position:relative;display:flex;min-height:0;flex:1;background:var(--bg)}
  iframe{display:block;flex:1;width:100%;height:100%;min-height:0;border:0;background:var(--bg)}
  .app-state{display:grid;place-content:center;justify-items:center;gap:var(--space-2);flex:1;padding:var(--space-5);color:var(--muted);text-align:center}
  .app-state strong{color:var(--text);font-weight:600}
  .app-state.overlay{position:absolute;inset:0;z-index:1;background:var(--bg)}
  .retry{min-height:36px;padding:0 var(--space-4);border:1px solid var(--accent);border-radius:var(--radius-sm);background:var(--accent);color:var(--on-accent);font-weight:600}
  .viewer-dialog{position:fixed;inset:0;z-index:60}
  .viewer-dialog.layout-window{background:rgba(0,0,0,.6)}
  .viewer-dialog.layout-columns{width:50vw;height:100dvh;left:auto;right:0;padding:.5rem 0 .5rem .5rem}
  .viewer-dialog.layout-columns.layout-reversed{left:0;right:auto;padding:.5rem .5rem .5rem 0}
  .viewer-dialog.layout-rows{width:100vw;height:50dvh;top:auto;bottom:0;padding:.5rem .5rem 0}
  .viewer-dialog.layout-rows.layout-reversed{top:0;bottom:auto;padding:0 .5rem .5rem}
  .viewer-dialog.layout-fullscreen{padding:0}
  .viewer-dialog.layout-columns .viewer,.viewer-dialog.layout-rows .viewer,.viewer-dialog.layout-fullscreen .viewer{width:100%;height:100%;max-width:none;border-radius:0}
  .viewer-layout-controls{display:flex;flex:none;gap:.2rem;padding:.2rem;border:1px solid var(--line);border-radius:9px;background:var(--surface-2)}
  .viewer-layout-controls button{display:inline-flex;align-items:center;min-width:36px;min-height:36px;padding:0;justify-content:center;border:1px solid transparent;border-radius:7px;background:transparent;color:var(--muted)}
  .viewer-layout-controls button:hover{background:var(--surface-3);color:var(--text)}
  .viewer-layout-controls button.active{border-color:color-mix(in srgb,var(--accent) 48%,var(--line));background:var(--accent-soft);color:var(--accent-strong)}
  @media(max-width:760px){
    .viewer-dialog{padding:0;align-items:start}
    .viewer{height:var(--viewer-vh,100dvh);border-radius:0}
    .viewer>header{padding:var(--space-1) var(--space-2);overflow-x:auto;scrollbar-width:none}
    .viewer>header::-webkit-scrollbar{display:none}
    .viewer-location{min-width:96px}
    /* A phone shows the app full screen; split layouts would leave no room. */
    .viewer-layout-controls{display:none}
  }
</style>
