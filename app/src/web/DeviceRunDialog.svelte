<script lang="ts">
  // Follows a session on its way to the PC or back. It asks when the way is blocked; nothing is decided here.
  import {ArrowRight,Check,CircleAlert,LoaderCircle,X} from "@lucide/svelte";
  import PcFolderProgress from "./PcFolderProgress.svelte";
  import PcFolderQuestion from "./PcFolderQuestion.svelte";
  import Button from "./ui/Button.svelte";
  import {answerRun,closeRun,followed,ownRun,runOnPc,waits,type DeviceRunView} from "./run-on-pc";
  import {t} from "./i18n";
  type Props={api:(path:string,init?:RequestInit)=>Promise<any>;hostName:(id:string)=>string;onopen:(run:DeviceRunView)=>void;onrestore:(run:DeviceRunView)=>void};
  let {api,hostName,onopen,onrestore}:Props=$props();
  const STEPS=["waking","connecting","checking","copying","starting"] as const;
  // Runs that had ended before this page asked for the first time are old news.
  let old=$state<Set<string>|null>(null);
  $effect(()=>{if(!old&&$runOnPc)old=new Set($runOnPc.runs.filter(run=>["done","stayed","cancelled"].includes(run.state)).map(run=>run.id));});
  let hidden=$state<Record<string,string>>({}),sending=$state<string|null>(null),failure=$state("");
  // A closed dialog returns when its run needs an answer or ends.
  const shown=$derived([...$runOnPc?.runs??[]].reverse().find(run=>ownRun($followed,run)&&(waits(run)||!old?.has(run.id))&&!["stayed","cancelled"].includes(run.state)&&$followed.closed[run.id]!==run.state)??null);
  const asks=(link:{problem:{code:string}|null}|undefined)=>link?.problem?.code==="CONFLICT"||link?.problem?.code==="MANY_DELETED";
  const taken=$derived(($runOnPc?.folders??[]).filter(item=>(shown?.links??[shown?.linkId]).includes(item.id))),question=$derived(shown?.state==="asking"?taken.find(asks):undefined);
  // Set aside by this run or by an earlier one, and not confirmed yet.
  const aside=$derived(taken.flatMap(item=>item.aside??[]));
  // Work that came back from the PC can meet a change on the server without any move.
  const returned=$derived(shown?undefined:$runOnPc?.folders.find(item=>item.onDevice&&asks(item)&&hidden[item.id]!==item.problem!.at));
  const target=$derived(shown?hostName(shown.to.hostId):""),source=$derived(shown?hostName(shown.from.hostId):"");
  const place=$derived({target,source,detail:shown?.detail??""});
  const at=$derived(shown?.step?STEPS.indexOf(shown.step):-1);
  const steps=$derived(STEPS.filter(step=>step!=="waking"||shown?.step==="waking"));
  const names=(files:string[])=>files.slice(0,8).join(", ")+(files.length>8?` ${$t("runOnPc.more",{count:files.length-8})}`:"");
  // A question stays until it is answered: the session waits for it.
  const closable=$derived(shown?.state!=="asking");
  const close=()=>{if(!closable)return;if(shown)closeRun(shown);failure="";};
  const later=()=>{if(returned)hidden={...hidden,[returned.id]:returned.problem!.at};};
  async function answer(choice:"stay"|"retry"|"cancel"){
    if(!shown||sending)return;const run=shown;sending=choice;failure="";
    try{
      const next=await answerRun(api,run.id,choice);
      if(choice==="cancel"&&run.prompt)onrestore(run);
      if(choice==="stay"&&next.state==="stayed")onopen(next);
    }catch(error){failure=error instanceof Error?error.message:String(error);}finally{sending=null;}
  }
</script>

<svelte:window onkeydown={(event)=>{if(event.key!=="Escape"||event.defaultPrevented)return;if(shown){event.preventDefault();close();}else if(returned){event.preventDefault();later();}}}/>

