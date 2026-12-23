import crypto from "node:crypto";
import dgram from "node:dgram";
import { execFile } from "node:child_process";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { deviceCommandSchema, deviceStatusReady, sshArguments, type DeviceStatus, type DeviceStatusSettings } from "./device-status.js";
import { sanitizeSensitiveText } from "./sensitive-data.js";

/** Kept apart from the connection settings: their strict schema would drop the saved PC over an unknown field. */
export const DEVICE_POWER_SETTING_KEY="device-power.v1";
export const devicePowerSettingsSchema=z.object({
  macs:z.array(z.string().regex(/^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/i)).min(1).max(8),
  broadcast:z.string().ip({version:"v4"}),
  port:z.number().int().min(1).max(65535),
  sleepCommand:deviceCommandSchema
}).strict();
export type DevicePowerSettings=z.infer<typeof devicePowerSettingsSchema>;
export function normalizeDevicePowerSettings(value:unknown):DevicePowerSettings|null{const parsed=devicePowerSettingsSchema.safeParse(value);return parsed.success?parsed.data:null;}

export function magicPacket(mac:string){const address=Buffer.from(mac.replaceAll(":",""),"hex");return Buffer.concat([Buffer.alloc(6,0xff),...Array.from({length:16},()=>address)]);}
export async function sendMagicPackets(settings:DevicePowerSettings){
  const socket=dgram.createSocket("udp4");
  try{
    await new Promise<void>((resolve,reject)=>{socket.once("error",reject);socket.bind(0,()=>resolve());});
    socket.setBroadcast(true);
    for(const mac of settings.macs)await new Promise<void>((resolve,reject)=>socket.send(magicPacket(mac),settings.port,settings.broadcast,error=>error?reject(error):resolve()));
  }finally{socket.close();}
}

export type CommandResult={code:number|null;stdout:string};
/** `code` is null when the command never finished here; 255 is ssh itself. */
export const runDeviceCommand=(settings:DeviceStatusSettings,command:string,timeout:number)=>new Promise<CommandResult>(resolve=>{
  execFile("ssh",sshArguments(settings,command),{timeout,maxBuffer:4*1024*1024,windowsHide:true,encoding:"utf8"},(error,stdout)=>resolve({code:!error?0:error.killed||typeof error.code!=="number"?null:error.code,stdout}));
});

export const PROCESS_COMMAND="ps -eo pid=,ppid=,uid=,args=";
/**
 * Names what runs in other SSH sessions of the PC, or returns null when that
 * cannot be told. The PC's own check skips every session of the SSH server that
 * carries the sleep request, so work started over SSH has to be found here.
 */
export function otherSshWork(output:string,statusCommand:string):string[]|null{
  const rows=new Map<number,{parent:number;args:string}>(),children=new Map<number,number[]>();
  for(const line of output.split("\n")){
    const found=/^\s*(\d+)\s+(\d+)\s+\d+\s+(.*?)\s*$/.exec(line);if(!found)continue;
    const pid=Number(found[1]),parent=Number(found[2]);rows.set(pid,{parent,args:found[3]!});children.set(parent,[...(children.get(parent)??[]),pid]);
  }
  const listeners=new Set([...rows].filter(([,row])=>row.args.startsWith("sshd:")&&row.args.includes("[listener]")).map(([pid])=>pid));
  const own=new Set<number>();
  for(const [pid,row] of rows)if(row.args===PROCESS_COMMAND){let at=pid;while(rows.has(at)&&!listeners.has(rows.get(at)!.parent))at=rows.get(at)!.parent;if(rows.has(at))own.add(at);}
  if(!listeners.size||!own.size)return null;
  const work=new Set<string>();
  for(const listener of listeners)for(const session of children.get(listener)??[]){
    if(own.has(session))continue;
    const names:string[]=[],queue=[session];
    for(let pid=queue.pop();pid!==undefined;pid=queue.pop()){queue.push(...children.get(pid)??[]);const args=rows.get(pid)!.args;if(!args.startsWith("sshd:"))names.push(args);}
    // Reading the card's own status is not work.
    if(names.some(args=>args.includes(statusCommand))&&names.every(args=>args.includes(statusCommand)||/^(sleep|cat|rm) /.test(args)))continue;
    // Arguments can hold anything, so only program names leave this function.
    if(!names.length)work.add("ssh");else for(const args of names)work.add(args.split(/\s/,1)[0]!.replace(/^-/,"").split("/").at(-1)!.slice(0,40));
  }
  return[...work];
}

