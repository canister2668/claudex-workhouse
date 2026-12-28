<script lang="ts">
  // What the owner calls the projects of a workspace, and which folders belong to them.
  import {Plus} from "@lucide/svelte";
  import {t} from "../i18n";
  import Button from "../ui/Button.svelte";
  import Select from "../ui/Select.svelte";
  import Switch from "../ui/Switch.svelte";
  import {readPcProjects,runOnPc,savePcProjects,setAlwaysOnPc,type PcProject} from "../run-on-pc";
  import {uuid} from "../uuid";
  import SettingsSection from "./SettingsSection.svelte";
  type Props={api:(path:string,options?:any)=>Promise<any>;workspaces:Array<{id:string;displayName:string;hostId:string}>};
  let {api,workspaces}:Props=$props();
  type Lists="aliases"|"folders"|"reads"|"copies";
  type Row={id:string;name:string;ask:boolean;joins:boolean;freshLabel:string;freshPrefix:string;freshCommand:string}&Record<Lists,string>;
  const FIELDS:Lists[]=["aliases","folders","reads","copies"];
  const own=$derived(workspaces.filter(item=>item.hostId==="local"));
  let workspaceId=$state(""),rows=$state<Row[]|null>(null),serverWords=$state(""),revision=$state(0),opened=$state<string|null>(null),busy=$state(false),note=$state(""),failed=$state("");
  const lines=(value:string)=>[...new Set(value.split("\n").map(item=>item.trim()).filter(Boolean))],text=(value:string[])=>value.join("\n");
  const message=(error:unknown)=>error instanceof Error?error.message:String(error);
  function show(value:{revision:number;projects:PcProject[];serverWords:string[]}){revision=value.revision;serverWords=text(value.serverWords);rows=value.projects.map(item=>({id:item.id,name:item.name,ask:Boolean(item.ask),joins:Boolean(item.joins),freshLabel:item.fresh?.label??"",freshPrefix:item.fresh?.prefix??"",freshCommand:item.fresh?.command??"",aliases:text(item.aliases),folders:text(item.folders),reads:text(item.reads),copies:text(item.copies)}));}
  $effect(()=>{if(!own.some(item=>item.id===workspaceId))workspaceId=own[0]?.id??"";});
  $effect(()=>{
    const id=workspaceId;rows=null;note="";failed="";opened=null;if(!id)return;let current=true;
    readPcProjects(api,id).then(value=>{if(current)show(value);},error=>{if(current)failed=message(error);});
    return()=>{current=false;};
  });
  async function always(on:boolean){if(busy)return;busy=true;failed="";try{await setAlwaysOnPc(api,workspaceId,on);}catch(error){failed=message(error);}finally{busy=false;}}
  function add(){const id=uuid();rows=[...(rows??[]),{id,name:$t("pcProjects.new"),ask:false,joins:false,freshLabel:"",freshPrefix:"",freshCommand:"",aliases:"",folders:"",reads:"",copies:""}];opened=id;}
  async function save(){
    if(busy||!rows)return;busy=true;note="";failed="";
    try{show(await savePcProjects(api,workspaceId,{revision,serverWords:lines(serverWords),projects:rows.map(row=>({id:row.id,name:row.name.trim(),ask:row.ask,joins:row.joins,fresh:row.freshPrefix.trim()&&row.freshCommand.trim()?{label:row.freshLabel.trim(),prefix:row.freshPrefix.trim(),command:row.freshCommand.trim()}:null,aliases:lines(row.aliases),folders:lines(row.folders),reads:lines(row.reads),copies:lines(row.copies)}))}));note=$t("pcProjects.saved");}
    catch(error){failed=message(error);}finally{busy=false;}
  }
</script>

