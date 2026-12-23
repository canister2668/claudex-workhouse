<script lang="ts">
  import { CloudOff, LoaderCircle } from "@lucide/svelte";
  import { connectionState, verifyingSends } from "./connection";
  import { t } from "./i18n";
</script>

<!-- Always in the page, so assistive technology announces the change. -->
<div class="connection-indicator" role="status" aria-live="polite">
  {#if $connectionState!=="online"}
    <span class="connection-pill">
      <CloudOff size={16}/><span>{$t("connection.lost")}</span>
      {#if $connectionState==="stalled"}<button type="button" onclick={()=>location.reload()}>{$t("connection.reload")}</button>{:else}<LoaderCircle class="spin" size={14}/>{/if}
    </span>
  {:else if $verifyingSends}
    <span class="connection-pill"><LoaderCircle class="spin" size={14}/><span>{$t("connection.verifying")}</span></span>
  {/if}
</div>
