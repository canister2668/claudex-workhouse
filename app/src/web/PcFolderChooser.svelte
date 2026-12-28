<script lang="ts">
  // Which folder goes to the PC: the whole workspace or one folder in it. Counts it before anything is copied.
  import {ChevronUp,Folder,FolderOpen,FolderPlus} from "@lucide/svelte";
  import Button from "./ui/Button.svelte";
  import {untrack} from "svelte";
  import {previewFolder,suggestFolder,type FolderPreview,type FolderSuggestion} from "./run-on-pc";
  import {currentLocale,formatFileSize,formatNumber,t} from "./i18n";
  type Props={api:(path:string,init?:RequestInit)=>Promise<any>;workspaceId:string;folder?:string;/** False until the folder is clear or the owner has chosen one. */ready?:boolean;/** The owner chose it, not the server. */picked?:boolean;/** The project whose newest version is fetched into a new folder, instead of `folder`. */fresh?:string|null;canFresh?:boolean;/** Work for the server stays there without a question. */always?:boolean;/** Such work was found. */stays?:boolean;/** The start waits for this answer and goes on with it. */onanswer?:()=>void;/** Already settled for this session. */fixed?:boolean;prompt?:string;task?:{provider:string;taskId:string}|null;count?:boolean;disabled?:boolean;onchange?:(folder:string)=>void};
  let {api,workspaceId,folder=$bindable(""),ready=$bindable(false),picked=$bindable(false),fresh=$bindable(null),canFresh=false,always=false,stays=$bindable(false),onanswer,fixed=false,prompt="",task=null,count=true,disabled=false,onchange}:Props=$props();
  type Entry={id:string;name:string;type:string;relativePath:string};
  let open=$state(false),entries=$state<Entry[]>([]),trail=$state<Array<{id?:string;path:string}>>([{path:""}]),preview=$state<FolderPreview|null>(null),counting=$state(false),failure=$state("");
  // What the owner picked stays, whatever is written afterwards.
  let looking=$state(false),suggestion=$state<FolderSuggestion|null>(null),seen="";
  $effect(()=>{if(seen===workspaceId)return;seen=workspaceId;picked=false;fresh=null;suggestion=null;ready=fixed;if(!fixed)folder="";open=false;trail=[{path:""}];});
  $effect(()=>{
    const id=workspaceId,text=prompt,from=task;if(fixed||picked)return;
    // Nothing written yet: there is nothing to look for.
    if(!from&&!text.trim()){suggestion=null;looking=false;ready=false;folder="";return;}
    // A start in between would go to the folder of the text before.
    let current=true;looking=true;ready=false;
    const timer=setTimeout(()=>suggestFolder(api,id,text,from).then(value=>{if(!current||picked)return;suggestion={folder:value?.folder??null,candidates:value?.candidates??[],server:value?.server,fresh:value?.fresh};folder=suggestion.folder??"";ready=suggestion.folder!==null;},()=>{if(current&&!picked){suggestion={folder:null,candidates:[]};ready=false;}}).finally(()=>{if(current)looking=false;}),untrack(()=>suggestion)?600:0);
    return()=>{current=false;clearTimeout(timer);};
  });
  function pick(value:string){fresh=null;picked=true;ready=true;looking=false;folder=value;onchange?.(value);}
  function begin(){pick("");fresh=suggestion?.fresh?.project??null;open=false;onanswer?.();}
  const answer=(value:string)=>{pick(value);onanswer?.();};
  $effect(()=>{stays=always&&!picked&&!fixed&&Boolean(suggestion?.server);});
  const settled=$derived(fixed||picked||typeof suggestion?.folder==="string"),reason=$derived(picked||fixed?null:suggestion?.candidates.find(item=>item.folder===folder)?.reason??null);
  // The start waits for this question, which can lie below the edge of the window.
  let box=$state<HTMLElement|null>(null);const asking=$derived(Boolean(onanswer)&&!settled&&suggestion!==null);
  $effect(()=>{if(asking&&box)requestAnimationFrame(()=>box?.scrollIntoView({block:"center"}));});
  $effect(()=>{
    const id=workspaceId,path=folder;void suggestion;preview=null;failure="";if(!settled||fresh||!count&&!open)return;
    counting=true;let current=true;
    const timer=setTimeout(()=>previewFolder(api,id,path,untrack(()=>prompt)).then(value=>{if(current)preview=value;},error=>{if(current)failure=error instanceof Error?error.message:String(error);}).finally(()=>{if(current)counting=false;}),350);
    return()=>{current=false;clearTimeout(timer);};
  });
  async function browse(next:Array<{id?:string;path:string}>,choose=true){
    const at=next.at(-1)!;
    try{const data=await api(`/api/workspaces/${encodeURIComponent(workspaceId)}/files${at.id?`?entryId=${encodeURIComponent(at.id)}`:""}`);trail=next;entries=((data?.entries??[]) as Entry[]).filter(item=>item.type==="directory"&&!item.name.startsWith(".")&&item.name!=="node_modules").sort((a,b)=>a.name.localeCompare(b.name));if(choose)pick(at.path);}
    catch(error){failure=error instanceof Error?error.message:String(error);}
  }
  // Looking around chooses nothing; closing the list takes the folder that is shown.
  const toggle=()=>{open=!open;if(open)void browse([{path:""}],false);else if(!settled)pick("");};
  const size=(bytes:number)=>formatFileSize(bytes,currentLocale()),number=(value:number)=>formatNumber(value,currentLocale());
  const names=(list:{count:number;names:string[]})=>list.names.slice(0,5).join(", ")+(list.count>5?` ${$t("runOnPc.more",{count:list.count-5})}`:"");