{#if own.length}
<SettingsSection title={$t("pcProjects.title")}>
  <p>{$t("pcProjects.body")}</p>
  {#if own.length>1}<Select bind:value={workspaceId} options={own.map(item=>({value:item.id,label:item.displayName}))} aria-label={$t("pcProjects.workspace")} disabled={busy}/>{/if}
  {#if workspaceId&&$runOnPc?.device}<div class="line"><span>{$t("runOnPc.always")}<small>{$t("pcProjects.alwaysBody")}</small></span><Switch checked={$runOnPc.always?.includes(workspaceId)??false} disabled={busy} label={$t("runOnPc.always")} onchange={always}/></div>{/if}
  {#if rows}
    {#each rows as row (row.id)}
      <details open={opened===row.id}>
        <summary><strong>{row.name}</strong><small>{lines(row.folders)[0]??""}</small></summary>
        <div class="fields">
          <label><span>{$t("pcProjects.name")}</span><input maxlength="80" bind:value={row.name} disabled={busy}/></label>
          {#each FIELDS as field (field)}<label><span>{$t(`pcProjects.${field}`)}<small>{$t("pcProjects.perLine")}</small></span><textarea rows={Math.min(6,Math.max(2,row[field].split("\n").length))} bind:value={row[field]} disabled={busy}></textarea></label>{/each}
          <div class="line"><span>{$t("pcProjects.ask")}</span><Switch bind:checked={row.ask} disabled={busy} label={$t("pcProjects.ask")}/></div>
          <div class="line"><span>{$t("pcProjects.joins")}</span><Switch bind:checked={row.joins} disabled={busy} label={$t("pcProjects.joins")}/></div>
          <fieldset disabled={busy}><legend>{$t("pcProjects.fresh")}</legend>
            <label><span>{$t("pcProjects.freshLabel")}</span><input maxlength="80" placeholder={$t("runOnPc.fresh")} bind:value={row.freshLabel}/></label>
            <label><span>{$t("pcProjects.freshPrefix")}</span><input maxlength="1000" bind:value={row.freshPrefix}/></label>
            <label><span>{$t("pcProjects.freshCommand")}</span><input maxlength="500" bind:value={row.freshCommand}/></label>
          </fieldset>
          <div><Button size="sm" variant="ghost" disabled={busy} onclick={()=>rows=(rows??[]).filter(item=>item.id!==row.id)}>{$t("pcProjects.remove")}</Button></div>
        </div>
      </details>
    {:else}<p>{$t("pcProjects.empty")}</p>{/each}
    <label class="words"><span>{$t("pcProjects.serverWords")}<small>{$t("pcProjects.perLine")}</small></span><textarea rows="3" bind:value={serverWords} disabled={busy}></textarea></label>
    <div class="actions"><Button size="sm" disabled={busy} onclick={add}>{#snippet icon()}<Plus size={15}/>{/snippet}{$t("pcProjects.add")}</Button><Button size="sm" variant="primary" disabled={busy||rows.some(row=>!row.name.trim())} loading={busy} onclick={save}>{$t("pcProjects.save")}</Button></div>
  {/if}
  {#if note}<p role="status">{note}</p>{/if}{#if failed}<p class="failed" role="alert">{failed}</p>{/if}
</SettingsSection>
{/if}

<style>
  p{margin:0;color:var(--muted);font-size:var(--text-sm)}small{color:var(--muted);font-size:var(--text-xs);overflow-wrap:anywhere}.failed{color:var(--err)}
  details{min-width:0;border-bottom:1px solid var(--line)}summary{min-height:44px;align-content:center;cursor:pointer;font-size:var(--text-sm)}summary strong{font-weight:600}summary small{margin-left:var(--space-2)}summary:focus-visible{outline:2px solid var(--accent)}
  .fields{display:grid;gap:var(--space-3);padding:var(--space-2) 0 var(--space-4)}label{display:grid;gap:var(--space-1);min-width:0;font-size:var(--text-sm)}label small{margin-left:var(--space-2)}
  input,textarea{box-sizing:border-box;width:100%;min-width:0;font-size:var(--text-sm)}textarea{resize:vertical}.line{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);min-height:40px;font-size:var(--text-sm)}.line small{display:block}
  fieldset{display:grid;gap:var(--space-2);min-width:0;margin:0;padding:0;border:0}legend{padding:0;color:var(--muted);font-size:var(--text-sm)}
  .actions{display:flex;flex-wrap:wrap;justify-content:space-between;gap:var(--space-2)}.actions :global(.ui-btn),.fields :global(.ui-btn){min-height:36px}
</style>
