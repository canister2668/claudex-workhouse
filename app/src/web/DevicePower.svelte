<script lang="ts">
  // Wakes the PC or asks it to sleep, and says what really happened.
  import {onMount} from "svelte";
  import {Moon,Power} from "@lucide/svelte";
  import Button from "./ui/Button.svelte";
  import {device,requestPower,type PowerRun} from "./device-status";
  import {t} from "./i18n";
  type Props={online:boolean};
  let {online}:Props=$props();
  let now=$state(Date.now()),sending=$state<PowerRun["action"]|null>(null),failure=$state<{text:string;run:string|null}|null>(null);
  onMount(()=>{const timer=setInterval(()=>now=Date.now(),1000);return()=>clearInterval(timer);});
  const power=$derived($device?.power),run=$derived(power?.run??null),running=$derived(run?.state==="running"?run:null);
  // An answer lost on the way is not a failure once the server reports the new request.
  const failed=$derived(failure&&failure.run===(run?.id??null)?failure.text:"");
  const active=$derived(sending??running?.action??null),blocked=$derived(!power?.ready||Boolean(active));
  const seconds=$derived(running?Math.max(0,Math.round((now-Date.parse(running.startedAt))/1000)):0);
  const message=$derived(failed||(running?$t(running.action==="wake"?"device.power.wakeBusy":running.step==="requesting"?"device.power.requesting":"device.power.checking",{count:seconds}):run?.code?$t(`device.power.${run.code}`,{count:run.detail??""}):""));
  const detail=$derived(!failed&&run&&!running&&run.code!=="tasks"?run.detail:null);
  async function request(action:PowerRun["action"]){
    if(blocked||action==="sleep"&&!confirm($t("device.power.confirm")))return;
    const before=run?.id??null;sending=action;failure=null;
    try{await requestPower(action);}
    catch(error){failure={run:before,text:(error as {code?:string})?.code==="DEVICE_POWER_BUSY"?$t("device.power.busy"):error instanceof Error?error.message:String(error)};}
    finally{sending=null;}
  }
</script>

<div class="device-power">
  <span>
    {#if !power?.ready}<small>{$t("device.power.unset")}</small>{/if}
    <Button size="sm" disabled={blocked} loading={active==="wake"} onclick={()=>request("wake")}>{#snippet icon()}<Power size={14}/>{/snippet}{$t("device.wake")}</Button>
    <Button size="sm" disabled={blocked||!online} loading={active==="sleep"} onclick={()=>request("sleep")}>{#snippet icon()}<Moon size={14}/>{/snippet}{$t("device.sleep")}</Button>
  </span>
</div>
<div class="device-power-result" role="status" class:warn={!running&&(Boolean(failed)||run?.state!=="done"||run?.practice)}>
  {#if message}<p>{#if run?.practice&&!running&&!failed}<b>{$t("device.power.practice")}</b>{" · "}{/if}{message}</p>{#if detail}<pre>{detail}</pre>{/if}{/if}
</div>

<style>
  .device-power{margin-left:auto}.device-power>span{display:flex;align-items:center;gap:var(--space-2)}.device-power small{color:var(--muted);font-size:var(--text-xs)}
  .device-power :global(.ui-btn){min-height:36px}
  .device-power-result{flex-basis:100%;min-width:0;color:var(--muted);font-size:var(--text-xs);line-height:1.45}.device-power-result:empty{display:none}.device-power-result.warn{color:var(--warn)}
  .device-power-result p{margin:0}.device-power-result b{font-weight:600}
  pre{margin:var(--space-1) 0 0;max-height:120px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--muted);font-family:var(--font-mono);font-size:var(--text-xs)}
</style>
