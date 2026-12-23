import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {z} from "zod";
import {DEFAULT_DEVICE_STATUS_SETTINGS,DeviceStatusReader,type DeviceStatus} from "./device-status.js";

export const SERVER_STATUS_SETTING_KEY="server-status.v1";
export const serverStatusSettingsSchema=z.object({card:z.boolean(),chip:z.boolean()}).strict();
export type ServerStatusSettings=z.infer<typeof serverStatusSettingsSchema>;
export const DEFAULT_SERVER_STATUS_SETTINGS:ServerStatusSettings={card:true,chip:false};
export function normalizeServerStatusSettings(value:unknown):ServerStatusSettings{const parsed=serverStatusSettingsSchema.safeParse(value);return parsed.success?parsed.data:{...DEFAULT_SERVER_STATUS_SETTINGS};}

type Times={busy:number;total:number};
const GB=1024**3,SAMPLE_MS=500,STALE_MS=60_000;
/** Time spent waiting for a disk is idle time here, as in the usual CPU figure. */
export function cpuTimes(cpus:Array<{times:os.CpuInfo["times"]}>):Times{
  let busy=0,total=0;
  for(const {times} of cpus){const active=times.user+times.nice+times.sys+times.irq;busy+=active;total+=active+times.idle;}
  return{busy,total};
}
export const cpuPercent=(from:Times,to:Times)=>to.total>from.total?Math.max(0,Math.min(100,(to.busy-from.busy)/(to.total-from.total)*100)):null;
/** Memory that caches would give back counts as free. */
export function availableMemory(meminfo:string|null,free:number){const found=/^MemAvailable:\s+(\d+) kB$/m.exec(meminfo??"");return found?Number(found[1])*1024:free;}
/** The volume that holds a folder, by the last part of its mount point. */
export function volumeName(directory:string,mountinfo:string|null,windows=process.platform==="win32"){
  if(windows)return path.win32.parse(directory).root.replace(/[:\\]+$/,"")||"C";
  let mount="/";
  for(const line of (mountinfo??"").split("\n")){
    const point=(line.split(" ")[4]??"").replace(/\\([0-7]{3})/g,(_match,code)=>String.fromCharCode(parseInt(code,8)));
    if(point.length>mount.length&&(directory===point||directory.startsWith(`${point}/`)))mount=point;
  }
  return mount==="/"?"/":path.posix.basename(mount);
}
type Card={rx:number;tx:number;link:string};
type Traffic={at:number;cards:Map<string,Card>};
const linkText=(mbps:number)=>mbps>=1000?`${mbps/1000} Gbps`:`${mbps} Mbps`;
/** Counters of the real network cards. Docker, bonds, bridges, VLANs and loopback are virtual devices that
 *  only pass on what a real card has counted already. Null where the system does not tell. */
export async function readTraffic(root="/"):Promise<Traffic|null>{
  const classes=path.join(root,"sys/class/net"),counters=await readText(path.join(root,"proc/net/dev")),at=performance.now();if(!counters)return null;
  const cards=new Map<string,Card>();
  for(const line of counters.split("\n")){
    const [,name,numbers]=/^\s*([^\s:]+):\s*(.+)$/.exec(line)??[];if(!name||/^(?:lo|veth.*)$/.test(name))continue;
    const device=await fs.promises.readlink(path.join(classes,name)).catch(()=>null);if(!device||device.includes("/devices/virtual/"))continue;
    const fields=numbers.trim().split(/\s+/).map(Number),speed=Number((await readText(path.join(classes,name,"speed")))?.trim());
    if(Number.isFinite(fields[0])&&Number.isFinite(fields[8]))cards.set(name,{rx:fields[0],tx:fields[8],link:speed>0&&speed<1e6?linkText(speed):""});
  }
  return cards.size?{at,cards}:null;
}
/** The rate of every card that both samples have. A counter that went back was reset, and says nothing this time. */
export function trafficRates(from:Traffic|null,to:Traffic|null){
  const seconds=from&&to?(to.at-from.at)/1000:0;
  return[...to?.cards??[]].map(([name,card])=>{
    const before=from?.cards.get(name),known=before&&seconds>0&&card.rx>=before.rx&&card.tx>=before.tx,rate=(bytes:number)=>bytes*8/1e6/seconds;
    return{link:card.link,rx_mbps:known?rate(card.rx-before.rx):null,tx_mbps:known?rate(card.tx-before.tx):null};
  });
}
const readText=(file:string)=>fs.promises.readFile(file,"utf8").catch(()=>null);
const wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));

/** Reads this computer without starting a process. */
export class ServerStatusReader{
  private last:{at:number;times:Times;traffic:Traffic|null}|null=null;
  private reader=new DeviceStatusReader(()=>this.read());
  constructor(private directory:string){}
  current(maxAgeMs:number):DeviceStatus{return this.reader.current(DEFAULT_DEVICE_STATUS_SETTINGS,maxAgeMs);}
  settled(){return this.reader.settled();}
  private async read(){
    // A figure needs two samples; an old first one would describe the past.
    if(!this.last||Date.now()-this.last.at>STALE_MS){this.last={at:Date.now(),times:cpuTimes(os.cpus()),traffic:await readTraffic()};await wait(SAMPLE_MS);}
    const directory=await fs.promises.realpath(this.directory),[meminfo,mountinfo,volume,traffic]=await Promise.all([readText("/proc/meminfo"),readText("/proc/self/mountinfo"),fs.promises.statfs(directory),readTraffic()]);
    const cpus=os.cpus(),times=cpuTimes(cpus),usage=cpuPercent(this.last.times,times),network=trafficRates(this.last.traffic,traffic);this.last={at:Date.now(),times,traffic};
    const total=os.totalmem(),used=total-availableMemory(meminfo,os.freemem());
    return JSON.stringify({
      host:"Server",uptime_sec:Math.round(os.uptime()),
      cpu:{name:cpus[0]?.model??"",cores:cpus.length||null,usage_pct:usage},
      memory:{total_gb:total/GB,used_gb:used/GB,usage_pct:used/total*100},
      drives:[{drive:volumeName(directory,mountinfo),size_gb:volume.blocks*volume.bsize/GB,free_gb:volume.bavail*volume.bsize/GB}],
      network
    });
  }
}
