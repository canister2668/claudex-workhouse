<script lang="ts">
  import {CircleAlert,LoaderCircle,X} from "@lucide/svelte";
  import {clearFollowupFailure,followupFailures,followupSends} from "./followup-send";
  import {connectionState,verifyingSends} from "./connection";
  import {runOnPc} from "./run-on-pc";
  import {t} from "./i18n";

  // The line right above the input that says what a press on "send" is doing, or why it did not go.
  type Props={draftKey:string;workspaceId?:string|null;checking?:boolean;busyElsewhere?:boolean;hasDraft?:boolean};
  let {draftKey,workspaceId=null,checking=false,busyElsewhere=false,hasDraft=false}:Props=$props();
  const send=$derived($followupSends[draftKey]),failure=$derived($followupFailures[draftKey]);
  const link=$derived(workspaceId?$runOnPc?.folders.find(item=>item.deviceWorkspaceId===workspaceId):undefined);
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
  .failed button{flex:none;display:grid;place-items:center;width:32px;height:32px;margin:calc(var(--space-2) * -1) calc(var(--space-2) * -1) calc(var(--space-2) * -1) 0;padding:0;border:0;background:transparent;color:var(--muted)}
</style>
