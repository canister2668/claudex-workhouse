<script lang="ts">
  // Which folder goes to the PC: the whole workspace or one folder in it. Counts it before anything is copied.
  import {ChevronUp,Folder,FolderOpen} from "@lucide/svelte";
  import Button from "./ui/Button.svelte";
  import {previewFolder,runOnPc,type FolderPreview} from "./run-on-pc";
  import {currentLocale,formatFileSize,formatNumber,t} from "./i18n";
  type Props={api:(path:string,init?:RequestInit)=>Promise<any>;workspaceId:string;folder?:string;count?:boolean;disabled?:boolean;onchange?:(folder:string)=>void};
  let {api,workspaceId,folder=$bindable(""),count=true,disabled=false,onchange}:Props=$props();
  type Entry={id:string;name:string;type:string;relativePath:string};
  let open=$state(false),entries=$state<Entry[]>([]),trail=$state<Array<{id?:string;path:string}>>([{path:""}]),preview=$state<FolderPreview|null>(null),counting=$state(false),failure=$state("");
  // The folder used last time is the likely one.
  let seen="";
  $effect(()=>{
    if(!$runOnPc||seen===workspaceId)return;const first=seen==="";seen=workspaceId;
    if(!first||!folder)folder=[...$runOnPc.folders].filter(item=>item.serverWorkspaceId===workspaceId&&item.lastSyncedAt).sort((a,b)=>b.lastSyncedAt!.localeCompare(a.lastSyncedAt!))[0]?.path??"";
    open=false;trail=[{path:""}];
  });
  $effect(()=>{
    const id=workspaceId,path=folder;preview=null;failure="";if(!count&&!open)return;
    counting=true;let current=true;
    const timer=setTimeout(()=>previewFolder(api,id,path).then(value=>{if(current)preview=value;},error=>{if(current)failure=error instanceof Error?error.message:String(error);}).finally(()=>{if(current)counting=false;}),350);
    return()=>{current=false;clearTimeout(timer);};
  });
  async function browse(next:Array<{id?:string;path:string}>){
    const at=next.at(-1)!;
    try{const data=await api(`/api/workspaces/${encodeURIComponent(workspaceId)}/files${at.id?`?entryId=${encodeURIComponent(at.id)}`:""}`);trail=next;entries=((data?.entries??[]) as Entry[]).filter(item=>item.type==="directory"&&!item.name.startsWith(".")&&item.name!=="node_modules").sort((a,b)=>a.name.localeCompare(b.name));if(folder!==at.path){folder=at.path;onchange?.(at.path);}}
    catch(error){failure=error instanceof Error?error.message:String(error);}
  }
  const toggle=()=>{open=!open;if(open)void browse([{path:""}]);};
  const size=(bytes:number)=>formatFileSize(bytes,currentLocale()),number=(value:number)=>formatNumber(value,currentLocale());
  const names=(list:{count:number;names:string[]})=>list.names.slice(0,5).join(", ")+(list.count>5?` ${$t("runOnPc.more",{count:list.count-5})}`:"");
</script>

<div class="pc-folder">
  <div class="pc-folder-now"><FolderOpen size={16}/><span><small>{$t("runOnPc.folder")}</small><strong>{folder||$t("runOnPc.wholeWorkspace")}</strong></span><Button size="sm" {disabled} aria-expanded={open} onclick={toggle}>{$t(open?"runOnPc.folderDone":"runOnPc.folderChange")}</Button></div>
  {#if open}
    <div class="pc-folder-list" role="group" aria-label={$t("runOnPc.folder")}>
      {#if trail.length>1}<button type="button" {disabled} onclick={()=>browse(trail.slice(0,-1))}><ChevronUp size={16}/>{$t("runOnPc.folderUp")}</button>{/if}
      {#each entries as entry (entry.id)}<button type="button" {disabled} onclick={()=>browse([...trail,{id:entry.id,path:entry.relativePath}])}><Folder size={16}/><span>{entry.name}</span></button>{:else}<small>{$t("runOnPc.folderEmpty")}</small>{/each}
    </div>
  {/if}
  {#if failure}<small class="failed" role="alert">{failure}</small>
  {:else if preview}
    <small role="status">{$t("runOnPc.previewSize",{files:number(preview.files),size:size(preview.bytes)})}{preview.lastSyncedAt?` ${$t("runOnPc.previewChanged")}`:""}</small>
    {#if preview.secrets.count}<small>{$t("runOnPc.previewSecrets",{names:names(preview.secrets)})}</small>{/if}
    {#if preview.service.count}<small>{$t("runOnPc.previewService",{names:names(preview.service)})}</small>{/if}
    {#if preview.unread?.count}<small class="failed">{$t("runOnPc.unreadServer",{names:names(preview.unread)})}</small>{/if}
    {#if preview.readBy?.count}<small>{$t("runOnPc.previewReadBy",{names:names(preview.readBy)})}</small>{/if}
  {:else if counting}<small role="status">{$t("runOnPc.counting")}</small>{/if}
</div>

<style>
  .pc-folder{display:grid;gap:var(--space-2);min-width:0}.pc-folder-now{display:flex;align-items:center;gap:var(--space-2);min-height:40px;color:var(--muted)}.pc-folder-now>span{display:grid;flex:1;min-width:0}.pc-folder-now strong{overflow:hidden;color:var(--text);font-size:var(--text-sm);font-weight:600;text-overflow:ellipsis;white-space:nowrap}
  .pc-folder-now :global(.ui-btn){flex:none;min-height:36px}
  .pc-folder-list{display:grid;max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:var(--radius-sm)}.pc-folder-list button{display:flex;align-items:center;gap:var(--space-2);min-height:40px;padding:0 var(--space-3);border:0;border-bottom:1px solid var(--line);background:none;color:var(--text);font-size:var(--text-sm);text-align:left}.pc-folder-list button:last-child{border-bottom:0}.pc-folder-list button:hover{background:var(--surface-2)}.pc-folder-list span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pc-folder-list small{padding:var(--space-3)}
  small{color:var(--muted);font-size:var(--text-xs);overflow-wrap:anywhere}.failed{color:var(--err)}
</style>
