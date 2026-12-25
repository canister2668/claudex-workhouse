<script lang="ts">
  import { ArrowUp, Check, ChevronDown, Eye, FileText, ListPlus, LoaderCircle, Play, ShieldAlert, ShieldCheck, ShieldQuestionMark, Square } from "@lucide/svelte";
  import { tick, type Snippet } from "svelte";
  import { t } from "./i18n";
  import AgentFace from "./AgentFace.svelte";
  import { statusEmotion } from "./emotion-state";
  import type { EmotionProvider } from "./emotion-stream";
  import type { AutomationLevel } from "./automation-level";
  import { dismissOnOutside } from "./outside-dismiss";
  import { anchorComposerPanel } from "./composer-overlay";

  type Props={
    id:string;agent?:EmotionProvider|null;agentStatus?:string;model:string;effort?:string;permission?:AutomationLevel|null;providers?:string[];
    input:Snippet;attach?:Snippet;presets?:Snippet;extra?:Snippet;
    modal?:boolean;showConfig?:boolean;disabledOnly?:boolean;settingsDisabled?:boolean;inert?:boolean;
    running?:boolean;hasDraft?:boolean;busy?:boolean;/** This input is on its way. */sendPending?:boolean;/** Sending has to wait, the rest works. */sendBlocked?:boolean;stopping?:boolean;canQueue?:boolean;canSend?:boolean;canPlan?:boolean;canStop?:boolean;shortcut?:string;shortcutAction?:"default"|"plan"|"queue";
    onsettings?:(anchor:HTMLButtonElement)=>void;onsend?:()=>void;onmode?:(mode:"default"|"plan")=>void;onstop?:()=>void;onqueue?:()=>void;
  };
  let {id,agent=null,agentStatus,model,effort="",permission=null,providers=[],input,attach,presets,extra,modal=false,showConfig=true,disabledOnly=false,settingsDisabled=false,inert=false,
    running=false,hasDraft=false,busy=false,sendPending=false,sendBlocked=false,stopping=false,canQueue=false,canSend=true,canPlan=true,canStop=true,shortcut="",shortcutAction="default",onsettings,onsend,onmode,onstop,onqueue}:Props=$props();
  const sendOff=$derived(busy||sendPending||sendBlocked||!hasDraft);
  const permissionKeys={read:"permission.readOnly",confirm:"permission.confirm",auto:"permission.automatic",full:"permission.fullAccess"} as const;
  const icons={read:Eye,confirm:ShieldQuestionMark,auto:ShieldCheck,full:ShieldAlert};
  let menu=$state<HTMLDivElement>(),caret=$state<HTMLButtonElement>();
  let area=$state<HTMLDivElement>(),chip=$state<HTMLButtonElement>();
  let name=$state<HTMLSpanElement>(),intensity=$state<HTMLSpanElement>();
  let menuOpen=$state(false);
  let omitEffort=$state(false);
  function resizeLabel(){
    if(!area||!chip||!name||!intensity)return;
    const style=getComputedStyle(chip);
    const siblings=Array.from(chip.children).filter(el=>el!==name&&el!==intensity);
    const fixed=siblings.reduce((width,el)=>width+el.getBoundingClientRect().width,0);
    const natural=fixed+name.scrollWidth+intensity.scrollWidth+(siblings.length+1)*parseFloat(style.columnGap)+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight);
    omitEffort=natural>area.clientWidth+1;
  }
  function observeWidth(node:HTMLElement){
    const observer=new ResizeObserver(resizeLabel);observer.observe(node);
    return {destroy:()=>observer.disconnect()};
  }
  $effect(()=>{model;effort;permission;providers;$t;void tick().then(resizeLabel);});
  function dismissMenu(){if(menu?.matches(":popover-open"))menu.hidePopover();}
  $effect(()=>{if(inert)dismissMenu();});
  function choose(callback?:()=>void){dismissMenu();caret?.focus({preventScroll:true});callback?.();}
</script>