export type PowerCode="awake"|"wakeNoAnswer"|"wakeUnreadable"|"sendFailed"|"accepted"|"dryRun"|"pcRefused"|"noAnswer"|"lost"|"pcError"|"offline"|"unreadable"|"workerUnknown"|"tasks"|"build"|"sshWork"|"sshUnknown"|"failed";
export type PowerRun={id:string;action:"wake"|"sleep";state:"running"|"done"|"refused"|"failed";step:"checking"|"requesting"|"waiting"|null;code:PowerCode|null;detail:string|null;practice:boolean;startedAt:string;finishedAt:string|null};
type Outcome=Pick<PowerRun,"state"|"code">&{detail?:string|null;practice?:boolean};
export type PowerBlocker={code:"workerUnknown"|"tasks"|"build";detail?:string};

/** What the PC's request command printed. Practice mode wins over everything: it never sleeps. */
export function sleepAnswer(result:CommandResult):Outcome{
  const detail=sanitizeSensitiveText(result.stdout.replace(/[\u0000-\u0009\u000b-\u001f]/g," ").trim()).slice(0,2000)||null,practice=/dry[-_ ]?run/i.test(result.stdout),answer=result.stdout.trimStart();
  if(answer.startsWith("REFUSED")||practice&&/REFUSED|BUSY/.test(answer))return{state:"refused",code:"pcRefused",detail,practice};
  if(practice)return/^DRYRUN-OK/.test(answer)?{state:"done",code:"dryRun",detail,practice}:{state:"failed",code:"pcError",detail,practice};
  // The connection may drop right after the answer, because the PC falls asleep.
  if(answer.startsWith("ACCEPTED"))return{state:"done",code:"accepted",detail};
  if(answer.startsWith("TIMEOUT"))return{state:"failed",code:"noAnswer",detail};
  if(result.code===null||result.code===255)return{state:"failed",code:"lost",detail};
  return{state:"failed",code:"pcError",detail:detail??`exit ${result.code}`};
}

