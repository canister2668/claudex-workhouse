<script lang="ts">
  // The switch inside an open session. The change counts from the next request.
  import PcFolderChooser from "./PcFolderChooser.svelte";
  import Switch from "./ui/Switch.svelte";
  import {readTaskDevice,setTaskDevice,type TaskDevice} from "./run-on-pc";
  import {t} from "./i18n";
  type Props={api:(path:string,init?:RequestInit)=>Promise<any>;provider:string;taskId:string|null};
  let {api,provider,taskId}:Props=$props();
  let value=$state<TaskDevice|null>(null),folder=$state(""),saving=$state(false),failure=$state(""),revision=$state(0),ready=$state(false),waiting=$state(false);
  $effect(()=>{const id=taskId,from=provider;value=null;failure="";waiting=false;if(id)readTaskDevice(api,from,id).then(next=>{if(id===taskId){value=next;folder=next.folder??"";}},error=>{if(id===taskId)failure=error instanceof Error?error.message:String(error);});});
  const locked=$derived(!value||Boolean(value.reason)&&!value.here||Boolean(value.movedTo));
  const note=$derived(failure||(value?.reason?$t(`runOnPc.reason.${value.reason}`):value&&value.onDevice!==value.here?$t(value.onDevice?"runOnPc.nextOnPc":"runOnPc.nextOnServer"):$t("runOnPc.fromNext")));
  // Which folder is not clear yet: the switch waits for the answer.
  function flip(onDevice:boolean){if(onDevice&&!ready&&!value?.here){waiting=true;return;}waiting=false;void change(onDevice);}
  $effect(()=>{if(waiting&&ready){waiting=false;void change(true);}});
  async function change(onDevice:boolean){
    if(!taskId||saving)return;saving=true;failure="";
    try{value=await setTaskDevice(api,provider,taskId,onDevice,folder);}
    catch(error){failure=error instanceof Error?error.message:String(error);revision++;}finally{saving=false;}
  }
</script>

<div class="composer-field run-on-pc">
  <span><strong>{$t("runOnPc.title")}</strong>{#key revision}<Switch checked={waiting||(value?.onDevice??false)} disabled={locked||saving} label={$t("runOnPc.title")} onchange={flip}/>{/key}</span>
  {#if value?.workspaceId&&!value.here&&!locked}<PcFolderChooser {api} workspaceId={value.workspaceId} bind:folder bind:ready fixed={value.onDevice} task={taskId?{provider,taskId}:null} count={value.onDevice} disabled={saving} onchange={()=>{if(value?.onDevice)void change(true);}}/>{/if}
  <small class:warn={Boolean(failure)} role="status">{waiting&&!failure?$t("runOnPc.folderFirst"):note}</small>
</div>

<style>
  .run-on-pc>span{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);min-height:40px}small{color:var(--muted);font-size:var(--text-xs)}.warn{color:var(--err)}
</style>