</script>

<div class="pc-folder" bind:this={box}>
  <div class="pc-folder-now"><FolderOpen size={16}/><span><small>{$t("runOnPc.folder")}</small><strong>{fresh?suggestion?.fresh?.label||$t("runOnPc.fresh"):settled||open?folder||$t("runOnPc.wholeWorkspace"):$t(stays?"runOnPc.folderStays":looking&&!suggestion?"runOnPc.folderLooking":!task&&!prompt.trim()?"runOnPc.folderLater":"runOnPc.folderNone")}</strong>{#if settled&&reason}<small>{$t(`runOnPc.because.${reason}`)}</small>{/if}</span><Button size="sm" {disabled} aria-expanded={open} onclick={toggle}>{$t(open?"runOnPc.folderDone":"runOnPc.folderChange")}</Button></div>
  {#if !settled&&suggestion&&!open}
    <small role="status">{$t(stays?"runOnPc.staysHint":suggestion.server?"runOnPc.folderServer":"runOnPc.folderAsk")}{#if onanswer}{" "}{$t("runOnPc.folderAskStarts")}{/if}</small>
    <div class="pc-folder-list" role="group" aria-label={$t("runOnPc.folderAsk")}>
      {#if canFresh&&suggestion.fresh}<button type="button" {disabled} onclick={begin}><FolderPlus size={16}/><span>{suggestion.fresh.label||$t("runOnPc.fresh")}</span></button>{/if}
      {#each suggestion.candidates.filter(item=>item.folder) as item (item.folder)}<button type="button" {disabled} onclick={()=>answer(item.folder)}><Folder size={16}/><span>{item.folder}</span><small>{$t(`runOnPc.because.${item.reason}`)}</small></button>{/each}
      <button type="button" {disabled} onclick={()=>answer("")}><FolderOpen size={16}/><span>{$t("runOnPc.wholeWorkspace")}</span></button>
    </div>
  {/if}
  {#if open}
    <div class="pc-folder-list" role="group" aria-label={$t("runOnPc.folder")}>
      {#if trail.length>1}<button type="button" {disabled} onclick={()=>browse(trail.slice(0,-1))}><ChevronUp size={16}/>{$t("runOnPc.folderUp")}</button>{/if}
      {#each entries as entry (entry.id)}<button type="button" {disabled} onclick={()=>browse([...trail,{id:entry.id,path:entry.relativePath}])}><Folder size={16}/><span>{entry.name}</span></button>{:else}<small>{$t("runOnPc.folderEmpty")}</small>{/each}
    </div>
  {/if}
  {#if failure}<small class="failed" role="alert">{failure}</small>
  {:else if preview}
    <small role="status">{$t("runOnPc.previewSize",{files:number(preview.files),size:size(preview.bytes)})}{preview.lastSyncedAt?` ${$t("runOnPc.previewChanged")}`:""}</small>
    {#if preview.together&&(preview.together.length>1||preview.together[0]!==folder)}<small>{$t("runOnPc.previewTogether",{names:preview.together.join(", ")})}</small>{/if}
    {#if preview.reads?.length}<small>{$t("runOnPc.previewReads",{names:preview.reads.join(", ")})}</small>{/if}
    {#if preview.held?.files}<small>{$t("runOnPc.previewHeld",{count:number(preview.held.files),size:size(preview.held.bytes)})}</small>{/if}
    {#if preview.secrets.count}<small>{$t("runOnPc.previewSecrets",{names:names(preview.secrets)})}</small>{/if}
    {#if preview.service.count}<small>{$t("runOnPc.previewService",{names:names(preview.service)})}</small>{/if}
    {#if preview.unread?.count}<small class="failed">{$t("runOnPc.unreadServer",{names:names(preview.unread)})}</small>{/if}
    {#if preview.readBy?.count}<small>{$t("runOnPc.previewReadBy",{names:names(preview.readBy)})}</small>{/if}
  {:else if counting}<small role="status">{$t("runOnPc.counting")}</small>{/if}
</div>

<style>
  .pc-folder{display:grid;gap:var(--space-2);min-width:0}.pc-folder-now{display:flex;align-items:center;gap:var(--space-2);min-height:40px;color:var(--muted)}.pc-folder-now>span{display:grid;flex:1;min-width:0}.pc-folder-now strong{overflow:hidden;color:var(--text);font-size:var(--text-sm);font-weight:600;text-overflow:ellipsis;white-space:nowrap}
  .pc-folder-now :global(.ui-btn){flex:none;min-height:36px}
  .pc-folder-list{display:grid;max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:var(--radius-sm)}.pc-folder-list button{display:flex;align-items:center;gap:var(--space-2);min-height:40px;padding:0 var(--space-3);border:0;border-bottom:1px solid var(--line);background:none;color:var(--text);font-size:var(--text-sm);text-align:left}.pc-folder-list button:last-child{border-bottom:0}.pc-folder-list button:hover{background:var(--surface-2)}.pc-folder-list span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pc-folder-list>small{padding:var(--space-3)}.pc-folder-list button small{flex:none;margin-left:auto}
  small{color:var(--muted);font-size:var(--text-xs);overflow-wrap:anywhere}.failed{color:var(--err)}
</style>