export const WAKE_LIMIT_MS=3*60_000;
const WAKE_EVERY_MS=5_000,COOLDOWN_MS=5_000,KEEP_RESULT_MS=3*60_000,FALL_ASLEEP_MS=60_000,REQUEST_LIMIT_MS=210_000;
type Dependencies={
  settings:()=>DevicePowerSettings|null;device:()=>DeviceStatusSettings;
  reader:{latest(settings:DeviceStatusSettings):Promise<DeviceStatus>;settled():Promise<void>;hold(ms:number):void};
  /** When the PC's Worker was last heard, as a time in milliseconds. */
  workerSeen:()=>Promise<number|null>;
  blocker:()=>Promise<PowerBlocker|null>;
  finished?:(run:PowerRun)=>void;
  send?:typeof sendMagicPackets;command?:typeof runDeviceCommand;now?:()=>number;wait?:(ms:number)=>Promise<void>;
};
/** One request to the PC at a time, followed on the server so that a closed page changes nothing. */
export class DevicePower{
  private run:PowerRun|null=null;private work:Promise<void>=Promise.resolve();
  private now:()=>number;private wait:(ms:number)=>Promise<void>;
  constructor(private use:Dependencies){this.now=use.now??Date.now;this.wait=use.wait??(ms=>new Promise(resolve=>{setTimeout(resolve,ms).unref?.();}));}
  view(){
    const ready=Boolean(this.use.settings())&&deviceStatusReady(this.use.device()),run=this.run,old=run?.finishedAt&&this.now()-Date.parse(run.finishedAt)>KEEP_RESULT_MS;
    return{ready,run:old?null:run};
  }
  settled(){return this.work;}
  start(action:PowerRun["action"]):PowerRun{
    const settings=this.use.settings(),device=this.use.device();
    if(!settings||!deviceStatusReady(device))throw Object.assign(new Error("Power control of the PC is not set up."),{statusCode:409,code:"DEVICE_POWER_UNCONFIGURED"});
    if(this.run&&(!this.run.finishedAt||this.now()-Date.parse(this.run.finishedAt)<COOLDOWN_MS))throw Object.assign(new Error("A power request for the PC is still running or has just finished."),{statusCode:409,code:"DEVICE_POWER_BUSY"});
    const run:PowerRun=this.run={id:crypto.randomUUID(),action,state:"running",step:action==="wake"?"waiting":"checking",code:null,detail:null,practice:false,startedAt:new Date(this.now()).toISOString(),finishedAt:null};
    this.work=(action==="wake"?this.wake(settings,device):this.sleep(settings,device))
      .catch(():Outcome=>({state:"failed",code:"failed"}))
      .then(outcome=>{this.run={...this.run!,detail:null,practice:false,...outcome,step:null,finishedAt:new Date(this.now()).toISOString()};this.use.finished?.(this.run);});
    return run;
  }
  private async wake(settings:DevicePowerSettings,device:DeviceStatusSettings):Promise<Outcome>{
    const started=this.now(),deadline=started+WAKE_LIMIT_MS;let state:DeviceStatus["state"]="unknown",sent=false,reason="";
    while(this.now()<deadline){
      const round=this.now();
      try{await(this.use.send??sendMagicPackets)(settings);sent=true;}catch(error){reason=String((error as NodeJS.ErrnoException)?.code??"send");}
      const status=await Promise.race([this.use.reader.latest(device),this.wait(deadline-this.now()).then(()=>null)]);
      if(status)state=status.state;
      if(state==="online"||(await this.use.workerSeen().catch(()=>null)??0)>started)return{state:"done",code:"awake"};
      if(!sent)return{state:"failed",code:"sendFailed",detail:reason};
      await this.wait(Math.max(0,Math.min(WAKE_EVERY_MS-(this.now()-round),deadline-this.now())));
    }
    return{state:"failed",code:state==="error"?"wakeUnreadable":"wakeNoAnswer"};
  }
  private async sleep(settings:DevicePowerSettings,device:DeviceStatusSettings):Promise<Outcome>{
    const refuse=(code:PowerCode,detail?:string):Outcome=>({state:"refused",code,detail:detail??null}),command=this.use.command??runDeviceCommand;
    const status=await this.use.reader.latest(device);
    if(status.state!=="online")return refuse(status.state==="offline"?"offline":"unreadable");
    const first=await this.use.blocker();if(first)return refuse(first.code,first.detail);
    // The PC counts any other SSH session as work, and that includes ours.
    this.use.reader.hold(REQUEST_LIMIT_MS+FALL_ASLEEP_MS);
    let fallingAsleep=false;
    try{
      await this.use.reader.settled();
      const processes=await command(device,PROCESS_COMMAND,15_000),others=processes.code===0?otherSshWork(processes.stdout,device.command):null;
      if(!others)return refuse("sshUnknown");
      if(others.length)return refuse("sshWork",others.slice(0,6).join(", "));
      const last=await this.use.blocker();if(last)return refuse(last.code,last.detail);
      this.run={...this.run!,step:"requesting"};
      const outcome=sleepAnswer(await command(device,settings.sleepCommand,REQUEST_LIMIT_MS));
      fallingAsleep=outcome.code==="accepted"||outcome.code==="lost";
      return outcome;
    }finally{this.use.reader.hold(fallingAsleep?FALL_ASLEEP_MS:0);}
  }
}

type RouteOptions={power:DevicePower;idempotent:(request:FastifyRequest,action:string,body:unknown,run:()=>Promise<unknown>)=>Promise<unknown>;audit:(request:FastifyRequest,action:string)=>Promise<void>};
/** The requests carry no address and no command: both come from the saved settings. */
export function registerDevicePowerRoutes(app:FastifyInstance,{power,idempotent,audit}:RouteOptions){
  const route=(action:PowerRun["action"],schema:z.ZodTypeAny)=>app.post(`/api/device-power/${action}`,{config:{rateLimit:{max:6,timeWindow:"1 minute"}}},async request=>{
    const body=schema.parse(request.body??{});
    return idempotent(request,`device-power-${action}`,body,async()=>{const run=power.start(action);await audit(request,`device-power-${action}`);return{run};});
  });
  route("wake",z.object({}).strict());
  route("sleep",z.object({confirm:z.literal(true)}).strict());
}
