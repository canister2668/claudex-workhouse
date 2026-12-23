import {readonly,writable} from "svelte/store";
import {startPolling,type Poller} from "./polling";
import {uuid} from "./uuid";

export type DeviceSample={at:number;cpu:number|null;memory:number|null;gpu:number|null;down?:number|null;up?:number|null};
export type DeviceReading={
  name:string;uptimeSec:number|null;
  cpu:{name:string;cores:number|null;ghz:number|null;percent:number|null;temperature:number|null}|null;
  memory:{totalGb:number;usedGb:number;percent:number|null;speed:number|null}|null;
  gpu:{name:string;discrete:boolean;percent:number|null;usedGb:number|null;totalGb:number|null;temperature:number|null}|null;
  drives:Array<{name:string;sizeGb:number;freeGb:number}>;
  network:{downMbps:number|null;upMbps:number|null;links:string[]}|null;
};
export type PowerRun={id:string;action:"wake"|"sleep";state:"running"|"done"|"refused"|"failed";step:"checking"|"requesting"|"waiting"|null;code:string|null;detail:string|null;practice:boolean;startedAt:string;finishedAt:string|null};
export type DeviceView={
  enabled:boolean;chip:boolean;hostId:string|null;missingGpu:string;power?:{ready:boolean;run:PowerRun|null};
  status:{state:"unknown"|"online"|"offline"|"error";reading:DeviceReading|null;readAt:string|null;checkedAt:string|null;history:DeviceSample[]}|null;
};
export type DeviceStatusSettings={enabled:boolean;chip:boolean;sshHost:string;sshConfig:string;command:string;hostId:string|null;missingGpu:string};
export type ServerStatusSettings={card:boolean;chip:boolean};
export type ServerView=ServerStatusSettings&Pick<DeviceView,"enabled"|"status">;
type Api=(path:string,options?:any)=>Promise<any>;

/** One computer that is read only while something on screen shows it. */
function follow<View extends {enabled:boolean;status:DeviceView["status"]}>(path:string){
  const view=writable<View|null>(null),viewers=new Map<symbol,number>();
  let api:Api|null=null,poller:Poller|null=null,last:View|null=null;
  const every=()=>Math.min(...viewers.values());
  // The first reading takes a few seconds; ask again soon instead of a full turn later.
  const interval=()=>viewers.size&&last?.enabled!==false?(last?.status?.state==="unknown"?2:every())*1000:null;
  async function read(){
    if(!api)return;
    const value=await api(`${path}?every=${viewers.size?every():30}`);
    if(typeof value?.enabled==="boolean")view.set(last=value as View);
  }
  function poll(){
    if(!api)return Promise.resolve();
    if(poller)return poller.now();
    poller=startPolling(read,interval,{immediate:false});return poller.now();
  }
  return{
    view:readonly(view),
    load(request:Api){api=request;return poll();},
    async send(target:string,body:unknown){
      if(!api)return null;
      try{return await api(target,{method:"POST",headers:{"Idempotency-Key":uuid()},body:JSON.stringify(body)});}finally{void poll();}
    },
    change(edit:(value:View)=>View){if(last)view.set(last=edit(last));},
    watch(seconds:number){
      const id=Symbol(),faster=!viewers.size||seconds<every();viewers.set(id,seconds);if(faster)void poll();
      return()=>{viewers.delete(id);poller?.reschedule();};
    }
  };
}
const pc=follow<DeviceView>("/api/device-status");
export const {view:device,load:loadDevice,watch:watchDevice}=pc;
/** The server knows which PC and how; the browser only says what. */
export async function requestPower(action:PowerRun["action"]){
  const data=await pc.send(`/api/device-power/${action}`,action==="sleep"?{confirm:true}:{});
  if(data?.run)pc.change(value=>({...value,power:{ready:true,run:data.run}}));
}
/** The computer Workhouse itself runs on. */
export const {view:server,load:loadServer,watch:watchServer}=follow<ServerView>("/api/server-status");

