<script lang="ts">
  // The PC, or the computer Workhouse runs on, at a glance. A value the device does not report has no cell.
  import {onMount} from "svelte";
  import {ArrowDown,ArrowUp} from "@lucide/svelte";
  import {builds,buildName,durationText,elapsedMs,stageText} from "./builds";
  import {cpuName,device,driveLow,gpuName,networkLayers,server,sizeText,sparkPoints,speedText,watchDevice,watchServer} from "./device-status";
  import DevicePower from "./DevicePower.svelte";
  import {t} from "./i18n";
  type Props={compact?:boolean;own?:boolean;name?:string;detail?:string;onopen?:(taskId:string)=>void};
  let {compact=false,own=false,name="",detail="",onopen}:Props=$props();
  let now=$state(Date.now());
  onMount(()=>{const stop=(own?watchServer:watchDevice)(5),timer=setInterval(()=>now=Date.now(),1000);return()=>{stop();clearInterval(timer);};});
  const status=$derived((own?$server:$device)?.status??null),reading=$derived(status?.reading??null),online=$derived(status?.state==="online");
  const jobs=$derived(Object.values($builds).filter(row=>row.status==="running"&&(own?!row.onDevice&&(row.hostId??"local")==="local":row.onDevice)));
  const join=(...parts:Array<string|null|undefined|false>)=>parts.filter(Boolean).join(" · ");
  const clock=(value:string|null)=>value?new Date(value).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}):"";
  const age=$derived(status?.readAt?Math.max(0,Math.round((now-Date.parse(status.readAt))/1000)):null);
  function uptime(seconds:number){const days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600),minutes=Math.floor(seconds%3600/60);return days?$t("device.upDays",{days,hours}):hours?$t("device.upHours",{hours,minutes}):$t("device.upMinutes",{minutes});}
  const note=$derived(!status||status.state==="unknown"?$t("device.reading"):status.state==="offline"?join($t("device.offline"),status.readAt&&$t("device.lastSeen",{time:clock(status.readAt)})):status.state==="error"?$t("device.unreadable"):join($t("device.on"),reading?.uptimeSec!=null&&uptime(reading.uptimeSec),age!==null&&(age<10?$t("device.justRead"):$t("device.readAgo",{count:age})),detail));
  const metrics=$derived(!online||!reading?[]:[
    reading.cpu&&reading.cpu.percent!==null?{key:"cpu" as const,name:"CPU",value:reading.cpu.percent,note:join(cpuName(reading.cpu.name),reading.cpu.cores!==null&&$t("device.cores",{count:reading.cpu.cores}),reading.cpu.ghz!==null&&`${reading.cpu.ghz} GHz`,reading.cpu.temperature!==null&&`${reading.cpu.temperature}°C`),missing:""}:null,
    reading.memory&&reading.memory.percent!==null?{key:"memory" as const,name:"RAM",value:reading.memory.percent,note:join(`${Math.round(reading.memory.usedGb)} / ${Math.round(reading.memory.totalGb)} GB`,reading.memory.speed!==null&&`${reading.memory.speed} MT/s`),missing:""}:null,
    reading.gpu&&reading.gpu.percent!==null?{key:"gpu" as const,name:"GPU",value:reading.gpu.percent,note:join(reading.gpu.discrete?gpuName(reading.gpu.name):$t("device.integrated",{name:gpuName(reading.gpu.name)}),reading.gpu.usedGb!==null&&reading.gpu.totalGb!==null&&`${reading.gpu.usedGb} / ${reading.gpu.totalGb} GB`,reading.gpu.temperature!==null&&`${reading.gpu.temperature}°C`),missing:reading.gpu.discrete?"":$device?.missingGpu??""}:null
  ].filter(item=>item!==null));
  const drives=$derived(online?reading?.drives??[]:[]),low=$derived(drives.filter(driveLow).length);
  // Also without a reading, as "-": the row does not come and go with the PC.
  const network=$derived(online?reading?.network??null:null);
  const traffic=$derived([{key:"down" as const,name:$t("device.down"),speed:speedText(network?.downMbps)},{key:"up" as const,name:$t("device.up"),speed:speedText(network?.upMbps)}]);
  const links=$derived.by(()=>{const count=new Map<string,number>();for(const link of network?.links??[])count.set(link,(count.get(link)??0)+1);return[...count].map(([link,times])=>times>1?`${link} × ${times}`:link).join(", ");});
