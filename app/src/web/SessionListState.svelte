<script lang="ts">
  import { Inbox, LoaderCircle } from "@lucide/svelte";
  import { t } from "./i18n";
  export let loading:boolean;
  export let onreset:()=>void;
</script>

  <div class="session-list-state" role="status">
    <span class="session-state-icon" class:loading>{#if loading}<LoaderCircle class="spin" size={20}/>{:else}<Inbox size={20}/>{/if}</span>
    <strong>{$t(loading?"task.loading":"sessions.noResults")}</strong>
    <small>{$t(loading?"sessions.loadingHint":"sessions.emptyHint")}</small>
    {#if !loading}<button class="ui-btn ui-btn-sm" type="button" onclick={onreset}>{$t("sessions.resetFilters")}</button>{/if}
  </div>
