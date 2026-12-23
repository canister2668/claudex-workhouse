<script lang="ts">
  // One row of workspace chips. What does not fit moves behind a "+N" button
  // that stays at the right edge. Every chip stays in the DOM so its width can
  // be measured; the ones out of the row are invisible and cannot be focused.
  import { ChevronDown, Pin } from "@lucide/svelte";
  import { tick } from "svelte";
  import { t } from "./i18n";
  import { dismissOnOutside } from "./outside-dismiss";
  import { ALL_WORKSPACES, fitChips, type WorkspaceChip } from "./panel-groups";
  import { badgeLabelKey } from "./ui/status-badge";

  let {chips,value,onselect,onpin}:{
    chips:WorkspaceChip[]; value:string; onselect:(id:string)=>void; onpin:(id:string)=>void;
  }=$props();
  let row:HTMLDivElement;
  let lead:HTMLButtonElement;
  let more:HTMLButtonElement;
  let menu=$state<HTMLDivElement>();
  let open=$state(false);
  let visible=$state.raw<Set<string>|null>(null);
  const id=$props.id();
  const hidden=$derived(visible?chips.filter(chip=>!visible!.has(chip.id)):[]);
  const hiddenNew=$derived(hidden.some(chip=>chip.unread>0));
  const moreLabel=$derived($t(hiddenNew?"panel.hiddenWorkspacesNew":"panel.hiddenWorkspaces",{count:hidden.length}));

  function measure(){
    const nodes=Array.from(row.querySelectorAll<HTMLElement>("[data-chip]"));
    const style=getComputedStyle(row),width=(node:HTMLElement)=>node.getBoundingClientRect().width;
    const fit=fitChips(nodes.map(width),nodes.findIndex(node=>node.dataset.chip===value),{
      available:width(row)-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),
      lead:width(lead),more:width(more),gap:parseFloat(style.columnGap)||0
    });
    const next=new Set(nodes.filter((_,index)=>fit.has(index)).map(node=>node.dataset.chip!));
    if(visible&&next.size===visible.size&&[...next].every(chip=>visible!.has(chip)))return;
    visible=next;
  }
  // New counts, names, order or selection; the observer covers the panel width and late fonts.
  $effect(()=>{
    void chips;void value;
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(row);
    for(const node of row.querySelectorAll("[data-chip]"))observer.observe(node);
    return()=>observer.disconnect();
  });
  $effect(()=>{if(open&&!hidden.length)open=false;});

  async function expand(){
    open=true;
    await tick();
    menu?.querySelector<HTMLButtonElement>("button")?.focus();
  }
  function close(focus=false){
    open=false;
    if(focus)more.focus();
  }
  async function choose(chip:string){
    open=false;
    onselect(chip);
    await tick();
    row.querySelector<HTMLButtonElement>('.workspace-chip-main[aria-pressed="true"]')?.focus();
  }
  function step(event:KeyboardEvent,buttons:HTMLButtonElement[],back:string,forward:string){
    const index=buttons.indexOf(document.activeElement as HTMLButtonElement),last=buttons.length-1;
    if(index<0)return;
    const next=event.key===forward?(index===last?0:index+1):event.key===back?(index===0?last:index-1):event.key==="Home"?0:event.key==="End"?last:-1;
    if(next<0)return;
    event.preventDefault();
    buttons[next]?.focus();
  }
  function rowKeys(event:KeyboardEvent){
    if(menu?.contains(event.target as Node))return;
    if(event.target===more&&(event.key==="ArrowDown"||event.key==="ArrowUp")){event.preventDefault();void expand();return;}
    step(event,Array.from(row.querySelectorAll<HTMLButtonElement>(":is(button.workspace-chip,.workspace-chip:not(.overflowed) button,.workspace-more:not(.overflowed))")),"ArrowLeft","ArrowRight");
  }
  function menuKeys(event:KeyboardEvent){
    if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close(true);return;}
    if(menu)step(event,Array.from(menu.querySelectorAll("button")),"ArrowUp","ArrowDown");
  }
</script>

{#snippet running()}<i class="workspace-chip-run" role="img" aria-label={$t(badgeLabelKey("running"))}></i>{/snippet}
{#snippet unread(count:number)}<b class="panel-group-unread" aria-label={`${$t("panel.unread")} ${count}`}>{count}</b>{/snippet}

<div bind:this={row} class="workspace-chips" role="toolbar" tabindex="-1" aria-label={$t("panel.workspaces")} onkeydown={rowKeys}>
  <button bind:this={lead} type="button" class="workspace-chip" class:active={value===ALL_WORKSPACES} aria-pressed={value===ALL_WORKSPACES} onclick={()=>onselect(ALL_WORKSPACES)}>{$t("panel.allWorkspaces")}</button>
  {#each chips as chip (chip.id)}
    {@const active=value===chip.id}
    {@const pinLabel=$t(chip.pinned?"panel.unpinWorkspace":"panel.pinWorkspace")}
    <span class="workspace-chip" class:active class:overflowed={visible!==null&&!visible.has(chip.id)} data-chip={chip.id}>
      <button type="button" class="workspace-chip-main" aria-pressed={active} title={chip.project} onclick={()=>onselect(chip.id)}>
        {#if chip.running}{@render running()}{/if}
        {#if chip.pinned&&!active}<Pin size={11}/>{/if}
        <span class="workspace-chip-name">{chip.project}</span>
        {#if chip.unread}{@render unread(chip.unread)}{/if}
      </button>
      {#if active}<button type="button" class="workspace-chip-pin" aria-pressed={chip.pinned} aria-label={pinLabel} title={pinLabel} onclick={()=>onpin(chip.id)}><Pin size={12} fill={chip.pinned?"currentColor":"none"}/></button>{/if}
    </span>
  {/each}
  <!-- The count keeps the width of the largest number it can show, so it never changes what fits. -->
  <button bind:this={more} type="button" class="workspace-more" class:overflowed={!hidden.length} class:fresh={hiddenNew} aria-label={moreLabel} title={moreLabel} aria-haspopup="menu" aria-expanded={open} aria-controls={open?id:undefined} data-popup-trigger={id} onclick={()=>open?close():expand()}>
    <span style:min-width={`calc(${String(chips.length).length}ch + .7em)`}>+{hidden.length}</span><ChevronDown size={14}/>
  </button>
  {#if open&&hidden.length}
    <div bind:this={menu} {id} class="workspace-more-menu" role="menu" tabindex="-1" aria-label={moreLabel} onkeydown={menuKeys}
      onfocusout={(event)=>{const to=event.relatedTarget as Node|null;if(to&&to!==more&&!menu?.contains(to))close();}}
      use:dismissOnOutside={{onDismiss:()=>close(),triggerSelector:`[data-popup-trigger="${id}"]`}}>
      {#each hidden as chip (chip.id)}
        <button type="button" role="menuitem" tabindex="-1" title={chip.project} onclick={()=>void choose(chip.id)}>
          <span class="workspace-more-state">{#if chip.running}{@render running()}{/if}</span>
          <span class="workspace-more-name">{chip.project}</span>
          {#if chip.pinned}<Pin size={12}/>{/if}
          {#if chip.unread}{@render unread(chip.unread)}{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>