<div class="shared-composer" data-agent={agent??null} class:detail-composer={!modal} class:composer={!modal} class:modal-composer={modal} {inert}>
  {@render input()}
  {#if !disabledOnly}
    {#if modal}<div class="preset-strip">{@render attach?.()}{@render presets?.()}</div>{/if}
    {#if !modal||showConfig||extra}
    <div class="detail-composer-tools shared-toolbar">
      {#if !modal}{@render attach?.()}{/if}
      {#if showConfig}
      <div class="config-space" bind:this={area} use:observeWidth>
        <button type="button" class="composer-config-chip" bind:this={chip} disabled={busy||settingsDisabled} aria-haspopup="dialog" aria-describedby={permission?id+"-permission":undefined} aria-label={$t("session.modelPermissionSettings")} title={$t("session.changeModelPermission")} onclick={(event)=>onsettings?.(event.currentTarget)}>
          {#if providers.length}<span class="provider-stack" aria-hidden="true">{#each providers as provider}<i style:background={'var(--provider-'+provider+')'}></i>{/each}</span>{/if}
          {#if permission}
            {@const Icon=icons[permission]}
            <span id={id+"-permission"} class="composer-permission" class:full={permission==="full"} role="img" aria-label={$t(permissionKeys[permission])} title={$t(permissionKeys[permission])}>
              <Icon size={15}/>{#if permission==="full"}<b>{$t("rev4Composer.full")}</b>{:else if !modal}<b class="permission-label">{$t(permissionKeys[permission])}</b>{/if}
            </span>
          {/if}
          <span class="composer-config-model" bind:this={name}>{model}</span>
          {#if effort}<span class="composer-effort" class:hidden-effort={omitEffort} bind:this={intensity} aria-hidden={omitEffort}>· {effort}</span>{/if}
          <ChevronDown size={13}/>
        </button>
      </div>
      {/if}
      {@render extra?.()}
      {#if !modal}
        {#if running}
          <button type="button" class="composer-stop" class:icon-only={hasDraft} disabled={busy||!canStop} onclick={onstop} aria-label={$t(stopping?"followup.stopping":"common.stop")} title={$t(stopping?"followup.stopping":"common.stop")}>{#if stopping}<LoaderCircle class="spin" size={14}/>{:else}<Square size={14}/>{/if}{#if !hasDraft}<span>{$t(stopping?"followup.stopping":"common.stop")}</span>{/if}</button>
        {/if}
        {#if !running||hasDraft}
          <div class="composer-split">
            <button type="button" class="composer-main" aria-busy={sendPending} disabled={sendOff||(running?!canQueue:!canSend)} onclick={()=>running?onqueue?.():onsend?.()}>{#if sendPending}<LoaderCircle class="spin" size={15}/>{$t("followup.sendingShort")}{:else}<ArrowUp size={15}/>{running?$t("queue.title"):$t("common.send")}{/if}</button>
            <button type="button" class="composer-split-toggle" bind:this={caret} disabled={busy||sendPending||sendBlocked} popovertarget={id+"-send-options"} aria-expanded={menuOpen} aria-label={$t("rev4Composer.sendOptions")} title={$t("rev4Composer.sendOptions")}><ChevronDown size={14}/></button>
          </div>
          <div class="composer-send-menu" role="group" aria-label={$t("rev4Composer.sendOptions")} id={id+"-send-options"} bind:this={menu} popover="auto" use:anchorComposerPanel={()=>caret??null}
            ontoggle={event=>menuOpen=event.currentTarget.matches(":popover-open")}
            use:dismissOnOutside={{onDismiss:dismissMenu,triggerSelector:'[popovertarget="'+id+'-send-options"]'}}>
            <div class="sheet-title">{$t("rev4Composer.sendOptions")}</div>
            <button type="button" class:current={shortcutAction==="default"} disabled={sendOff||!canSend||running} onclick={()=>choose(()=>onmode?.("default"))}><Play size={16}/><span><strong>{$t("workMode.default")}</strong><small>{$t("workMode.defaultDescription")}</small></span>{#if shortcut&&shortcutAction==="default"}<kbd>{shortcut}</kbd>{/if}{#if shortcutAction==="default"}<Check class="mode-check" size={14}/>{/if}</button>
            <button type="button" class:current={shortcutAction==="plan"} disabled={sendOff||!canPlan||running} onclick={()=>choose(()=>onmode?.("plan"))}><FileText size={16}/><span><strong>{$t("rev4Composer.sendPlan")}</strong><small>{$t("workMode.planDescription")}</small></span>{#if shortcut&&shortcutAction==="plan"}<kbd>{shortcut}</kbd>{/if}{#if shortcutAction==="plan"}<Check class="mode-check" size={14}/>{/if}</button>
            <button type="button" class:current={shortcutAction==="queue"} disabled={sendOff||!canQueue} onclick={()=>choose(onqueue)}><ListPlus size={16}/><span><strong>{$t("conversation.queueSend")}</strong><small>{$t("rev4Composer.queueHint")}</small></span>{#if shortcut&&shortcutAction==="queue"}<kbd>{shortcut}</kbd>{/if}{#if shortcutAction==="queue"}<Check class="mode-check" size={14}/>{/if}</button>
          </div>
        {/if}
      {/if}
    </div>
    {/if}
  {/if}
</div>
{#if agent&&!modal}<div class="composer-agent" data-agent={agent} aria-hidden="true"><AgentFace provider={agent} shape="full" emotion={statusEmotion(agentStatus)}/></div>{/if}

<style>
  .shared-composer{--touch:calc(var(--space-6) + var(--space-1));min-width:0;border:1px solid var(--line-strong);border-radius:var(--radius-lg);background:var(--bg)}
  .shared-composer :global(textarea){width:100%;display:block;resize:none;font:inherit;color:var(--text);background:transparent;border:0;border-radius:var(--radius-lg);padding:var(--space-3);min-height:calc(var(--space-6) * 2 + var(--space-1));font-size:var(--text-sm)}
  .shared-toolbar,.preset-strip{display:flex;align-items:center;flex-wrap:wrap;gap:var(--space-1);padding:var(--space-1) var(--space-2) var(--space-2);background:transparent;min-width:0}
  .config-space{min-width:0;flex:1;container-type:inline-size}
  @container (max-width:135px){.permission-label{display:none}}
  .composer-config-chip,.shared-composer :global(.composer-attach-trigger){display:inline-flex;position:relative;align-items:center;justify-content:center;gap:var(--space-1);min-width:var(--touch);max-width:100%;min-height:var(--touch);padding:0 var(--space-2);border:0;border-radius:var(--radius-sm);background:transparent;color:var(--muted);font-size:var(--text-xs);font-weight:600;white-space:nowrap}
  .shared-composer :global(.composer-attach-trigger){width:var(--touch);flex:none}
  .shared-composer :global(.desktop-attachment){display:none}
  .shared-composer :global(.attach-chips){position:static;flex-basis:100%;order:1}
  .shared-composer :global(.attach-chip){height:auto;max-height:none;min-height:var(--touch)}
  .shared-composer :global(.attach-chip button){height:var(--touch);width:var(--touch)}
  .composer-config-chip:is(:hover,:focus-visible),.shared-composer :global(.composer-attach-trigger:is(:hover,:focus-visible)){background:var(--surface-2)}
  .composer-config-chip :global(svg),.composer-permission,.composer-effort,.provider-stack{flex:none}
  .composer-config-model{overflow:hidden;min-width:0;text-overflow:ellipsis;color:var(--text)}
  .composer-permission,.provider-stack{display:inline-flex;align-items:center;gap:var(--space-1)}
  .composer-permission.full{color:var(--err)}
  .composer-permission b{font-weight:600}
  .provider-stack i{width:var(--space-2);height:var(--space-2);border-radius:var(--radius-pill)}
  .composer-effort{font-weight:400}
  .hidden-effort{position:absolute;visibility:hidden;pointer-events:none}
  .composer-split{display:flex;align-items:stretch;flex:none;border-radius:var(--radius-pill);background:var(--accent);color:var(--on-accent);overflow:hidden}
  .composer-split button,.composer-stop{display:inline-flex;align-items:center;justify-content:center;gap:var(--space-1);min-width:var(--touch);min-height:var(--touch);border:0;border-radius:0;white-space:nowrap;font-size:var(--text-xs);font-weight:700;color:inherit;background:transparent}
  .composer-main{padding:0 var(--space-2) 0 var(--space-3)}
  .composer-split .composer-split-toggle{border-inline-start:1px solid color-mix(in srgb,var(--on-accent) 24%,transparent);padding:0}
  .composer-stop{flex:none;color:var(--err);background:var(--err-soft);border:1px solid color-mix(in srgb,var(--err) 35%,transparent);border-radius:var(--radius-pill);padding:0 var(--space-3)}
  .composer-stop.icon-only{padding:0}
  .shared-composer button:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
  .composer-split button:focus-visible{outline-color:var(--on-accent)}
  .composer-send-menu{position:fixed;inset:auto;left:var(--panel-left,0);top:var(--panel-top,0);margin:0;width:min(100%,calc(var(--space-6) * 11));max-height:var(--panel-height,100%);overflow:auto;padding:var(--space-1);border:1px solid var(--line-strong);border-radius:var(--radius-lg);color:var(--text);background:var(--surface);box-shadow:var(--shadow-lg)}
  .composer-send-menu button{display:flex;gap:var(--space-3);align-items:center;width:100%;min-height:var(--touch);padding:var(--space-2);border:0;border-radius:var(--radius-sm);background:transparent;text-align:start;color:var(--text)}
  .composer-send-menu button:is(:hover,:focus-visible){background:var(--surface-2)}
  .sheet-title{display:none}
  .composer-send-menu button.current{background:var(--accent-soft)}
  .composer-send-menu :global(.mode-check){flex:none;margin-inline-start:auto;color:var(--accent)}
  .composer-send-menu kbd+:global(.mode-check){margin-inline-start:0}
  .composer-send-menu span{display:grid;gap:var(--space-1)}
  .composer-send-menu strong{font-size:var(--text-sm);font-weight:600}
  .composer-send-menu small,.composer-send-menu kbd{font-size:var(--text-xs);color:var(--muted)}
  .composer-send-menu kbd{margin-inline-start:auto}
  .composer-send-menu button:last-child{border-top:1px solid var(--line)}
  @media(max-width:760px){
    .composer-send-menu{inset:auto 0 max(0px,calc(100% - var(--viewport-top,0px) - var(--viewport-height,100dvh)));width:100%;max-width:100%;border-radius:var(--radius-lg) var(--radius-lg) 0 0;padding:var(--space-2) var(--space-2) max(var(--space-3),env(safe-area-inset-bottom))}
    .sheet-title{display:block;padding:var(--space-1) var(--space-2) var(--space-2);border-bottom:1px solid var(--line);color:var(--muted);font-size:var(--text-xs);font-weight:700}
    .composer-send-menu:popover-open::before{content:"";display:block;width:var(--space-6);height:var(--space-1);margin:0 auto var(--space-2);border-radius:var(--radius-pill);background:var(--line-strong)}
    .composer-send-menu::backdrop{background:var(--overlay-medium)}
  }
</style>