</script>

{#snippet driveList()}
  <div class="device-drives" class:single={drives.length===1}>
    {#each drives as drive (drive.name)}
      <div class:low={driveLow(drive)}><b>{drive.name}</b><span class="device-track"><i style={`width:${Math.round((1-drive.freeGb/drive.sizeGb)*100)}%`}></i></span><small>{own?$t("device.freeOf",{free:sizeText(drive.freeGb),size:sizeText(drive.sizeGb)}):$t("device.free",{size:sizeText(drive.freeGb)})}</small></div>
    {/each}
  </div>
{/snippet}

<section class="device-card" class:compact aria-label={$t(own?"server.title":"device.title")}>
  <header><i class="device-dot" class:online aria-hidden="true"></i><span><strong>{own?name||$t("server.name"):reading?.name??$t("device.name")}</strong><small>{note}</small></span></header>
  {#if status?.state==="offline"}<p>{$t("device.offlineBody")}</p>{/if}
  {#if status}
    <div class="device-metrics">
      {#each metrics as item (item.key)}
        {@const points=sparkPoints(status?.history??[],item.key)}
        <div class="device-metric">
          <span class="device-value"><span>{item.name}</span><b>{item.value}<small>%</small></b></span>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{#if points}<polygon points={`0,100 ${points} 100,100`}/><polyline {points}/>{/if}</svg>
          <small>{item.note}{#if item.missing}{" · "}<span class="device-missing">{item.missing} 🪦</span>{/if}</small>
        </div>
      {/each}
      <div class="device-network" role="group" aria-label={$t("device.network")}>
        {#each traffic as item (item.key)}
          {@const [value,unit]=item.speed.split(" ")}
          <div class="device-traffic" role="img" aria-label={`${item.name} ${item.speed}`} title={item.name}>
            <span class="device-value"><span>{#if item.key==="down"}<ArrowDown size={13}/>{:else}<ArrowUp size={13}/>{/if}</span><b>{value}{#if unit}<small>{unit}</small>{/if}</b></span>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{#each online?networkLayers(status.history,item.key):[] as pieces,layer (layer)}<g class={layer?`over over-${(layer-1)%4}`:""}>{#each pieces as piece,index (index)}<polygon points={piece.area}/><polyline points={piece.line}/>{/each}</g>{/each}</svg>
          </div>
        {/each}
        <small>{join($t("device.network"),links)}</small>
      </div>
    </div>
  {/if}
  {#if jobs.length}
    <div class="device-jobs">
      <h4>{$t("device.jobs")}</h4>
      {#each jobs as row (row.taskId)}
        <button type="button" onclick={()=>onopen?.(row.taskId)}>
          <span><b>{buildName(row,$t)}</b>{#if row.percent!==null}<b>{row.percent}%</b>{/if}</span>
          {#if row.percent!==null}<span class="device-track accent"><i style={`width:${row.percent}%`}></i></span>{/if}
          <small>{join(stageText(row,$t),durationText(elapsedMs(row,now),$t))}</small>
        </button>
      {/each}
    </div>
  {/if}
  {#if drives.length}
    {#if compact&&!own}<details open={low===0&&drives.length<=2}><summary>{$t("device.drives")}{#if low}{" · "}<span class="device-low">{$t("device.drivesLow",{count:low})}</span>{/if}</summary>{@render driveList()}</details>
    {:else}{@render driveList()}{/if}
  {/if}
  {#if !own}<footer>
    <DevicePower {online}/>
  </footer>{/if}
</section>

<style>
  .device-card{display:grid;gap:var(--space-3);min-width:0;padding:var(--space-4);border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--surface);color:var(--text);font-size:var(--text-sm)}
  .device-card.compact{padding:0;border:0;border-radius:0;background:transparent}
  .device-card small,.device-card p,.device-card h4,.device-card summary{margin:0;color:var(--muted);font-size:var(--text-xs);font-weight:400;line-height:1.45}
  header{display:flex;align-items:center;gap:var(--space-3);min-width:0}header span{display:grid;min-width:0}header strong{font-size:var(--text-md);font-weight:600}
  .device-dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--muted)}.device-dot.online{background:var(--ok)}
  .device-metrics{display:grid;gap:var(--space-2)}
  .device-metric{min-width:0;display:grid;grid-template-columns:82px minmax(48px,.6fr) minmax(0,1fr);align-items:center;gap:var(--space-3)}.device-metric>small{overflow-wrap:anywhere}
  .device-value{display:flex;align-items:baseline;justify-content:space-between;color:var(--muted)}.device-value b{color:var(--text);font-size:var(--text-lg);font-weight:600;font-variant-numeric:tabular-nums}
  svg{display:block}.device-metric>svg{width:100%;height:24px;overflow:hidden}
  polygon{fill:var(--accent-soft)}polyline{fill:none;stroke:var(--accent);stroke-width:1.5;vector-effect:non-scaling-stroke}
  .device-missing{white-space:nowrap}
  .device-network{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px var(--space-3);min-width:0}.device-network>small{grid-column:1/-1}
  .device-traffic{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:var(--space-3);min-width:0}.device-traffic>svg{width:100%;height:24px;overflow:hidden}
  .device-traffic .device-value{min-width:82px;gap:4px;white-space:nowrap}.device-traffic .device-value>span{align-self:center;display:flex}.device-traffic b small{margin-left:3px}
  /* Speed beyond 1 Gbps. Neighbouring layers stay apart for colour-blind eyes, on dark and on light. */
  .over polygon{fill:color-mix(in srgb,var(--layer) 45%,var(--surface))}.over polyline{stroke:var(--layer)}
  .over-0{--layer:#3a86f0}.over-1{--layer:#de6a2e}.over-2{--layer:#9a6cec}.over-3{--layer:#d64c90}
  :global(:root[data-palette="ocean"]) .over-0{--layer:#2e9e5f}
  @container device (max-width:290px){.device-traffic{grid-template-columns:minmax(0,1fr);gap:4px}}
  @container device (min-width:480px){
    .device-metrics{display:flex;flex-wrap:wrap;gap:var(--space-4)}
    .device-metric{flex:1 1 130px;grid-template-columns:minmax(0,1fr);align-content:start;gap:4px}.device-metric>svg{height:30px}
    .device-network{flex:1 0 100%;column-gap:var(--space-4)}.device-traffic>svg{height:30px}
  }
  .device-jobs{display:grid;gap:var(--space-2)}
  .device-jobs button{display:grid;gap:5px;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:0;border-radius:var(--radius-md);background:var(--surface-2);color:var(--text);font:inherit;text-align:left;cursor:pointer}
  .device-jobs button:hover{background:var(--surface-3)}.device-jobs button:focus-visible{outline:2px solid var(--accent)}
  .device-jobs button>span:first-child{display:flex;justify-content:space-between;gap:var(--space-2)}.device-jobs b{font-weight:600}
  .device-track{display:block;height:4px;overflow:hidden;border-radius:var(--radius-pill);background:var(--surface-3)}.device-track i{display:block;height:100%;border-radius:inherit;background:var(--muted)}.device-track.accent i{background:var(--accent)}
  .device-drives{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-2) var(--space-4)}
  .device-drives.single{grid-template-columns:minmax(0,1fr)}.device-drives>div{display:grid;grid-template-columns:auto minmax(20px,1fr) auto;align-items:center;gap:var(--space-2)}.device-drives b{min-width:1em;font-size:var(--text-xs);font-weight:600}.device-drives small{white-space:nowrap}
  .low .device-track i{background:var(--warn)}.low small,.device-low{color:var(--warn)}
  summary{min-height:36px;display:flex;align-items:center;gap:4px;cursor:pointer}summary::before{content:"▸";margin-right:4px}details[open] summary::before{content:"▾"}
  footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--space-2) var(--space-3);padding-top:var(--space-3);border-top:1px solid var(--line)}
</style>
