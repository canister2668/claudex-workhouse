<script lang="ts">
  // One thin line inside a session row.
  import {builds,stageText} from "./builds";
  import {t} from "./i18n";
  type Props={taskId:string|null|undefined};
  let {taskId}:Props=$props();
  const row=$derived(taskId?$builds[taskId]??null:null);
</script>

{#if row&&row.status!=="completed"}
  <span class="build-mini" class:failed={row.status==="failed"} title={stageText(row,$t)}>
    {#if row.status==="failed"}<small>{$t("build.failed")}</small>
    {:else if row.percent!==null}<span class="build-mini-track"><i style={`width:${row.percent}%`}></i></span><small>{row.percent}%</small>
    {:else}<small>{$t("build.running")}{#if stageText(row,$t)}{" · "}{stageText(row,$t)}{/if}</small>{/if}
  </span>
{/if}

<style>
  .build-mini{grid-column:1/-1;display:flex;align-items:center;gap:var(--space-2);min-width:0;padding-top:3px}
  .build-mini-track{flex:1;height:3px;overflow:hidden;border-radius:var(--radius-pill);background:color-mix(in srgb,var(--muted) 26%,transparent)}
  .build-mini-track i{display:block;height:100%;border-radius:inherit;background:var(--accent)}
  .build-mini small{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:var(--text-xs);font-variant-numeric:tabular-nums}
  .build-mini.failed small{color:var(--err)}
</style>
