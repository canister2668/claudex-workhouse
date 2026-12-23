<script lang="ts">
  // What a cleanup of the work and release folders would free, per workspace.
  // Opening a workspace only reads; the switch below decides about removal.
  import { onMount } from "svelte";
  import { FolderClock, RefreshCw } from "@lucide/svelte";
  import { formatFileSize, locale, t, type TranslationKey } from "./i18n";
  import { uuid } from "./uuid";

  export let api:(path:string,init?:RequestInit)=>Promise<any>;
  type Item={kind:"work"|"release";name:string;taskTitle:string|null;action:"clean"|"keep";reason:string|null;sizeBytes:number;removed:boolean};
  type Existing={basis:"git"|"names";files:number;sizeBytes:number;partial:boolean;groups:Array<{path:string;files:number;sizeBytes:number}>};
  type Report={workspaceId:string;state:"ready"|"offline"|"unsupported"|"failed";reclaimableBytes:number;reclaimableCount:number;items?:Item[];existing:Existing|null};
  let workspaces:Array<{id:string;displayName:string}>=[],reports:Record<string,Report>={},details:Record<string,Report>={},busy=new Set<string>(),autoClean=false,loading=false,saving=false,error="";
  const message=(value:unknown)=>value instanceof Error?value.message:String(value);
  const REASONS:Record<string,TranslationKey>={
    "unknown-source":"leftovers.reason.unknownSource","kept-version":"leftovers.reason.keptVersion","session-active":"leftovers.reason.active","message-queued":"leftovers.reason.active","reservation-pending":"leftovers.reason.active",open:"leftovers.reason.active",
    "not-expired":"leftovers.reason.recent","protected-period":"leftovers.reason.recent","recently-changed":"leftovers.reason.recent",symlink:"leftovers.reason.link","mounted-inside":"leftovers.reason.link","outside-storage":"leftovers.reason.link"
  };
  const reasonLabel=(reason:string|null)=>$t(REASONS[reason??""]??"leftovers.reason.unverified");
  $: total=Object.values(reports).reduce((sum,item)=>sum+item.reclaimableBytes,0);
  const size=(value:number)=>formatFileSize(value,$locale);

  async function load(){
    loading=true;error="";
    try{
      const[catalog,state]=await Promise.all([api("/api/workspaces"),api("/api/work-leftovers")]);
      workspaces=catalog.workspaces??[];autoClean=state.autoClean===true;
      reports=Object.fromEntries((state.workspaces??[]).map((item:Report)=>[item.workspaceId,item]));
    }catch(cause){error=message(cause);}finally{loading=false;}
  }
  async function open(id:string){
    if(busy.has(id))return;
    busy=new Set(busy).add(id);error="";
    try{const{report}=await api(`/api/workspaces/${encodeURIComponent(id)}/leftovers`);details={...details,[id]:report};reports={...reports,[id]:report};}
    catch(cause){error=message(cause);}
    finally{busy=new Set([...busy].filter(item=>item!==id));}
  }
  async function toggle(event:Event){
    const input=event.currentTarget as HTMLInputElement,next=input.checked;
    if(next&&!confirm($t("leftovers.autoConfirm"))){input.checked=false;return;}
    saving=true;error="";
    try{autoClean=(await api("/api/work-leftovers/settings",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({autoClean:next})})).autoClean===true;}
    catch(cause){error=message(cause);}
    finally{saving=false;input.checked=autoClean;}
  }
  const stateLabel=(report:Report|undefined)=>!report?$t("leftovers.notChecked"):report.state==="offline"?$t("leftovers.offline"):report.state==="unsupported"?$t("leftovers.unsupported"):report.state==="failed"?$t("leftovers.failed"):$t("leftovers.reclaimable",{size:size(report.reclaimableBytes)});
  onMount(()=>void load());
</script>