export const sizeText=(gb:number)=>gb>=1000?`${(gb/1000).toFixed(1)} TB`:`${Math.round(gb)} GB`;
export const driveLow=(drive:{sizeGb:number;freeGb:number})=>drive.sizeGb>0&&drive.freeGb/drive.sizeGb<.1;
/** Points for a graph 100 wide and 100 high; gaps in the samples stay gaps in time. */
export function sparkPoints(samples:DeviceSample[],key:"cpu"|"memory"|"gpu"){
  const rows=samples.filter(item=>item[key]!==null);if(rows.length<2)return"";
  const start=rows[0].at,span=Math.max(1,rows.at(-1)!.at-start);
  return rows.map(item=>`${((item.at-start)/span*100).toFixed(1)},${(100-item[key]!).toFixed(1)}`).join(" ");
}
/** The home internet line: a full graph, for both directions and every computer. */
export const NETWORK_SCALE_MBPS=1000;
export function speedText(mbps:number|null|undefined){
  if(mbps==null)return"-";
  const short=(value:number)=>value>=10?Math.round(value):Math.round(value*10)/10,kbps=Math.round(mbps*1000);
  return kbps<1000?`${kbps} Kbps`:short(mbps)<1000?`${short(mbps)} Mbps`:`${short(mbps/1000)} Gbps`;
}
/** The first layer is the speed up to 1 Gbps. What goes beyond rises from the bottom again, in one more layer
 *  for each Gbps. A layer is a list of pieces, as it is only there while the speed is that high. */
export function networkLayers(samples:DeviceSample[],key:"down"|"up"){
  const rows=samples.flatMap(item=>item[key]==null?[]:[{at:item.at,value:Math.max(0,item[key]!)}]);if(rows.length<2)return[];
  const start=rows[0].at,span=Math.max(1,rows.at(-1)!.at-start),count=Math.max(1,Math.ceil(Math.max(...rows.map(item=>item.value))/NETWORK_SCALE_MBPS));
  return Array.from({length:Math.min(count,100)},(_layer,index)=>{
    const floor=index*NETWORK_SCALE_MBPS,top=floor+NETWORK_SCALE_MBPS,pieces:Array<typeof rows>=[[]];
    rows.forEach((row,position)=>{
      const next=rows[position+1],line=[row];
      // The line bends where it crosses a full Gbps, which is mostly between two samples.
      if(next)for(const edge of row.value<next.value?[floor,top]:[top,floor])if((row.value-edge)*(next.value-edge)<0)line.push({at:row.at+(edge-row.value)/(next.value-row.value)*(next.at-row.at),value:edge});
      for(const point of line)if(point.value>=floor)pieces.at(-1)!.push(point);else if(pieces.at(-1)!.length)pieces.push([]);
    });
    return pieces.filter(piece=>piece.length>1&&(!index||piece.some(point=>point.value>floor))).map(piece=>{
      const x=(at:number)=>((at-start)/span*100).toFixed(1),line=piece.map(point=>`${x(point.at)},${(100-(Math.min(point.value,top)-floor)/NETWORK_SCALE_MBPS*100).toFixed(1)}`).join(" ");
      return{line,area:`${x(piece[0].at)},100 ${line} ${x(piece.at(-1)!.at)},100`};
    });
  });
}
/** "AMD Ryzen 7 1234X 8-Core Processor" is mostly not a name. */
export const cpuName=(name:string)=>name.replace(/\((?:R|TM)\)/gi,"").replace(/^(?:AMD|Intel)\s+/i,"").replace(/^(?:Ryzen\s+\d+|Core)\s+/i,"").replace(/\s+\d+-Core.*$|\s+Processor$|\s+CPU.*$/i,"").trim();
export const gpuName=(name:string)=>name.replace(/\((?:R|TM)\)/gi,"").replace(/^(?:AMD|NVIDIA|Intel)\s+/i,"").replace(/\s+Graphics$/i,"").trim();
