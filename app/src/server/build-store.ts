import type { BuildSnapshot } from "./build-watch.js";

export type BuildRow=Omit<BuildSnapshot,"key"|"mentions">&{hostId:string|null;onDevice:boolean;etaMs:number|null;savedMs:number|null};
export type BuildRecords=Record<string,{device:number[];local:number[];at:number}>;
export type BuildPlace={hostId:string|null;workspaceId:string|null;onDevice:boolean};

const KEEP_FINISHED_MS=10*60_000,RUNS=5,MAX_KEYS=150;
const middle=(values:number[]|undefined)=>{if(!values?.length)return null;const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.floor((sorted.length-1)/2)]!;};
export function normalizeBuildRecords(value:unknown):BuildRecords{
  const result:BuildRecords={};if(!value||typeof value!=="object"||Array.isArray(value))return result;
  for(const [key,raw] of Object.entries(value as Record<string,any>)){const list=(items:unknown)=>Array.isArray(items)?items.filter(item=>Number.isFinite(item)&&item>0).slice(-RUNS):[];result[key]={device:list(raw?.device),local:list(raw?.local),at:Number(raw?.at)||0};}
  return result;
}

/** Newest state of every build, with what earlier successful runs say about it. */
export class BuildStore{
  private rows=new Map<string,{build:BuildSnapshot;place:BuildPlace;seenAt:number}>();
  private recorded=new Set<string>();
  constructor(private records:BuildRecords,private save:(records:BuildRecords)=>void){}
  put(build:BuildSnapshot,place:BuildPlace,now=Date.now()){
    this.rows.set(build.taskId,{build,place,seenAt:now});
    const once=`${build.taskId}\0${build.id}\0${build.startedAt}`;
    if(build.status!=="completed"||build.durationMs<5_000||this.recorded.has(once))return;
    this.recorded.add(once);if(this.recorded.size>1_000)this.recorded.delete(this.recorded.values().next().value!);
    const key=this.key(build,place),record=this.records[key]??={device:[],local:[],at:0},list=place.onDevice?record.device:record.local;
    list.push(build.durationMs);if(list.length>RUNS)list.shift();record.at=now;
    const keys=Object.keys(this.records);if(keys.length>MAX_KEYS)for(const old of keys.sort((a,b)=>this.records[a]!.at-this.records[b]!.at).slice(0,keys.length-MAX_KEYS))delete this.records[old];
    this.save(this.records);
  }
  /** A running build nobody reports any more has no known end. */
  list(now=Date.now()):BuildRow[]{
    for(const [id,row] of this.rows)if(row.build.status==="running"?now-row.seenAt>15_000:now-Date.parse(row.build.finishedAt!)>KEEP_FINISHED_MS)this.rows.delete(id);
    return[...this.rows.values()].map(({build,place})=>{
      const record=this.records[this.key(build,place)],own=middle(place.onDevice?record?.device:record?.local),local=middle(record?.local);
      const left=build.status==="running"&&own!==null?own-build.durationMs:null;
      const saved=build.status==="completed"&&place.onDevice&&local!==null?local-build.durationMs:null;
      const{key:_key,mentions:_mentions,...shown}=build;
      return{...shown,hostId:place.hostId,onDevice:place.onDevice,etaMs:left!==null&&left>0?left:null,savedMs:saved!==null&&saved>=1_000?saved:null};
    });
  }
  private key(build:BuildSnapshot,place:BuildPlace){return`${build.title?"":place.workspaceId??""}|${build.key}`;}
}
