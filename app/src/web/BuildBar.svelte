<script lang="ts">
  // The step bar above the composer. It repeats the numbers a build prints and
  // never invents a percentage for a stage that has none.
  import {ChevronDown,CircleAlert,CircleCheck,Copy,Hammer,X} from "@lucide/svelte";
  import {builds,buildName,currentStage,durationText,elapsedMs,stageName} from "./builds";
  import {device} from "./device-status";
  import {t} from "./i18n";
  type Props={taskId:string|null|undefined};
  let {taskId}:Props=$props();
  let open=$state(false),now=$state(Date.now()),closed=$state("");
  const row=$derived(taskId?$builds[taskId]??null:null),stage=$derived(row?currentStage(row):null);
  const shown=$derived(Boolean(row&&closed!==`${row.taskId}:${row.id}`)),steps=$derived(row&&row.stages.length>1?row.stages:[]);
  const place=$derived(row?.onDevice?$device?.status?.reading?.name??$t("device.name"):"");
  $effect(()=>{if(row?.status!=="running")return;now=Date.now();const timer=setInterval(()=>now=Date.now(),1000);return()=>clearInterval(timer);});
  const line=$derived(row?row.status==="failed"?row.errorLine??"":row.latestLine:"");
  const rough=(ms:number)=>ms<60_000?durationText(ms,$t):$t("job.minutes",{count:Math.round(ms/60_000)});
  const times=$derived.by(()=>{
    if(!row)return"";
    const parts=[durationText(elapsedMs(row,now),$t)];
    if(row.status==="running"&&row.etaMs!==null){const left=row.etaMs-Math.max(0,now-row.receivedAt);if(left>0)parts.push($t("job.left",{time:rough(left)}));}
    if(row.savedMs!==null)parts.push($t("job.saved",{time:rough(row.savedMs)}));
    return parts.join(" · ");
  });
</script>

{#if row&&shown}
  <section class="build-bar {row.status}" aria-label={$t("job.progress")}>
    <div class="build-bar-row">
      <span class="build-bar-icon" aria-hidden="true">{#if row.status==="failed"}<CircleAlert size={16}/>{:else if row.status==="completed"}<CircleCheck size={16}/>{:else if row.tool==="Copy"}<Copy size={16}/>{:else}<Hammer size={16}/>{/if}</span>
      <strong role="status">{row.status==="running"?buildName(row,$t):$t(`job.${row.status}`,{name:buildName(row,$t)})}</strong>
      {#if place}<small class="build-bar-place">{place}</small>{/if}
      <small class="build-bar-time">{times}</small>
      {#if line&&row.status==="running"}<button type="button" class="build-bar-button" aria-expanded={open} aria-label={$t(open?"job.hideLine":"job.showLine")} title={$t(open?"job.hideLine":"job.showLine")} onclick={()=>open=!open}><ChevronDown size={16} style={open?"transform:rotate(180deg)":""}/></button>{/if}
      {#if row.status!=="running"}<button type="button" class="build-bar-button" aria-label={$t("common.close")} title={$t("common.close")} onclick={()=>closed=`${row.taskId}:${row.id}`}><X size={16}/></button>{/if}
    </div>
    {#if steps.length&&row.status!=="completed"}
      <ol class="build-bar-steps">
        {#each steps as item (item.key)}
          {@const now_=item.state==="now"||item.state==="failed"}
          <li class={item.state} aria-current={now_?"step":undefined}>
            <span class="build-track" class:unknown={now_&&row.percent===null}><i style={`width:${item.state==="done"?100:now_?row.percent??0:0}%`}></i></span>
            <b>{stageName(item,$t)}</b>
            <small>{now_?row.total!==null?`${row.current} / ${row.total}`:row.percent!==null?`${row.percent}%`:row.detail??"":item.state==="done"&&item.durationMs&&item.durationMs>=1000?durationText(item.durationMs,$t):""}</small>
          </li>
        {/each}
      </ol>
    {:else if row.status!=="completed"&&(stage||row.percent!==null)}
      <div class="build-bar-one">
        <span><b>{stage?stageName(stage,$t):""}</b> {row.total!==null?`${row.current} / ${row.total}`:row.detail??""}</span>{#if row.percent!==null}<b>{row.percent}%</b>{/if}
      </div>
      {#if row.percent!==null}<span class="build-track"><i style={`width:${row.percent}%`}></i></span>{/if}
    {/if}
    {#if line&&(row.status==="failed"||open&&row.status==="running")}<code>{line}</code>{/if}
  </section>
{/if}

<style>
  .build-bar{display:grid;gap:var(--space-2);margin-bottom:var(--space-2);padding:var(--space-2) var(--space-3);border-radius:var(--radius-md);background:var(--surface-2);color:var(--text);font-size:var(--text-sm)}
  .build-bar-row{display:flex;align-items:center;gap:var(--space-2);min-width:0;min-height:24px}
  .build-bar-icon{display:flex;color:var(--muted)}.failed .build-bar-icon{color:var(--err)}.completed .build-bar-icon{color:var(--ok)}
  .build-bar strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
  .build-bar small{color:var(--muted);font-size:var(--text-xs);font-variant-numeric:tabular-nums}
  .build-bar-place{flex:none}.build-bar-time{margin-left:auto;text-align:right}
  .build-bar-button{flex:none;display:grid;place-items:center;width:36px;height:36px;margin:-6px -8px -6px 0;border:0;border-radius:var(--radius-sm);background:transparent;color:var(--muted);cursor:pointer}
  .build-bar-button:hover{background:var(--surface-3)}.build-bar-button:focus-visible{outline:2px solid var(--accent)}
  .build-track{display:block;height:4px;overflow:hidden;border-radius:var(--radius-pill);background:color-mix(in srgb,var(--muted) 26%,transparent)}
  .build-track i{display:block;height:100%;border-radius:inherit;background:var(--accent);transition:width .15s}
  .build-track.unknown{background:color-mix(in srgb,var(--accent) 45%,transparent)}
  .failed .build-track i,.failed .build-track.unknown{background:var(--err)}
  .build-bar-steps{display:flex;gap:var(--space-2);margin:0;padding:0;list-style:none}
  .build-bar-steps li{flex:1 1 0;min-width:0;display:grid;gap:3px;align-content:start}
  .build-bar-steps li:is(.now,.failed){flex-grow:3}
  .build-bar-steps b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:var(--text-xs);font-weight:400}
  .build-bar-steps li:is(.now,.failed) b{color:var(--text);font-weight:600}
  .build-bar-steps small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .build-bar-one{display:flex;justify-content:space-between;gap:var(--space-2);color:var(--muted);font-size:var(--text-xs);font-variant-numeric:tabular-nums}
  .build-bar-one span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.build-bar-one b{color:var(--text);font-weight:600}
  .build-bar code{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font:var(--text-xs) var(--font-mono)}
  .failed code{color:var(--err);white-space:normal;overflow-wrap:anywhere}
  @media(max-width:760px){
    .build-bar-place{display:none}
    .completed .build-bar-row{flex-wrap:wrap;row-gap:0}.completed strong{flex:1}.completed .build-bar-time{order:1;flex:1 0 100%;margin-left:24px;text-align:left}
    .build-bar-steps li:not(.now,.failed) :is(b,small){display:none}
  }
</style>
