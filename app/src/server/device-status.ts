import { execFile } from "node:child_process";
import { z } from "zod";

export const DEVICE_STATUS_SETTING_KEY="device-status.v1";
const word=/^[A-Za-z0-9_][A-Za-z0-9._@-]*$/;
/** One command name or path, never options or shell text. */
export const deviceCommandSchema=z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9_~/.][A-Za-z0-9._~/-]*$/);
export const deviceStatusSettingsSchema=z.object({
  enabled:z.boolean(),chip:z.boolean(),
  /** Host alias from an SSH config file; the key and address stay in that file. */
  sshHost:z.string().trim().max(120).regex(word).or(z.literal("")),
  sshConfig:z.string().trim().max(1024).regex(/^\/[^\u0000-\u001f]*$/).or(z.literal("")),
  command:deviceCommandSchema.or(z.literal("")),
  hostId:z.string().max(80).nullable(),
  missingGpu:z.string().trim().max(60)
}).strict();
export type DeviceStatusSettings=z.infer<typeof deviceStatusSettingsSchema>;
export const DEFAULT_DEVICE_STATUS_SETTINGS:DeviceStatusSettings={enabled:false,chip:false,sshHost:"",sshConfig:"",command:"",hostId:null,missingGpu:""};
export function normalizeDeviceStatusSettings(value:unknown):DeviceStatusSettings{const parsed=deviceStatusSettingsSchema.safeParse(value);return parsed.success?parsed.data:{...DEFAULT_DEVICE_STATUS_SETTINGS};}
export const deviceStatusReady=(settings:DeviceStatusSettings)=>settings.enabled&&Boolean(settings.sshHost&&settings.command);

export type DeviceReading={
  name:string;uptimeSec:number|null;
  cpu:{name:string;cores:number|null;ghz:number|null;percent:number|null;temperature:number|null}|null;
  memory:{totalGb:number;usedGb:number;percent:number|null;speed:number|null}|null;
  gpu:{name:string;discrete:boolean;percent:number|null;usedGb:number|null;totalGb:number|null;temperature:number|null}|null;
  drives:Array<{name:string;sizeGb:number;freeGb:number}>;
  network:{downMbps:number|null;upMbps:number|null;links:string[]}|null;
};
const number=(value:unknown)=>typeof value==="number"&&Number.isFinite(value)?value:null;
const percent=(value:unknown)=>{const found=number(value);return found===null?null:Math.max(0,Math.min(100,Math.round(found)));};
const text=(value:unknown,max=80)=>typeof value==="string"?value.replace(/[\u0000-\u001f]/g," ").trim().slice(0,max):"";
const rows=(value:unknown):any[]=>Array.isArray(value)?value.slice(0,16):[];

/** "2.5 Gbps" as a number, so that a counter that jumped cannot show more than the cable carries. */
const linkMbps=(link:string)=>{const found=/^(\d+(?:\.\d+)?) ?([MG])bps$/i.exec(link);return found&&Number(found[1])>0?Number(found[1])*(found[2].toUpperCase()==="G"?1000:1):Infinity;};
/** All cards together; null when none of them has a figure. A counter that was reset can come out negative. */
function networkRate(cards:any[],key:"rx_mbps"|"tx_mbps"){
  const known=cards.flatMap(item=>{const rate=number(item?.[key]);return rate===null||rate<0?[]:[Math.min(rate,linkMbps(text(item.link,20)))];});
  return known.length?known.reduce((sum,rate)=>sum+rate,0):null;
}

/** Keeps what the card shows. Addresses and serial-like fields are not passed on. */
export function parseDeviceReading(raw:string):DeviceReading{
  const value=JSON.parse(raw) as Record<string,any>;if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("Device status is not an object.");
  const gpus=rows(value.gpus).filter(item=>item&&text(item.name)),card=gpus.find(item=>item.likely_integrated!==true)??gpus[0],discrete=Boolean(card&&card.likely_integrated!==true);
  const network=rows(value.network),memory=value.memory,cpu=value.cpu;
  return{
    name:text(value.host)||"PC",uptimeSec:number(value.uptime_sec),
    cpu:cpu?{name:text(cpu.name),cores:number(cpu.cores),ghz:number(cpu.current_mhz)===null?null:Math.round(cpu.current_mhz/100)/10,percent:percent(cpu.usage_pct),temperature:number(cpu.temperature_c)}:null,
    memory:memory&&number(memory.total_gb)?{totalGb:memory.total_gb,usedGb:number(memory.used_gb)??0,percent:percent(memory.usage_pct),speed:number(memory.speed_mts)}:null,
    gpu:card?{name:text(card.name),discrete,percent:percent(card.usage_pct),usedGb:discrete?number(card.mem_dedicated_used_gb):null,totalGb:discrete?number(card.dedicated_gb):null,temperature:number(card.temperature_c)}:null,
    drives:rows(value.drives).flatMap(item=>number(item?.size_gb)&&number(item?.free_gb)!==null&&text(item.drive)?[{name:text(item.drive,20).replace(/:$/,""),sizeGb:item.size_gb,freeGb:item.free_gb}]:[]),
    network:network.length?{downMbps:networkRate(network,"rx_mbps"),upMbps:networkRate(network,"tx_mbps"),links:network.map(item=>text(item?.link,20)).filter(Boolean)}:null
  };
}

