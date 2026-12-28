<script lang="ts">
  // The folders that have a copy on the PC: where they stand, what came back, and the ways to undo it.
  import {Plus} from "@lucide/svelte";
  import {currentLocale,formatDateTime,formatFileSize,t} from "../i18n";
  import Button from "../ui/Button.svelte";
  import PcFolderProgress from "../PcFolderProgress.svelte";
  import PcFolderQuestion from "../PcFolderQuestion.svelte";
  import {folderAction,makePcWorkspace,runOnPc,type PcFolderView} from "../run-on-pc";
  import SettingsSection from "./SettingsSection.svelte";
  type Props={api:(path:string,options?:any)=>Promise<any>;onworkspace?:()=>void|Promise<void>};
  let {api,onworkspace}:Props=$props();
  let busy=$state<string|null>(null),note=$state(""),failed=$state("");
  const device=$derived($runOnPc?.device??null),folders=$derived($runOnPc?.folders??[]),time=(value:string)=>formatDateTime(value,currentLocale());
  const asks=(link:PcFolderView)=>link.problem?.code==="CONFLICT"||link.problem?.code==="MANY_DELETED";
  function standing(link:PcFolderView){
    if(link.onDevice&&link.released)return $t("runOnPc.stateReleased");
    if(link.onDevice)return device?.online?$t("runOnPc.stateOnPc"):`${$t("runOnPc.stateOffline")} ${link.left?.files?$t("runOnPc.stateLeft",{count:link.left.files}):$t("runOnPc.stateLeftUnknown")}`;
    return link.lastSyncedAt?$t("runOnPc.stateEqual",{time:time(link.lastSyncedAt)}):$t("runOnPc.stateNever");
  }
  const short=(names:string[])=>names.slice(0,5).join(", ")+(names.length>5?` ${$t("runOnPc.more",{count:names.length-5})}`:"");
  const amount=(counts:{copied:number;removed:number})=>$t("runOnPc.historyCounts",{copied:counts.copied,removed:counts.removed});
  async function act(key:string,job:()=>Promise<unknown>){
    if(busy)return;busy=key;failed="";note="";
    try{await job();}catch(error){failed=error instanceof Error?error.message:String(error);}finally{busy=null;}
  }
  const undo=(link:PcFolderView,runId:string)=>act(`undo:${runId}`,async()=>{const{undo:result}=await folderAction(api,link.id,"undo",{runId});note=$t("runOnPc.undone",{count:result.restored})+(result.left.length?` ${$t("runOnPc.undoneLeft",{names:result.left.slice(0,5).join(", ")})}`:"");});
</script>