{#if shown}
<div class="modal-backdrop" role="presentation" onclick={(event)=>event.target===event.currentTarget&&close()}>
  <div class="modal device-run" role="dialog" aria-modal="true" aria-labelledby="device-run-title">
    <header>
      <span><h2 id="device-run-title">{$t(shown.state==="done"?"runOnPc.done":shown.state==="running"?"runOnPc.running":shown.state==="uncertain"?"runOnPc.uncertain":"runOnPc.asking",place)}</h2><small>{shown.title}</small></span>
      {#if closable}<button type="button" class="icon-button" aria-label={$t("a11y.closeDialog")} onclick={close}><X size={20}/></button>{/if}
    </header>
    <p class="device-run-way"><span>{source}</span><ArrowRight size={15}/><strong>{target}</strong></p>
    {#if taken.length}<small>{$t("runOnPc.previewTogether",{names:taken.map(item=>item.path||$t("runOnPc.wholeWorkspace")).join(", ")})}</small>{/if}
    {#if shown.state==="running"}
      <ol>{#each steps as step}{@const index=STEPS.indexOf(step)}<li class:now={index===at} class:past={index<at} aria-current={index===at?"step":undefined}>{#if index<at}<Check size={15}/>{:else if index===at}<LoaderCircle class="spin" size={15}/>{:else}<i></i>{/if}{$t(`runOnPc.step.${step}`,place)}</li>{/each}</ol>
      {#if shown.progress&&shown.step==="copying"}<PcFolderProgress value={shown.progress}/><small>{$t("runOnPc.resumes")}</small>{/if}
    {:else if shown.state!=="done"}
      <div class="device-run-reason" role="alert"><CircleAlert size={18}/><div>
        <p>{$t(`runOnPc.code.${shown.code??"FAILED"}`,place)}</p>
        {#if shown.files.length&&!question}<small>{names(shown.files)}</small>{/if}
        {#if shown.detail&&shown.code!=="WAKE_FAILED"}<small>{shown.detail}</small>{/if}
      </div></div>
      {#if question}<PcFolderQuestion {api} link={question} onanswered={()=>answer("retry")}/>{/if}
    {/if}
    {#if shown.state==="done"&&shown.copied}<p>{$t("runOnPc.copied",{count:shown.copied})}</p>{/if}
    {#if aside.length}<div class="device-run-note" role="status"><strong>{$t("runOnPc.aside",{count:aside.reduce((sum,item)=>sum+item.count,0)})}</strong>{#each aside as item (item.runId)}<small>{item.place}</small>{/each}</div>{/if}
    {#if shown.excluded.length}<div class="device-run-note"><strong>{$t("runOnPc.excluded",{count:shown.excluded.length})}</strong><small>{names(shown.excluded)}</small></div>{/if}
    {#if shown.truncated}<p class="device-run-note">{$t("runOnPc.truncated")}</p>{/if}
    {#if failure}<p class="device-run-failed" role="alert">{failure}</p>{/if}
    <footer>
      {#if shown.state==="done"}<Button variant="primary" onclick={()=>{const run=shown!;close();onopen(run);}}>{$t("runOnPc.open")}</Button>
      {:else if shown.state==="uncertain"}<Button variant="primary" loading={sending==="retry"} onclick={()=>answer("retry")}>{$t("runOnPc.lookAgain")}</Button>
      {:else if shown.state==="running"}<Button variant="ghost" disabled={shown.step==="starting"||Boolean(sending)} onclick={()=>answer("cancel")}>{$t("common.cancel")}</Button><Button onclick={close}>{$t("runOnPc.hide")}</Button>
      {:else}<Button variant="ghost" disabled={Boolean(sending)} onclick={()=>answer("cancel")}>{$t("common.cancel")}</Button><Button disabled={Boolean(sending)} loading={sending==="stay"} onclick={()=>answer("stay")}>{$t("runOnPc.stay",place)}</Button>{#if !question}<Button variant="primary" disabled={Boolean(sending)} loading={sending==="retry"} onclick={()=>answer("retry")}>{$t("runOnPc.retry")}</Button>{/if}{/if}
    </footer>
  </div>
</div>
{:else if returned}
<div class="modal-backdrop" role="presentation" onclick={(event)=>event.target===event.currentTarget&&later()}>
  <div class="modal device-run" role="dialog" aria-modal="true" aria-labelledby="folder-question-title">
    <header><span><h2 id="folder-question-title">{$t("runOnPc.returnAsks")}</h2><small>{returned.name}</small></span><button type="button" class="icon-button" aria-label={$t("a11y.closeDialog")} onclick={later}><X size={20}/></button></header>
    <PcFolderQuestion {api} link={returned}/>
  </div>
</div>
{/if}

<style>
  /* The column may not grow with the one-line request, or it pushes the buttons out of the window. */
  .device-run{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-3);width:min(460px,calc(100vw - 2rem));overflow-wrap:anywhere}.device-run header .icon-button,.device-run-way :global(svg),li :global(svg),li i,.device-run-reason>:global(svg){flex:none}.device-run header span{min-width:0}.device-run header small{display:block;overflow:hidden;color:var(--muted);text-overflow:ellipsis;white-space:nowrap}
  .device-run-way{display:flex;align-items:center;gap:var(--space-2);margin:0;color:var(--muted);font-size:var(--text-sm)}.device-run-way strong{color:var(--text);font-weight:600}
  ol{display:grid;gap:var(--space-2);margin:0;padding:0;list-style:none}li{display:flex;align-items:center;gap:var(--space-2);color:var(--muted);font-size:var(--text-sm)}li.now{color:var(--text);font-weight:600}li.past{color:var(--ok)}li i{width:15px;height:15px;border:1px solid var(--line-strong);border-radius:50%}
  .device-run-reason{display:flex;gap:var(--space-2);color:var(--warn)}.device-run-reason>div{display:grid;gap:var(--space-1);min-width:0}.device-run-reason p{margin:0;color:var(--text);font-size:var(--text-sm)}
  small{color:var(--muted);font-size:var(--text-xs);overflow-wrap:anywhere}.device-run-note{display:grid;gap:var(--space-1);margin:0;font-size:var(--text-sm)}.device-run-note strong{font-weight:600}.device-run-failed{margin:0;color:var(--err);font-size:var(--text-sm)}
  .device-run>p{margin:0;font-size:var(--text-sm)}footer{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:var(--space-2)}footer :global(.ui-btn){max-width:100%;min-height:40px;padding-block:var(--space-1);white-space:normal}
</style>
