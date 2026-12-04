<script lang="ts">
  import { t } from "./i18n";
  import { liveLabel, ownershipLabel } from "./session-ui";
  import { providerDisplayName } from "./provider-display";
  import StatusBadge from "./ui/StatusBadge.svelte";
  import { taskBadgeState } from "./ui/status-badge";
  const activeStatuses=new Set(["pending","queued","running","waiting"]);
  export let provider:"codex"|"claude"|"deepseek"|"ollama"|"antigravity"|"grok";
  export let status:string;
  export let liveMode:"Live"|"Delayed"|"History";
  export let ownership:string|null|undefined=null;
</script>

<details class="detail-provider-state">
  <summary class="engine {provider}" title={[$t("polishDetail.details"),ownership?ownershipLabel(ownership):"",liveLabel(liveMode)].filter(Boolean).join(" · ")}>{providerDisplayName(provider)}</summary>
  <span class="detail-provider-meta">
    {#if status!=="failed"}<StatusBadge size="sm" state={taskBadgeState(status,{delayed:liveMode==="Delayed"&&activeStatuses.has(status)})}/>{/if}
    {#if ownership}<span class="ownership-badge">{ownershipLabel(ownership)}</span>{/if}
    <span class="live-badge {liveMode.toLowerCase()}">{liveLabel(liveMode)}</span>
  </span>
</details>
{#if status==="failed"}<StatusBadge size="sm" state="failed"/>{/if}

<style>
  .detail-provider-state summary{list-style:none;cursor:pointer;font-size:var(--text-xs);font-weight:600;border-radius:var(--radius-sm);padding:var(--space-1) var(--space-2)}
  .detail-provider-state summary::-webkit-details-marker{display:none}
  .detail-provider-state summary:focus-visible{outline:2px solid var(--accent)}
  .detail-provider-meta{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-1);padding-top:var(--space-1)}
</style>
