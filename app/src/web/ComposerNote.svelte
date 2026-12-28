<script lang="ts">
  import {Archive,CircleAlert,LoaderCircle,X} from "@lucide/svelte";
  import {clearFollowupFailure,followupFailures,followupSends} from "./followup-send";
  import {connectionState,verifyingSends} from "./connection";
  import {folderAction,runOnPc} from "./run-on-pc";
  import {t} from "./i18n";

  // The line right above the input that says what a press on "send" is doing, or why it did not go.
  type Props={api?:(path:string,init?:RequestInit)=>Promise<any>;draftKey:string;workspaceId?:string|null;checking?:boolean;busyElsewhere?:boolean;hasDraft?:boolean};
  let {api,draftKey,workspaceId=null,checking=false,busyElsewhere=false,hasDraft=false}:Props=$props();
  const send=$derived($followupSends[draftKey]),failure=$derived($followupFailures[draftKey]);
  const links=$derived(workspaceId?($runOnPc?.folders??[]).filter(item=>item.deviceWorkspaceId===workspaceId):[]),link=$derived(links.find(item=>item.progress)??links[0]);
  // Found in the copy before a request, and not work of any session. It stays here until it has been read.
  const aside=$derived(links.filter(item=>item.aside?.length)),places=$derived(aside.flatMap(item=>item.aside!.map(found=>found.place)));
  let closing=$state(false);
  async function seen(){if(!api||closing)return;closing=true;try{for(const item of aside)await folderAction(api,item.id,"seen");}catch{/* It can be confirmed again. */}finally{closing=false;}}
  const text=$derived.by(()=>{
    if(send){
      if($connectionState!=="online"||$verifyingSends)return $t("followup.verifying");
      if(send.kind==="queue")return $t("followup.queueing");
      if(link?.progress)return link.progress.totalFiles?$t("followup.syncingCount",{files:link.progress.files.toLocaleString(),total:link.progress.totalFiles.toLocaleString()}):$t("followup.syncing");
      return $t(link?"followup.sendingToPc":"followup.sending");
    }
    if(checking)return $t("followup.checking");
    return busyElsewhere&&hasDraft?$t("followup.busyElsewhere"):"";
  });
</script>

{#if aside.length&&api}
  <p class="composer-note" role="status"><Archive size={15}/><span>{$t("runOnPc.aside",{count:aside.reduce((sum,item)=>sum+item.aside!.reduce((part,found)=>part+found.count,0),0)})} {places.slice(-3).join(", ")}</span><button type="button" disabled={closing} aria-label={$t("runOnPc.asideSeen")} title={$t("runOnPc.asideSeen")} onclick={seen}><X size={16}/></button></p>
{/if}
{#if text}
  <p class="composer-note" role="status"><LoaderCircle class="spin" size={15}/><span>{text}</span></p>
{:else if failure}
  <p class="composer-note failed" role="alert"><CircleAlert size={15}/><span>{#if !failure.uncertain}<strong>{$t("followup.failed")}</strong>{" "}{/if}{failure.reason}</span><button type="button" aria-label={$t("common.close")} title={$t("common.close")} onclick={()=>clearFollowupFailure(draftKey)}><X size={16}/></button></p>
{/if}

<style>
  .composer-note{display:flex;align-items:flex-start;gap:var(--space-2);min-width:0;margin:0 0 var(--space-1);padding:var(--space-2) var(--space-3);border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--panel);color:var(--muted);font-size:var(--text-xs);line-height:1.5}
  .composer-note :global(svg){flex:none;margin-top:1px}
  .composer-note span{flex:1;min-width:0;overflow-wrap:anywhere;max-height:30vh;overflow:auto}
  .failed{border-color:var(--danger);color:var(--text)}
  .failed>:global(svg){color:var(--danger)}
  .composer-note button{flex:none;display:grid;place-items:center;width:32px;height:32px;margin:calc(var(--space-2) * -1) calc(var(--space-2) * -1) calc(var(--space-2) * -1) 0;padding:0;border:0;background:transparent;color:var(--muted)}
</style>
