<script lang="ts">
  import {currentLocale,formatFileSize,formatNumber,t} from "./i18n";
  import type {PcFolderView} from "./run-on-pc";
  type Props={value:NonNullable<PcFolderView["progress"]>};
  let {value}:Props=$props();
  const copying=$derived(value.phase==="copying"&&value.totalFiles>0),share=$derived(copying?Math.min(100,Math.floor(100*(value.totalBytes?value.bytes/value.totalBytes:value.files/value.totalFiles))):0);
  const number=(count:number)=>formatNumber(count,currentLocale()),size=(bytes:number)=>formatFileSize(bytes,currentLocale());
</script>

{#if copying}
  <div class="folder-progress"><div role="progressbar" aria-label={$t("runOnPc.step.copying")} aria-valuemin="0" aria-valuemax="100" aria-valuenow={share}><i style:width={`${share}%`}></i></div><small>{$t("runOnPc.progress",{percent:share,files:number(value.files),totalFiles:number(value.totalFiles),size:size(value.bytes),totalSize:size(value.totalBytes)})}</small></div>
{:else}<small>{$t("runOnPc.comparing")}</small>{/if}

<style>
  .folder-progress{display:grid;gap:var(--space-1)}[role=progressbar]{height:6px;overflow:hidden;border-radius:3px;background:var(--line)}i{display:block;height:100%;background:var(--accent)}small{color:var(--muted);font-size:var(--text-xs)}
</style>