<section class="leftovers" aria-labelledby="leftovers-title">
  <header><span><h3 id="leftovers-title">{$t("leftovers.title")}</h3><small>{$t("leftovers.body")}</small></span><button type="button" disabled={loading} onclick={load}><RefreshCw size={15} class={loading?"spin":""}/>{$t("common.refresh")}</button></header>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <p class="total"><FolderClock size={18}/><span><strong>{$t("leftovers.reclaimable",{size:size(total)})}</strong><small>{$t(autoClean?"leftovers.autoOn":"leftovers.autoOff")}</small></span></p>
  <label class="auto"><input type="checkbox" checked={autoClean} disabled={saving||loading} onchange={toggle}/><span><strong>{$t("leftovers.auto")}</strong><small>{$t("leftovers.autoBody")}</small></span></label>
  <div class="list">
    {#each workspaces as workspace (workspace.id)}
      {@const detail=details[workspace.id]}
      <details ontoggle={(event)=>{if((event.currentTarget as HTMLDetailsElement).open&&!details[workspace.id])void open(workspace.id);}}>
        <summary><strong>{workspace.displayName}</strong><small>{stateLabel(reports[workspace.id])}</small></summary>
        {#if busy.has(workspace.id)}<p class="note" role="status">{$t("leftovers.checking")}</p>
        {:else if detail?.state==="ready"}
          {@const planned=(detail.items??[]).filter(item=>item.action==="clean"&&!item.removed)}
          {@const kept=(detail.items??[]).filter(item=>item.action==="keep")}
          <h4>{$t("leftovers.planned",{count:planned.length})}</h4>
          {#each planned as item (item.name)}<p class="row"><span><code title={item.name}>{item.name}</code>{#if item.taskTitle}<small>{item.taskTitle}</small>{/if}</span><em>{size(item.sizeBytes)}</em></p>{:else}<p class="note">{$t("leftovers.plannedNone")}</p>{/each}
          {#if kept.length}<details class="sub"><summary>{$t("leftovers.kept",{count:kept.length})}</summary>{#each kept as item (item.name)}<p class="row"><span><code title={item.name}>{item.name}</code></span><em>{reasonLabel(item.reason)}</em></p>{/each}</details>{/if}
          {#if detail.existing}
            <details class="sub"><summary>{$t(detail.existing.partial?"leftovers.existingPartial":"leftovers.existing",{count:detail.existing.files,size:size(detail.existing.sizeBytes)})}</summary>
              <p class="note">{$t(detail.existing.basis==="git"?"leftovers.existingGit":"leftovers.existingNames")}</p>
              {#each detail.existing.groups as group (group.path)}<p class="row"><span><code title={group.path}>{group.path}</code><small>{$t("leftovers.files",{count:group.files})}</small></span><em>{size(group.sizeBytes)}</em></p>{/each}
            </details>
          {/if}
        {:else if detail}<p class="note">{stateLabel(detail)}</p>{/if}
      </details>
    {:else}{#if !loading}<p class="note">{$t("home.noWorkspaces")}</p>{/if}{/each}
  </div>
</section>

<style>
  .leftovers{display:grid;align-content:start;gap:var(--space-3);min-width:0;padding-bottom:var(--space-4)}
  header{display:flex;align-items:flex-end;justify-content:space-between;gap:var(--space-3)}
  h3,h4,p{margin:0}
  h4{padding-top:var(--space-1);font-size:var(--text-sm);font-weight:600}
  strong{font-size:var(--text-sm);font-weight:600}
  small{color:var(--muted);font-size:var(--text-xs)}
  header button{display:inline-flex;flex:none;align-items:center;gap:var(--space-1);min-height:36px}
  header span,.total span,.auto span,.row span{display:grid;gap:var(--space-1);min-width:0}
  .total,.auto{display:flex;align-items:flex-start;gap:var(--space-2);padding:var(--space-3);border-radius:var(--radius-md);background:var(--surface-2)}
  .total :global(svg){flex:none;color:var(--muted)}
  .auto{cursor:pointer}
  .auto input{flex:none;width:18px;height:18px;margin:0;accent-color:var(--accent)}
  .list{border-top:1px solid var(--line)}
  .list>details{padding:0 var(--space-1);border-bottom:1px solid var(--line)}
  .list>details[open]{padding-bottom:var(--space-3)}
  summary{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);min-height:44px;cursor:pointer;list-style:none}
  summary::-webkit-details-marker{display:none}
  summary:focus-visible{outline:2px solid var(--accent)}
  summary strong{overflow:hidden;font-weight:600;text-overflow:ellipsis;white-space:nowrap}
  summary small{flex:none}
  .sub>summary{justify-content:flex-start;min-height:36px;color:var(--muted);font-size:var(--text-sm)}
  .sub>summary::before{content:"›";transition:transform .15s}
  .sub[open]>summary::before{transform:rotate(90deg)}
  .row{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);padding:var(--space-1) 0}
  .row code{overflow:hidden;font-size:var(--text-xs);text-overflow:ellipsis;white-space:nowrap}
  .row em{flex:none;max-width:50%;color:var(--muted);font-size:var(--text-xs);font-style:normal;text-align:right}
  .note{padding:var(--space-1) 0;color:var(--muted);font-size:var(--text-xs)}
  .error{color:var(--err)}
</style>
