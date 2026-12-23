<script lang="ts">
  import {AlertTriangle,ExternalLink,Image,Monitor,MoreHorizontal,Play,RefreshCw,ShieldCheck,Smartphone,SunMoon} from "@lucide/svelte";
  import {onDestroy,onMount,tick} from "svelte";
  import {htmlPreviewImageReferences,embedHtmlPreviewImages} from "./html-preview-images";
  import {buildHtmlPreview} from "./html-preview-compatibility";
  import type {HtmlPreviewCanvas,HtmlPreviewMode,HtmlPreviewReadResponse,HtmlPreviewResult,HtmlPreviewViewport} from "./html-preview-types";
  import {t} from "./i18n";

  export let api:(path:string,init?:RequestInit)=>Promise<any>;
  export let workspaceId:string;
  export let file:{id:string;name:string;sensitive:boolean};

  let source:HtmlPreviewReadResponse|null=null,result:HtmlPreviewResult|null=null,loading=false,processing=false,error="",detailsOpen=false;
  let previewToolsOpen=typeof window!=="undefined"&&window.matchMedia("(min-width:761px)").matches;
  let mode:HtmlPreviewMode="run",viewport:HtmlPreviewViewport="desktop",canvas:HtmlPreviewCanvas="light",allowExternalImages=readExternal();
  // "run" shows the file as written, scripts included. The server sends it with
  // a sandbox policy; the frame repeats it, which must never share our origin.
  function readExternal(){try{return localStorage.getItem("deck-html-preview-external")==="1";}catch{return false;}}
  $: runUrl=source?`/api/workspaces/${encodeURIComponent(workspaceId)}/files/html-run?fileId=${encodeURIComponent(file.id)}&confirmSensitive=${file.sensitive?1:0}&external=${allowExternalImages?1:0}&revision=${source.revision}`:"";
  let previewModeLabel=$t("htmlPreview.run");
  $: previewModeLabel=$t(mode==="run"?"htmlPreview.run":"htmlPreview.safe");
  let frame:HTMLIFrameElement;
  const cache=new Map<string,HtmlPreviewResult>();
  const previewUrls=new Set<string>();

  const message=(value:unknown)=>value instanceof Error?value.message:String(value);
  const key=()=>source?`${source.revision}:${mode}:${allowExternalImages}:${viewport}`:"";
  async function transform(){
    if(!source)return;
    if(mode==="run"){result=null;return;}
    const cacheKey=key(),cached=cache.get(cacheKey);
    if(cached){result=cached;return;}
    processing=true;await tick();
    try{const next=buildHtmlPreview(embedHtmlPreviewImages(source.content,source.images),{mode,allowExternalImages});cache.set(cacheKey,next);result=next;}
    catch(value){error=message(value);result=null;}
    finally{processing=false;}
  }
  let loads=0;
  async function load(force=false){
    if(file.sensitive&&!confirm($t("htmlPreview.sensitiveConfirm")))return;
    loading=true;error="";
    try{
      let next=await api(`/api/workspaces/${workspaceId}/files/html-preview`,{method:"POST",body:JSON.stringify({fileId:file.id,confirmSensitive:file.sensitive})}) as HtmlPreviewReadResponse;
      const imageReferences=mode==="run"?[]:htmlPreviewImageReferences(next.content);
      if(imageReferences.length)next=await api(`/api/workspaces/${workspaceId}/files/html-preview`,{method:"POST",body:JSON.stringify({fileId:file.id,confirmSensitive:file.sensitive,imageReferences})}) as HtmlPreviewReadResponse;
      cache.clear();
      source=next;loads++;await transform();
    }catch(value){error=message(value);source=null;result=null;}
    finally{loading=false;}
  }
  async function selectMode(value:HtmlPreviewMode){if(mode===value)return;const wasRun=mode==="run";mode=value;if(wasRun&&source)await load();else await transform();}
  async function selectViewport(value:HtmlPreviewViewport){if(viewport===value)return;viewport=value;await transform();}
  async function toggleImages(){allowExternalImages=!allowExternalImages;try{localStorage.setItem("deck-html-preview-external",allowExternalImages?"1":"0");}catch{}await transform();}
  function openNewWindow(){
    if(mode==="run"){if(runUrl)window.open(runUrl,"_blank","noopener,noreferrer");return;}
    if(!result)return;
    const url=URL.createObjectURL(new Blob([result.srcdoc],{type:"text/html;charset=utf-8"}));
    previewUrls.add(url);
    window.open(url,"_blank","noopener,noreferrer");
    setTimeout(()=>{URL.revokeObjectURL(url);previewUrls.delete(url);},60_000);
  }

  onMount(()=>{const query=window.matchMedia("(min-width:761px)"),sync=()=>previewToolsOpen=query.matches;sync();query.addEventListener("change",sync);void load();return()=>query.removeEventListener("change",sync);});
  onDestroy(()=>{if(frame)frame.srcdoc="";for(const url of previewUrls)URL.revokeObjectURL(url);previewUrls.clear();source=null;result=null;cache.clear();});
