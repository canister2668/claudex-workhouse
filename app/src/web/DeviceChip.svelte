<script lang="ts">
  // The server and the PC on a small pill that sits on the middle of the header's lower
  // edge. It takes no row and no width from the agents, and ends above a session's title.
  import {onMount,tick} from "svelte";
  import {HardDrive,Monitor,Server} from "@lucide/svelte";
  import {builds,buildName,stageText} from "./builds";
  import {device,driveLow,server,sizeText,watchDevice,watchServer} from "./device-status";
  import DeviceCard from "./DeviceCard.svelte";
  import {t} from "./i18n";
  type Props={serverName?:string;onopen?:(taskId:string)=>void};
  let {serverName="",onopen}:Props=$props();
  let open=$state(false),trigger=$state<HTMLButtonElement|null>(null),panel=$state<HTMLElement|null>(null);
  onMount(()=>{const stops=[watchDevice(30),watchServer(30)];return()=>stops.forEach(stop=>stop());});
  const showServer=$derived(Boolean($server?.chip)),showDevice=$derived(Boolean($device?.enabled&&$device.chip));
  const own=$derived(showServer&&$server?.status?.state==="online"?$server.status.reading:null),low=$derived(Boolean(own?.drives.some(driveLow)));
  const status=$derived($device?.status??null),online=$derived(status?.state==="online");
  const job=$derived(Object.values($builds).find(row=>row.status==="running"&&showDevice&&row.onDevice)??null);
  const name=$derived(status?.reading?.name??$t("device.name"));
  const usage=$derived(own?[own.cpu?.percent!=null&&`CPU ${own.cpu.percent}%`,own.memory?.percent!=null&&`RAM ${own.memory.percent}%`].filter(Boolean).join(" · "):"");
  const drive=$derived(own?.drives.find(driveLow)??own?.drives[0]??null);
  const label=$derived([showServer&&(serverName||$t("server.name")),usage,low&&$t("device.drivesLow",{count:own?.drives.filter(driveLow).length??0}),showDevice&&name,showDevice&&$t(online?"device.on":status?.state==="offline"?"device.offline":status?.state==="error"?"device.unreadable":"device.reading"),job?`${buildName(job,$t)} ${stageText(job,$t)}${job.percent===null?"":` ${job.percent}%`}`:""].filter(Boolean).join(", "));
  async function toggle(){open=!open;if(open){await tick();panel?.focus();}}
  function close(focus=true){open=false;if(focus)trigger?.focus();}
  const openTask=(id:string)=>{close(false);onopen?.(id);};
  const outside=(event:PointerEvent)=>{const target=event.target as Node;if(open&&!panel?.contains(target)&&!trigger?.contains(target))close(false);};
</script>

<svelte:window onpointerdown={outside} onkeydown={(event)=>{if(open&&event.key==="Escape"){event.preventDefault();close();}}}/>

<div class="device-chip-wrap">
  <button type="button" class="device-chip" class:open bind:this={trigger} aria-haspopup="dialog" aria-expanded={open} aria-label={label} title={label} onclick={toggle}>
    {#if showServer}
      <span class="device-chip-part">
        <Server size={13}/><i class="device-chip-dot" class:online={Boolean(own)}></i>
        {#if own?.cpu?.percent!=null}<span><small>CPU</small> <b>{own.cpu.percent}%</b></span>{/if}
        {#if own?.memory?.percent!=null}<span><small>RAM</small> <b>{own.memory.percent}%</b></span>{/if}
        {#if drive}<span class="device-chip-drive" class:low={driveLow(drive)}><HardDrive size={12}/> <b>{sizeText(drive.freeGb)}</b></span>{/if}
      </span>
    {/if}
    {#if showDevice}
      <span class="device-chip-part">
        <Monitor size={13}/><i class="device-chip-dot" class:online></i>
        {#if job}<span class="device-chip-track" class:busy={job.percent===null}><i style={job.percent===null?undefined:`width:${job.percent}%`}></i></span>{#if job.percent!==null}<b>{job.percent}%</b>{/if}
        {:else if !showServer&&online&&status?.reading?.cpu?.percent!=null}<span><small>CPU</small> <b>{status.reading.cpu.percent}%</b></span>{/if}
      </span>
    {/if}
  </button>
  {#if open}
    <div class="device-chip-panel" role="dialog" tabindex="-1" aria-label={$t(showServer?"server.panel":"device.title")} bind:this={panel}>
      {#if showServer}<DeviceCard compact own name={serverName} onopen={openTask}/>{/if}
      {#if showDevice}<DeviceCard compact onopen={openTask}/>{/if}
    </div>
  {/if}
</div>

<style>
  .device-chip-wrap{position:absolute;z-index:1;top:calc(100% - 9px);left:50%;transform:translateX(-50%)}
  .device-chip{display:flex;align-items:center;gap:var(--space-2);height:24px;padding:0 var(--space-3);border:1px solid var(--line);border-radius:var(--radius-pill);background:var(--side);color:var(--text);font:inherit;font-size:var(--text-xs);line-height:1;white-space:nowrap;cursor:pointer}
  .device-chip:is(:hover,.open){background:var(--surface-3)}.device-chip:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
  .device-chip-part{display:flex;align-items:center;gap:var(--space-2)}.device-chip-part>:global(svg){flex:none;color:var(--muted)}
  .device-chip-part+.device-chip-part{padding-left:var(--space-2);border-left:1px solid var(--line)}
  .device-chip-dot{flex:none;width:6px;height:6px;margin-left:-4px;border-radius:50%;background:var(--muted)}.device-chip-dot.online{background:var(--ok)}
  .device-chip b{font-weight:600;font-variant-numeric:tabular-nums}.device-chip small{color:var(--muted);font-size:inherit}
  .device-chip-drive{display:flex;align-items:center;gap:3px}.device-chip-drive>:global(svg){color:var(--muted)}.device-chip-drive.low,.device-chip-drive.low>:global(svg){color:var(--warn)}
  .device-chip-track{display:block;width:36px;height:4px;overflow:hidden;border-radius:var(--radius-pill);background:color-mix(in srgb,var(--muted) 26%,transparent)}.device-chip-track i{display:block;height:100%;border-radius:inherit;background:var(--accent)}.device-chip-track.busy i{width:100%;opacity:.45}
  .device-chip-panel{position:absolute;z-index:48;top:calc(100% + 8px);left:50%;transform:translateX(-50%);width:min(400px,calc(100vw - 24px));max-height:calc(var(--viewport-height,100dvh) - var(--topbar-height) - 48px);overflow:auto;padding:var(--space-4);border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--surface);box-shadow:var(--shadow-lg);outline:none;white-space:normal}
  .device-chip-panel>:global(.device-card+.device-card){margin-top:var(--space-4);padding-top:var(--space-4);border-top:1px solid var(--line)}
  /* A phone has no room for a build beside every figure: the free space goes unless it is low. */
  @media(max-width:760px){.device-chip-part:has(+.device-chip-part .device-chip-track) .device-chip-drive:not(.low),.device-chip-part+.device-chip-part .device-chip-track{display:none}}
</style>
