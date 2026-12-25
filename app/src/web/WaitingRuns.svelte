<script lang="ts">
  // Work for the PC that was started on another device and waits for an answer. The window opens only on request.
  import {ChevronRight,CircleAlert} from "@lucide/svelte";
  import {openRun,waitingRuns} from "./run-on-pc";
  import {t} from "./i18n";
</script>

{#each $waitingRuns as run (run.id)}
  <button type="button" class="waiting-run" onclick={()=>openRun(run.id)}><CircleAlert size={16}/><strong>{$t("runOnPc.waiting")}</strong><span>{run.title}</span><ChevronRight size={15}/></button>
{/each}

<style>
  .waiting-run{display:flex;align-items:center;gap:var(--space-2);width:calc(100% - 2 * var(--space-3));min-width:0;min-height:44px;margin:var(--space-2) var(--space-3) 0;padding:var(--space-2) var(--space-3);border:1px solid var(--line);border-radius:var(--radius-md);background:var(--panel);color:var(--text);font-size:var(--text-sm);text-align:left}
  .waiting-run :global(svg){flex:none;color:var(--muted)}.waiting-run :global(svg:first-child){color:var(--warn)}
  strong{flex:none;font-weight:600}span{flex:1;min-width:0;overflow:hidden;color:var(--muted);text-overflow:ellipsis;white-space:nowrap}
</style>
