<script lang="ts" generics="T extends string">
  import { Check, ChevronDown } from "@lucide/svelte";
  import { tick } from "svelte";
  import { dismissOnOutside } from "./outside-dismiss";

  type Option = {id:T; label:string; count:number};
  let {label,value,options,provider=false,onselect}:{
    label:string; value:T; options:Option[]; provider?:boolean; onselect:(value:T)=>void;
  }=$props();
  let open=$state(false);
  let trigger:HTMLButtonElement;
  let list=$state<HTMLDivElement>();
  const id=$props.id();
  const selected=$derived(options.find(option=>option.id===value));
  async function expand(){
    open=true;
    await tick();
    list?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
  }
  function close(focus=false){
    open=false;
    if(focus)trigger?.focus();
  }
  function keydown(event:KeyboardEvent){
    if(event.key==="Escape"){
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if(!list)return;
    const buttons=Array.from(list.querySelectorAll<HTMLButtonElement>('[role="option"]'));
    const index=buttons.indexOf(document.activeElement as HTMLButtonElement);
    const positions:Record<string,number>={
      ArrowDown:(index+1)%buttons.length, ArrowUp:(index+buttons.length-1)%buttons.length,
      Home:0, End:buttons.length-1
    };
    if(Object.hasOwn(positions,event.key)){
      event.preventDefault();
      buttons[positions[event.key]!]?.focus();
    }
  }
</script>

<div class="filter-wrap" onfocusout={(event)=>{if(!event.currentTarget.contains(event.relatedTarget as Node))close();}}>
  <button bind:this={trigger} type="button" class="filter-pill" class:filtered={value!=="all"} aria-label={value==="all"?label:label+" · "+selected?.label} aria-haspopup="listbox" aria-controls={open?id:undefined} aria-expanded={open}
    onclick={()=>open?close():expand()} onkeydown={(event)=>{if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();void expand();}}}>
    {#if provider&&value!=="all"}<i class="dot" style:background={'var(--provider-'+value+')'}></i>{/if}
    <span>{value==="all"?label:selected?.label}</span><ChevronDown size={13}/>
  </button>
  {#if open}
    <div bind:this={list} {id} role="listbox" class="filter-options" class:right={!provider} aria-label={label} tabindex="-1" onkeydown={keydown}
      use:dismissOnOutside={{onDismiss:()=>close(),triggerSelector:'[aria-controls="'+id+'"]'}}>
      {#each options as option (option.id)}
        <button type="button" role="option" aria-selected={option.id===value} tabindex="-1" onclick={()=>{onselect(option.id);close(true);}}>
          {#if provider}<i class="dot" class:neutral={option.id==="all"} style:background={option.id==="all"?undefined:'var(--provider-'+option.id+')'}></i>{/if}
          <span>{option.label}</span><small>{option.count}</small>{#if option.id===value}<Check size={13}/>{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .filter-wrap{position:relative;min-width:0}
  .filter-pill,.filter-options button{display:flex;align-items:center;gap:var(--space-2);min-height:var(--space-6);font-family:inherit;font-size:var(--text-xs);font-weight:600;color:var(--text)}
  .filter-pill{width:100%;padding:0 var(--space-3);border:1px solid var(--line);border-radius:var(--radius-pill);background:var(--surface-2)}
  .filter-pill span,.filter-options span{flex:1;min-width:0;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .filter-pill:hover,.filter-options button:hover{background:var(--surface-3)}
  .filter-pill[aria-expanded="true"]{border-color:var(--accent);background:var(--surface-3)}
  .filter-pill.filtered,.filter-options [aria-selected="true"]{background:var(--accent-soft);color:var(--accent-strong)}
  .filter-pill.filtered{border-color:var(--accent)}
  .filter-options{position:absolute;left:0;top:calc(100% + var(--space-1));z-index:2;min-width:100%;width:calc(var(--space-6) * 6 + var(--space-1));max-height:calc(var(--viewport-height) / 2);overflow:auto;padding:var(--space-1);border:1px solid var(--line-strong);border-radius:var(--radius-md);background:var(--surface);box-shadow:var(--shadow-lg)}
  .filter-options.right{left:auto;right:0}
  .filter-options button{width:100%;padding:0 var(--space-2);border:0;border-radius:var(--radius-sm);background:transparent}
  .filter-options button:first-child{margin-bottom:var(--space-2)}
  .filter-options button:first-child::after{content:"";position:absolute;left:var(--space-2);right:var(--space-2);top:calc(var(--space-6) + var(--space-2));border-bottom:1px solid var(--line)}
  .filter-options small{color:var(--muted);font-size:var(--text-xs);font-weight:400}
  .dot{flex:none;width:var(--space-2);height:var(--space-2);border-radius:var(--radius-pill)}
  .neutral{border:1px solid var(--accent-strong)}
  button:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
</style>