export type DeviceSample={at:number;cpu:number|null;memory:number|null;gpu:number|null;down:number|null;up:number|null};
export type DeviceStatus={state:"unknown"|"online"|"offline"|"error";reading:DeviceReading|null;readAt:string|null;checkedAt:string|null;history:DeviceSample[]};
export type DeviceRead=(settings:DeviceStatusSettings)=>Promise<string>;
export const sshArguments=(settings:DeviceStatusSettings,command:string)=>[...(settings.sshConfig?["-F",settings.sshConfig]:[]),"-o","BatchMode=yes","-o","ConnectTimeout=5","--",settings.sshHost,command];
export const readDeviceOverSsh:DeviceRead=settings=>new Promise((resolve,reject)=>{
  execFile("ssh",sshArguments(settings,settings.command),{timeout:20_000,maxBuffer:512*1024,windowsHide:true,encoding:"utf8"},(error,stdout)=>{
    if(!error){resolve(stdout);return;}
    // 255 is ssh itself: nothing answered. Any other code, or a command that
    // never finished, means that the device is there but could not be read.
    reject(Object.assign(new Error("Device status read failed."),{unreachable:error.code===255&&!error.killed}));
  });
});

const HISTORY_MS=5*60_000,RETRY_OFFLINE_MS=30_000;
/** Reads only when somebody is looking, and never twice at once. */
export class DeviceStatusReader{
  private status:DeviceStatus={state:"unknown",reading:null,readAt:null,checkedAt:null,history:[]};
  private running:Promise<void>|null=null;private startedAt=0;private source="";private heldUntil=0;
  constructor(private read:DeviceRead=readDeviceOverSsh,private now:()=>number=Date.now){}
  current(settings:DeviceStatusSettings,maxAgeMs:number){
    const source=[settings.sshHost,settings.sshConfig,settings.command].join("\0");
    if(source!==this.source){this.source=source;this.startedAt=0;this.status={state:"unknown",reading:null,readAt:null,checkedAt:null,history:[]};}
    const wait=this.status.state==="offline"||this.status.state==="error"?Math.max(RETRY_OFFLINE_MS,maxAgeMs):maxAgeMs;
    if(!this.running&&this.now()>=this.heldUntil&&this.now()-this.startedAt>=wait){this.startedAt=this.now();this.running=this.refresh(settings,source).finally(()=>{this.running=null;});}
    return this.status;
  }
  /** A reading that starts now, or one that was already on its way. */
  async latest(settings:DeviceStatusSettings){this.heldUntil=0;this.startedAt=Number.NEGATIVE_INFINITY;this.current(settings,0);await this.settled();return this.status;}
  /** Leaves the device alone for a while; 0 ends that. */
  hold(ms:number){this.heldUntil=ms?this.now()+ms:0;}
  settled(){return this.running??Promise.resolve();}
  private async refresh(settings:DeviceStatusSettings,source:string){
    let next:Partial<DeviceStatus>;
    try{
      const reading=parseDeviceReading(await this.read(settings)),at=this.now();
      next={state:"online",reading,readAt:new Date(at).toISOString(),history:[...this.status.history.filter(item=>at-item.at<=HISTORY_MS),{at,cpu:reading.cpu?.percent??null,memory:reading.memory?.percent??null,gpu:reading.gpu?.percent??null,down:reading.network?.downMbps??null,up:reading.network?.upMbps??null}]};
    }catch(error){next={state:(error as {unreachable?:boolean}).unreachable?"offline":"error"};}
    if(source===this.source)this.status={...this.status,...next,checkedAt:new Date(this.now()).toISOString()};
  }
}