</script>

<section class="html-preview">
  <div class="preview-toolbar" aria-label={$t("htmlPreview.controls")}>
    <div class="preview-primary">
      <div class="segments viewport-segments">
        <button class:active={viewport==="desktop"} aria-pressed={viewport==="desktop"} onclick={()=>selectViewport("desktop")}><Monitor size={15}/>{$t("htmlPreview.desktop")}</button>
        <button class:active={viewport==="mobile"} aria-pressed={viewport==="mobile"} onclick={()=>selectViewport("mobile")}><Smartphone size={15}/>{$t("htmlPreview.mobile")}</button>
      </div>
      <button class="icon-action" disabled={mode==="run"?!source:!result} onclick={openNewWindow} aria-label={$t("htmlPreview.openNewWindow")} title={$t("htmlPreview.openNewWindow")}><ExternalLink size={17}/><span>{$t("htmlPreview.openNewWindow")}</span></button>
      <button class="icon-action" disabled={loading} onclick={()=>load(true)} aria-label={$t("htmlPreview.reload")} title={$t("htmlPreview.reload")}><RefreshCw class={loading?"spin":undefined} size={17}/><span>{$t("htmlPreview.reload")}</span></button>
      <details class="preview-more" bind:open={previewToolsOpen}>
        <summary aria-label={$t("nav.moreActions")} title={$t("nav.moreActions")}><MoreHorizontal size={18}/></summary>
        <div class="preview-secondary">
          <strong class="preview-tools-title">{$t("htmlPreview.controls")}</strong>
          <div class="segments mode-segments">
            <button class:active={mode==="run"} aria-pressed={mode==="run"} onclick={()=>selectMode("run")}><Play size={15}/>{$t("htmlPreview.run")}</button>
            <button class:active={mode==="safe"} aria-pressed={mode==="safe"} onclick={()=>selectMode("safe")}><ShieldCheck size={15}/>{$t("htmlPreview.safe")}</button>
          </div>
          <button class="images-action" class:active={allowExternalImages} aria-pressed={allowExternalImages} onclick={toggleImages}><Image size={15}/>{allowExternalImages?$t("htmlPreview.imagesOn"):$t("htmlPreview.imagesOff")}</button>
          <button class="canvas-action" onclick={()=>canvas=canvas==="light"?"dark":"light"}><SunMoon size={15}/>{canvas==="light"?$t("htmlPreview.light"):$t("htmlPreview.dark")}</button>
          {#if result?.diagnostics.length}
            <details class="diagnostics" bind:open={detailsOpen}>
              <summary><strong>{$t("htmlPreview.diagnostics")}</strong><span>{$t("htmlPreview.summary",{tags:result.counts.tags,attributes:result.counts.attributes,css:result.counts.css,resources:result.counts.resources})}</span></summary>
              <ul>{#each result.diagnostics as item,index (`${item.category}:${item.target}:${item.name}:${index}`)}<li><em>{item.category}</em><code>{item.target}{item.name?`.${item.name}`:""}</code><span>{item.detail}</span></li>{/each}</ul>
            </details>
          {/if}
        </div>
      </details>
    </div>
  </div>

  {#if allowExternalImages}<p class="external-note"><Image size={14}/>{$t("htmlPreview.externalWarning")}</p>{/if}
  {#if error}<p class="preview-error">{error}</p>{/if}
  {#if loading||processing}<div class="preview-loading"><RefreshCw class="spin" size={20}/>{loading?$t("htmlPreview.loading"):$t("htmlPreview.processing")}</div>{/if}

  {#if mode==="run"?source:result}
    <div class="preview-canvas {canvas}">
      <div class:mobile={viewport==="mobile"} class="preview-viewport">
        {#if mode==="run"}
          {#key loads}<iframe src={runUrl} sandbox="allow-scripts allow-forms" referrerpolicy="no-referrer" title={$t("htmlPreview.iframeTitle",{name:file.name,mode:previewModeLabel})}></iframe>{/key}
        {:else if result}
          <iframe bind:this={frame} srcdoc={result.srcdoc} sandbox="" referrerpolicy="no-referrer" loading="lazy" title={$t("htmlPreview.iframeTitle",{name:file.name,mode:previewModeLabel})}></iframe>
        {/if}
      </div>
    </div>
  {/if}
</section>

<style>
  .html-preview{position:relative;display:flex;min-height:0;flex:1;flex-direction:column;gap:var(--space-2)}
  .preview-toolbar{display:flex;align-items:center;gap:var(--space-2)}
  .preview-primary{display:grid;grid-template-columns:max-content max-content max-content minmax(0,1fr);align-items:center;gap:var(--space-2);width:100%}
  .preview-toolbar button,.preview-more summary{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 var(--space-3);border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--surface-2);color:var(--text);font-size:var(--text-sm);font-weight:600;transition:background .15s,color .15s,border-color .15s}
  .preview-toolbar button:hover:not(:disabled),.preview-more summary:hover{background:var(--surface-3);border-color:var(--line-strong)}
  .preview-toolbar button:focus-visible,.preview-more summary:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
  .preview-toolbar button:disabled{opacity:.5;cursor:not-allowed}
  .preview-toolbar button.active,.segments button.active{border-color:color-mix(in srgb,var(--accent) 55%,var(--line));background:var(--accent-soft);color:var(--accent-strong)}
  .segments{display:flex;gap:0;border:1px solid var(--line-strong);border-radius:var(--radius-pill);overflow:hidden;background:var(--surface)}
  .segments button{border:0;border-right:1px solid var(--line);border-radius:0;background:transparent;color:var(--muted)}
  .segments button:last-child{border-right:0}
  .segments button:hover{background:var(--surface-2);color:var(--text)}
  .segments button.active{border-color:var(--line);background:var(--accent-soft);color:var(--accent-strong)}
  .preview-more{display:block;grid-column:1/-1;min-width:0}
  .preview-more>summary{display:none;list-style:none}
  .preview-more>summary::-webkit-details-marker{display:none}
  .preview-secondary{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr) minmax(0,1fr);gap:var(--space-2);min-width:0}
  .preview-secondary>.mode-segments{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);min-width:0}
  .preview-secondary>.images-action,.preview-secondary>.canvas-action{width:100%;min-width:0;border-radius:var(--radius-pill)}
  .preview-secondary>.diagnostics{grid-column:1/-1}
  .preview-tools-title{display:none}
  .external-note{display:flex;align-items:flex-start;gap:var(--space-2);margin:0;padding:var(--space-2) var(--space-3);border:1px solid var(--line-strong);border-radius:var(--radius-md);background:var(--surface-2);color:var(--text);font-size:var(--text-sm)}
  .preview-error{margin:0;padding:var(--space-2);color:var(--err)}
  .preview-loading{display:grid;place-items:center;align-content:center;gap:var(--space-2);min-height:180px;color:var(--muted)}
  .diagnostics{flex:none;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--surface-2)}
  .diagnostics summary{display:flex;align-items:center;justify-content:space-between;gap:var(--space-2);padding:var(--space-2) var(--space-3);cursor:pointer}
  .diagnostics summary span{color:var(--muted);font-size:var(--text-xs)}
  .diagnostics ul{display:grid;gap:var(--space-1);max-height:190px;margin:0;padding:var(--space-2);overflow:auto;list-style:none;border-top:1px solid var(--line)}
  .diagnostics li{display:grid;grid-template-columns:auto minmax(150px,1fr) minmax(180px,1.4fr);align-items:start;gap:var(--space-2);font-size:var(--text-xs)}
  .diagnostics em{padding:2px 6px;border-radius:var(--radius-sm);background:var(--surface-3);font-style:normal}
  .diagnostics code{overflow-wrap:anywhere}
  .diagnostics li span{color:var(--muted)}
  .preview-canvas{min-height:0;flex:1;overflow:auto;padding:var(--space-4);border:1px solid var(--line);border-radius:var(--radius-md);background:#f5f5f5}
  .preview-canvas.dark{background:#17191b}
  .preview-viewport{width:100%;height:100%;min-height:0;margin:auto;background:white;box-shadow:var(--shadow-lg)}
  .preview-viewport.mobile{width:min(360px,100%)}
  .preview-viewport iframe{display:block;width:100%;height:100%;min-height:0;border:0;background:white}
  .spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}
  @media(min-width:761px){.preview-more:not([open])>.preview-secondary{display:contents}}
  @media(max-width:760px){
    .preview-primary{display:grid;grid-template-columns:minmax(0,1fr) 38px 38px 38px;gap:6px}
    .preview-toolbar button,.preview-more summary{min-height:38px;padding:0 var(--space-2)}
    .preview-primary>.viewport-segments{display:grid;grid-template-columns:1fr 1fr;min-width:0}
    .viewport-segments button{min-width:0;font-size:var(--text-xs)}
    .icon-action span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    .preview-more{display:block;grid-column:auto}
    .preview-more>summary{display:inline-flex;width:38px;padding:0;cursor:pointer}
    .preview-secondary{position:fixed;z-index:90;left:var(--space-2);right:var(--space-2);bottom:max(var(--space-2),env(safe-area-inset-bottom));display:none;grid-template-columns:1fr 1fr;gap:var(--space-2);padding:var(--space-3);border:1px solid var(--line-strong);border-radius:var(--radius-lg);background:var(--surface);box-shadow:var(--shadow-lg)}
    .preview-more[open]>.preview-secondary{display:grid}
    .preview-tools-title{display:block;grid-column:1/-1;font-size:var(--text-xs);font-weight:600;color:var(--muted)}
    .preview-secondary>.segments{grid-column:1/-1}
    .preview-secondary>button{width:100%}
    .preview-secondary>.diagnostics{grid-column:1/-1}
    .preview-canvas{padding:var(--space-1)}
    .diagnostics summary{align-items:flex-start;flex-direction:column}
    .diagnostics li{grid-template-columns:auto 1fr}
    .diagnostics li span{grid-column:1/-1}
  }
</style>
