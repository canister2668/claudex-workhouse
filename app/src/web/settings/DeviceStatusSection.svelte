<script lang="ts">
  // Saved as soon as a switch moves: the header changes in front of the user.
  import {onMount} from "svelte";
  import {uuid} from "../uuid";
  import {t} from "../i18n";
  import {loadDevice,loadServer,type DeviceStatusSettings,type ServerStatusSettings} from "../device-status";
  import SettingRow from "../ui/SettingRow.svelte";
  import Switch from "../ui/Switch.svelte";
  import Button from "../ui/Button.svelte";
  import SettingsSection from "./SettingsSection.svelte";
  type Props={api:(path:string,options?:any)=>Promise<any>;hosts:Array<{id:string;displayName:string;type:string}>};
  let {api,hosts}:Props=$props();
  const empty:DeviceStatusSettings={enabled:false,chip:false,sshHost:"",sshConfig:"",command:"",hostId:null,missingGpu:""};
  let saved=$state<DeviceStatusSettings>(empty),draft=$state<DeviceStatusSettings>({...empty}),ready=$state(false),saving=$state(false),failed=$state("");
  const linked=$derived(Boolean(saved.sshHost&&saved.command)),changed=$derived(JSON.stringify(saved)!==JSON.stringify(draft));
  onMount(async()=>{try{const data=await api("/api/system-settings/device-status");if(data?.settings)saved=data.settings;draft={...saved};ready=true;}catch(error){failed=error instanceof Error?error.message:String(error);}});
  async function save(next:DeviceStatusSettings){
    if(saving)return;saving=true;failed="";
    try{const data=await api("/api/system-settings/device-status",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(next)});saved=data.settings;draft={...saved};void loadDevice(api);}
    catch(error){failed=error instanceof Error?error.message:String(error);draft={...draft,enabled:saved.enabled,chip:saved.chip};}finally{saving=false;}
  }
  let own=$state<ServerStatusSettings>({card:false,chip:false}),ownReady=$state(false);
  onMount(async()=>{try{const data=await api("/api/system-settings/server-status");if(data?.settings){own=data.settings;ownReady=true;}}catch(error){failed=error instanceof Error?error.message:String(error);}});
  async function saveOwn(change:Partial<ServerStatusSettings>){
    if(saving)return;saving=true;failed="";
    try{const data=await api("/api/system-settings/server-status",{method:"PUT",headers:{"Idempotency-Key":uuid()},body:JSON.stringify({...own,...change})});own=data.settings;void loadServer(api);}
    catch(error){failed=error instanceof Error?error.message:String(error);own={...own};}finally{saving=false;}
  }
  const toggle=(change:Partial<DeviceStatusSettings>)=>save({...saved,...change});
</script>

<SettingsSection title={$t("server.title")}>
  <SettingRow label={$t("server.showCard")} help={$t("server.showCardBody")}><Switch checked={own.card} disabled={!ownReady||saving} label={$t("server.showCard")} onchange={(value)=>saveOwn({card:value})}/></SettingRow>
  <SettingRow label={$t("server.showChip")} help={$t("server.showChipBody")}><Switch checked={own.chip} disabled={!ownReady||saving} label={$t("server.showChip")} onchange={(value)=>saveOwn({chip:value})}/></SettingRow>
</SettingsSection>
<SettingsSection title={$t("device.title")}>
  <SettingRow label={$t("device.showCard")} help={$t(linked?"device.showCardBody":"device.connectFirst")}><Switch checked={saved.enabled} disabled={!ready||saving||!linked} label={$t("device.showCard")} onchange={(value)=>toggle({enabled:value})}/></SettingRow>
  <SettingRow label={$t("device.showChip")} help={$t("device.showChipBody")}><Switch checked={saved.chip} disabled={!ready||saving||!linked||!saved.enabled} label={$t("device.showChip")} onchange={(value)=>toggle({chip:value})}/></SettingRow>
  <details class="device-connection" open={ready&&!linked}>
    <summary>{$t("device.connection")}</summary>
    <form onsubmit={(event)=>{event.preventDefault();void save({...draft,enabled:linked?draft.enabled:true});}}>
      <label>{$t("device.sshHost")}<input bind:value={draft.sshHost} autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="120" required/></label>
      <label>{$t("device.command")}<input bind:value={draft.command} autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="200" required/><small>{$t("device.commandBody")}</small></label>
      <label>{$t("device.sshConfig")}<input bind:value={draft.sshConfig} autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="1024"/><small>{$t("device.sshConfigBody")}</small></label>
      <label>{$t("device.host")}<select bind:value={draft.hostId}><option value={null}>{$t("device.hostAuto")}</option>{#each hosts.filter(item=>item.type==="worker") as host (host.id)}<option value={host.id}>{host.displayName}</option>{/each}</select><small>{$t("device.hostBody")}</small></label>
      <label>{$t("device.missingGpu")}<input bind:value={draft.missingGpu} maxlength="60"/><small>{$t("device.missingGpuBody")}</small></label>
      <Button type="submit" disabled={!ready||saving||!changed}>{$t(saving?"common.saving":"common.save")}</Button>
    </form>
  </details>
  {#if failed}<p class="device-error" role="alert">{failed}</p>{/if}
</SettingsSection>

<style>
  .device-connection{padding:var(--space-2) 0}.device-connection>summary{min-height:36px;display:flex;align-items:center;color:var(--muted);font-size:var(--text-sm);cursor:pointer}
  form{display:grid;gap:var(--space-3);padding-top:var(--space-2)}label{display:grid;gap:var(--space-1);font-size:var(--text-sm)}
  input,select{width:100%;min-height:40px}small{color:var(--muted);font-size:var(--text-xs)}.device-error{color:var(--err);font-size:var(--text-sm)}
</style>
