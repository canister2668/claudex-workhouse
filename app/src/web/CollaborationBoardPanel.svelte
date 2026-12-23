<script lang="ts">
  import { ChevronRight, LayoutGrid, Plus, RefreshCw } from "@lucide/svelte";
  import { t } from "./i18n";
  import CollaborationBoardCardView from "./CollaborationBoardCard.svelte";
  import CollaborationBoardEditor from "./CollaborationBoardEditor.svelte";
  import { boardDefaultRoles, cardNeedsAttention, createBoardCard, listBoardCards, type BoardApi, type CollaborationBoardCard, type CollaborationBoardDraft, type CollaborationBoardExecutionConfig } from "./collaboration-board";
  export let api:BoardApi;
  export let workspaces:Array<{id:string;displayName:string}>=[];
  export let executionConfig:CollaborationBoardExecutionConfig;
  export let onopen:(card:CollaborationBoardCard)=>void=()=>{};
  export let onopenall:()=>void=()=>{};
  let cards:CollaborationBoardCard[]=[];let loading=true;let error="";let status="all";let editor=false;let saving=false;
  const workspaceName=(id?:string|null)=>workspaces.find(item=>item.id===id)?.displayName??"";
  async function load(){loading=true;error="";try{cards=await listBoardCards(api)}catch(value){error=value instanceof Error?value.message:String(value)}finally{loading=false}}
  async function save(draft:CollaborationBoardDraft){saving=true;try{const card=await createBoardCard(api,draft);cards=[card,...cards];editor=false;onopen(card)}catch(value){error=value instanceof Error?value.message:String(value)}finally{saving=false}}
  function showAll(){status="all"}
  $: activeCards=cards.filter(card=>card.boardStatus!=="completed"||cardNeedsAttention(card));
  $: visible=activeCards.filter(card=>status==="all"||card.boardStatus===status).sort((a,b)=>Number(cardNeedsAttention(b))-Number(cardNeedsAttention(a))||String(b.lastActivityAt??"").localeCompare(String(a.lastActivityAt??""))).slice(0,5);
  load();
</script>

<section class="overview-panel board-summary">
  <header>
    <div class="board-head-group"><h2>{$t("collaborationBoard.title")}</h2><span class="home-mini">{$t("collaborationBoard.kicker")}</span></div>
    <div class="board-head-group">
      <button class="home-tonal" type="button" onclick={()=>editor=true}><Plus size={13}/>{$t("collaborationBoard.newCard")}</button>
      <button class="home-link" type="button" onclick={onopenall} aria-label={$t("collaborationBoard.viewAll")}>{$t("home.viewAll")} <ChevronRight size={13}/></button>
    </div>
  </header>
  <nav class="board-status-strip" aria-label={$t("common.status")}>
    <button type="button" aria-pressed={status==="all"} onclick={showAll}>{$t("common.all")} <span>{activeCards.length}</span></button>
    {#each ["in_progress","review","approval"] as value}
      <button type="button" aria-pressed={status===value} onclick={()=>status=value}>{$t(`collaborationBoard.status.${value}`)} <span>{activeCards.filter(card=>card.boardStatus===value).length}</span></button>
    {/each}
  </nav>
  {#if loading}
    <div class="home-list-row home-list-note" role="status"><RefreshCw class="spin" size={16}/>{$t("task.loading")}</div>
  {:else if error}
    <div class="home-list-row" role="alert"><span class="home-list-copy">{error}</span><button class="home-tonal" type="button" onclick={load}>{$t("common.retry")}</button></div>
  {:else if visible.length}
    {#each visible as card (card.id)}<CollaborationBoardCardView {card} compact workspaceName={workspaceName(card.workspaceId)} {onopen}/>{/each}
  {:else}
    <div class="home-list-row">
      <span class="home-row-icon"><LayoutGrid size={14}/></span>
      <span class="home-list-copy"><strong class="board-empty-title">{$t(status==="all"?"collaborationBoard.empty":"collaborationBoard.emptyColumn")}</strong><small>{$t("home.boardEmptyHint")}</small></span>
      <button class="home-tonal" type="button" onclick={()=>editor=true}><Plus size={13}/>{$t("home.createBoardCard")}</button>
    </div>
  {/if}
</section>
{#if editor}<CollaborationBoardEditor initial={{title:"",description:"",boardStatus:"queued",priority:"normal",workspaceId:workspaces[0]?.id??null,targetBranch:"",roles:boardDefaultRoles(executionConfig)}} {workspaces} {executionConfig} {saving} {error} onsave={save} onclose={()=>{editor=false;error=""}}/>{/if}

<style>
  .board-head-group{display:flex;align-items:center;gap:var(--space-2);min-width:0}
  .board-summary>header{flex-wrap:wrap}
  @media(max-width:760px){
    .home-list-copy>.board-empty-title{white-space:normal;overflow-wrap:anywhere;overflow:visible;text-overflow:clip}
  }
  .board-status-strip{display:flex;gap:var(--space-1);padding:var(--space-2) var(--home-inset);overflow-x:auto;border-bottom:1px solid var(--line);background:var(--bg)}
  .board-status-strip button{flex:none;min-height:calc(var(--space-5) + var(--space-1) / 2);padding:0 var(--space-2);border:1px solid var(--line);border-radius:var(--radius-pill);background:var(--surface);color:var(--muted);font-size:var(--text-xs);font-weight:600}
  .board-status-strip button[aria-pressed="true"]{border-color:color-mix(in srgb,var(--accent) 45%,var(--line));background:var(--accent-soft);color:var(--accent-strong)}
</style>
