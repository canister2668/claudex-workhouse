<script lang="ts">
  import { permissionLabel } from "./session-ui";
  import { t } from "./i18n";
  import ModelPicker from "./ModelPicker.svelte";
  import { claudeFastModeModel } from "./claude-fast-mode";
  import SpeedCostNotice from "./SpeedCostNotice.svelte";
  export let provider:"codex"|"claude"|"deepseek"|"ollama"|"antigravity"|"grok";
  export let models:Array<any>=[];
  export let permissions:Array<any>=[];
  export let efforts:Array<any>=[];
  export let model="";
  export let effort="medium";
  export let tier:string|null=null;
  export let permission=":read-only";
  export let danger=false;
  export let showPermission=true;
  export let composer=false;

  $: chosenModel=models.find(item=>item.id===model);
  $: offeredEfforts=provider==="codex"?chosenModel?.supportedReasoningEfforts??[]:efforts;
  $: hasPriority=provider==="codex"?Boolean(chosenModel?.serviceTiers?.some((item:any)=>item.id==="priority")):provider==="claude"&&claudeFastModeModel(model);

  const modelInfo=()=>models.find(item=>item.id===model);
  // Codex efforts and the priority tier belong to the chosen model, so a model
  // change has to re-validate both before the picker shows them.
  function chooseModel(id:string){
    model=id;
    if(provider==="claude"&&!claudeFastModeModel(id))tier=null;
    if(provider!=="codex")return;
    const info=modelInfo();
    if(!info?.supportedReasoningEfforts?.some((item:any)=>item.reasoningEffort===effort))effort=info?.defaultReasoningEffort??"medium";
    if(!info?.serviceTiers?.some((item:any)=>item.id==="priority"))tier=null;
  }
</script>

{#if composer}
  <div class="composer-model-row">
    <ModelPicker fields={["model"]} rich {provider} {models} bind:model idPrefix="composer-settings" onmodel={chooseModel}/>
    <div class="composer-field"><strong>{$t("model.speed")}</strong>
      <div class="composer-segments" role="group" aria-label={$t("model.speed")}>
        <button type="button" aria-pressed={tier!=="priority"} onclick={()=>tier=null}>{$t("model.standard")}</button>
        <button type="button" disabled={!hasPriority} aria-pressed={tier==="priority"} onclick={()=>tier="priority"}>{$t("model.fast")}</button>
      </div>
    </div>
  </div>
  {#if offeredEfforts.length}
    <div class="composer-field"><strong>{$t("model.reasoningEffort")}</strong>
      <div class="composer-segments" role="group" aria-label={$t("model.reasoningEffort")}>
        {#each offeredEfforts as option}
          {@const id=option.id??option.reasoningEffort}
          <button type="button" aria-pressed={effort===id} onclick={()=>effort=id}>{$t(`session.effort.${id}`)}</button>
        {/each}
      </div>
    </div>
  {/if}
{:else}
  <ModelPicker fields={["model","effort","tier"]} layout="stack" rich {provider} {models} efforts={offeredEfforts} {hasPriority} bind:model bind:effort bind:tier idPrefix="session-settings" onmodel={chooseModel}/>
{/if}
<SpeedCostNotice {provider} {tier}/>
{#if showPermission}<label>{$t("permission.label")}<div class="chips">{#each permissions as item}<button type="button" class:active={permission===item.id} class:danger-chip={item.id===":danger-full-access"} onclick={()=>permission=item.id}>{permissionLabel(item.id)}</button>{/each}</div></label>
{#if permission===":danger-full-access"}<label class="danger-confirm"><input type="checkbox" bind:checked={danger}/>{$t("permission.unrestrictedDescription")}</label>{/if}{/if}
