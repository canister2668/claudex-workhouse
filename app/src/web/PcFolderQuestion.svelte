<script lang="ts">
  // Files that changed on both computers, or many deletions. Nothing is chosen in advance.
  import Button from "./ui/Button.svelte";
  import {folderAction,type PcFolderView} from "./run-on-pc";
  import {currentLocale,formatDateTime,formatFileSize,t} from "./i18n";
  type Props={api:(path:string,init?:RequestInit)=>Promise<any>;link:PcFolderView;onanswered?:()=>void|Promise<void>};
  let {api,link,onanswered}:Props=$props();
  type Side="server"|"device";
  let picked=$state<Record<string,Side>>({}),rest=$state<Side|null>(null),sending=$state<string|null>(null),failure=$state("");
  const problem=$derived(link.problem),files=$derived(problem?.conflicts??[]),hidden=$derived((problem?.conflictCount??0)-files.length);
  const ready=$derived(files.every(item=>picked[item.path])&&(!hidden||rest!==null));
  const version=(value:{size:number;mtimeMs:number}|null)=>value?`${formatDateTime(value.mtimeMs,currentLocale())} · ${formatFileSize(value.size,currentLocale())}`:$t("runOnPc.versionDeleted");
  const all=(side:Side)=>{picked=Object.fromEntries(files.map(item=>[item.path,side]));rest=side;};
  async function send(name:string,body:object){
    if(sending)return;sending=name;failure="";
    try{await folderAction(api,link.id,"resolve",body);await onanswered?.();}catch(error){failure=error instanceof Error?error.message:String(error);}finally{sending=null;}
  }
</script>

{#if problem?.code==="CONFLICT"}
  <div class="question">
    <p>{$t("runOnPc.conflictBody",{count:problem.conflictCount})}</p>
    <div class="question-all"><Button size="sm" onclick={()=>all("server")}>{$t("runOnPc.allServer")}</Button><Button size="sm" onclick={()=>all("device")}>{$t("runOnPc.allPc")}</Button></div>
    <ul>{#each files as item (item.path)}<li><strong>{item.path}</strong>
      <div role="radiogroup" aria-label={item.path}>{#each ["server","device"] as const as side}<button type="button" role="radio" aria-checked={picked[item.path]===side} onclick={()=>picked={...picked,[item.path]:side}}><b>{$t(side==="server"?"runOnPc.sideServer":"runOnPc.sidePc")}</b><small>{version(item[side])}</small></button>{/each}</div>
    </li>{/each}</ul>
    {#if hidden}<small>{$t("runOnPc.conflictMore",{count:hidden})}</small>{/if}
    <small>{$t("runOnPc.keptWeek")}</small>
    <Button variant="primary" disabled={!ready} loading={sending==="choose"} onclick={()=>send("choose",{choices:files.map(item=>({path:item.path,use:picked[item.path]})),rest})}>{$t("runOnPc.applyChoices")}</Button>
  </div>
{:else if problem?.code==="MANY_DELETED"&&problem.deleted}
  <div class="question">
    <p>{$t(problem.deleted.side==="server"?"runOnPc.deletedServer":"runOnPc.deletedPc",{count:problem.deleted.count})}</p>
    <small>{problem.files.slice(0,8).join(", ")}{problem.deleted.count>8?` ${$t("runOnPc.more",{count:problem.deleted.count-8})}`:""}</small>
    <div class="question-all"><Button disabled={Boolean(sending)} loading={sending==="restore"} onclick={()=>send("restore",{deleted:"restore"})}>{$t("runOnPc.deletedRestore")}</Button><Button variant="danger" disabled={Boolean(sending)} loading={sending==="apply"} onclick={()=>send("apply",{deleted:"apply"})}>{$t("runOnPc.deletedApply")}</Button></div>
  </div>
{/if}
{#if failure}<p class="failed" role="alert">{failure}</p>{/if}

<style>
  .question{display:grid;gap:var(--space-3);min-width:0}p{margin:0;font-size:var(--text-sm)}small{color:var(--muted);font-size:var(--text-xs);overflow-wrap:anywhere}.failed{color:var(--err)}
  .question-all{display:flex;flex-wrap:wrap;gap:var(--space-2)}.question :global(.ui-btn){min-height:36px}
  ul{display:grid;gap:var(--space-3);max-height:42dvh;margin:0;padding:0;overflow:auto;list-style:none}li{display:grid;gap:var(--space-1);min-width:0}li strong{font-size:var(--text-sm);font-weight:600;overflow-wrap:anywhere}
  [role=radiogroup]{display:grid;grid-template-columns:1fr 1fr;gap:var(--space-2)}[role=radio]{display:grid;gap:2px;min-width:0;min-height:44px;padding:var(--space-2);border:1px solid var(--line-strong);border-radius:var(--radius-sm);background:none;color:var(--text);text-align:left}[role=radio] b{font-size:var(--text-sm);font-weight:600}[role=radio][aria-checked=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
</style>