<SettingsSection title={$t("runOnPc.folders")}>
  <p>{$t($runOnPc&&!device?"runOnPc.foldersNoDevice":"runOnPc.foldersBody")}</p>
  {#each folders as link (link.id)}
    <article>
      <header><strong>{link.name}</strong>{#if link.devicePath}<small>{link.devicePath}</small>{/if}</header>
      {#if link.progress}<PcFolderProgress value={link.progress}/>{:else}<p role="status">{standing(link)}</p>{/if}
      {#if link.onDevice&&link.lastReturnedAt}<small>{$t("runOnPc.lastReturned",{time:time(link.lastReturnedAt)})}</small>{/if}
      {#if asks(link)}<PcFolderQuestion {api} {link}/>
      {:else if link.problem&&!link.progress}<p class="failed">{$t(`runOnPc.code.${link.problem.code}`,{target:"PC",source:"PC"})}{link.problem.files.length?` ${link.problem.files.slice(0,5).join(", ")}`:""}</p>{/if}
      {#if link.secrets.length}<small>{$t("runOnPc.previewSecrets",{names:short(link.secrets)})}</small>{/if}
      {#if link.held?.files}<small>{$t("runOnPc.heldNow",{count:link.held.files,size:formatFileSize(link.held.bytes,currentLocale())})}</small>{/if}
      {#if link.unread?.device.length}<small class="failed">{$t("runOnPc.unreadPc",{names:short(link.unread.device)})}</small>{/if}
      {#if link.unread?.server.length}<small class="failed">{$t("runOnPc.unreadServer",{names:short(link.unread.server)})}</small>{/if}
      {#if link.aside?.length}<div class="aside" role="status"><span>{$t("runOnPc.aside",{count:link.aside.reduce((sum,item)=>sum+item.count,0)})}</span>{#each link.aside as item (item.runId)}<small>{item.place}<br/>{short(item.files)}</small>{/each}<Button size="sm" disabled={Boolean(busy)} loading={busy===`seen:${link.id}`} onclick={()=>act(`seen:${link.id}`,()=>folderAction(api,link.id,"seen"))}>{$t("runOnPc.asideSeen")}</Button></div>{/if}
      <div class="actions">
        {#if link.onDevice&&!link.released}<Button size="sm" disabled={Boolean(busy)} loading={busy===`release:${link.id}`} onclick={()=>act(`release:${link.id}`,()=>folderAction(api,link.id,"release"))}>{$t("runOnPc.release")}</Button>
        {:else}<Button size="sm" disabled={Boolean(busy)||!device?.online||Boolean(link.progress)||asks(link)} loading={busy===`sync:${link.id}`} onclick={()=>act(`sync:${link.id}`,()=>folderAction(api,link.id,"sync"))}>{$t("runOnPc.syncNow")}</Button>
          <Button size="sm" variant="ghost" disabled={Boolean(busy)||Boolean(link.progress)} loading={busy===`forget:${link.id}`} onclick={()=>confirm($t("runOnPc.forgetBody"))&&act(`forget:${link.id}`,()=>folderAction(api,link.id,"forget"))}>{$t("runOnPc.forget")}</Button>{/if}
        {#if link.held?.files}<Button size="sm" variant="ghost" disabled={Boolean(busy)||Boolean(link.progress)} loading={busy===`whole:${link.id}`} onclick={()=>act(`whole:${link.id}`,()=>folderAction(api,link.id,"whole"))}>{$t("runOnPc.sendWhole")}</Button>{/if}
      </div>
      {#if link.onDevice&&!link.released}<small>{$t("runOnPc.releaseBody")}</small>{/if}
      {#if link.history.length}<details><summary>{$t("runOnPc.history")}</summary><ul>{#each link.history as item (item.runId)}<li><span>{time(item.at)}<small>{item.toServer.copied+item.toServer.removed?`${$t("runOnPc.sideServer")}: ${amount(item.toServer)} `:""}{item.toDevice.copied+item.toDevice.removed?`${$t("runOnPc.sidePc")}: ${amount(item.toDevice)}`:""}</small></span>
        {#if item.undone}<small>{$t("runOnPc.undoneMark")}</small>{:else}<Button size="sm" disabled={Boolean(busy)||link.onDevice||Boolean(link.progress)} loading={busy===`undo:${item.runId}`} onclick={()=>undo(link,item.runId)}>{$t("runOnPc.undo")}</Button>{/if}</li>{/each}</ul></details>{/if}
    </article>
  {/each}
  {#if device}<div class="general"><span><strong>{$t("runOnPc.general")}</strong><small>{$t("runOnPc.generalBody")}</small></span><Button size="sm" disabled={Boolean(busy)||!device.online||device.canSync===false} loading={busy==="general"} onclick={()=>act("general",async()=>{const workspace=await makePcWorkspace(api,$t("runOnPc.generalName"));note=$t("runOnPc.generalDone",{path:workspace.canonicalPath});await onworkspace?.();})}>{#snippet icon()}<Plus size={15}/>{/snippet}{$t("runOnPc.generalMake")}</Button></div>
    {#if device.canSync===false}<small>{$t("runOnPc.reason.outdated")}</small>{/if}{/if}
  {#if note}<p role="status">{note}</p>{/if}{#if failed}<p class="failed" role="alert">{failed}</p>{/if}
</SettingsSection>

<style>
  p{margin:0;color:var(--muted);font-size:var(--text-sm)}small{display:block;color:var(--muted);font-size:var(--text-xs);overflow-wrap:anywhere}strong{font-size:var(--text-sm);font-weight:600;overflow-wrap:anywhere}.failed{color:var(--err)}
  article{display:grid;gap:var(--space-2);min-width:0;padding:var(--space-3) 0;border-bottom:1px solid var(--line)}.actions{display:flex;flex-wrap:wrap;gap:var(--space-2)}article :global(.ui-btn),.general :global(.ui-btn){flex:none;min-height:36px}
  .aside{display:grid;justify-items:start;gap:var(--space-2);font-size:var(--text-sm)}
  summary{min-height:36px;align-content:center;color:var(--muted);font-size:var(--text-sm)}ul{display:grid;margin:0;padding:0;list-style:none}li,.general{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);min-height:48px;font-size:var(--text-sm)}li span,.general>span{min-width:0}
</style>
