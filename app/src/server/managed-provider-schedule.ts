import crypto from "node:crypto";
import type { DeckDatabase } from "./db/client.js";
import type { AutomationLevel } from "./automation-level.js";
import type { ProviderId } from "./types.js";

// Persistent store for managed provider tasks whose start is deferred to a
// given time (for example after a provider quota window resets). The record
// lives in one system setting and is updated with compare-and-swap so a
// restart, a second tick, or a concurrent cancel never launches twice.

export const MANAGED_SCHEDULE_SETTING_KEY="managed-provider-schedules";
export const MANAGED_SCHEDULE_PREFIX="schedule:";
export const MANAGED_SCHEDULE_MIN_LEAD_MS=60_000;
export const MANAGED_SCHEDULE_MAX_LEAD_MS=7*24*60*60_000;
export const MANAGED_SCHEDULE_MAX_PENDING_PER_WORKSPACE=100;
const KEEP_FINISHED_MS=14*24*60*60_000;
const STALE_STARTING_MS=5*60_000;

export type ManagedScheduleInput={
  provider:ProviderId;prompt:string;title?:string;sourceContent?:string;automationLevel?:AutomationLevel;
  model?:string|null;reasoningEffort?:string|null;serviceTier?:"priority"|null;
};
export type ManagedScheduleStatus="scheduled"|"starting"|"started"|"failed"|"cancelled";
export type ManagedSchedule={
  id:string;sourceTaskId:string;executionHostId:string;workspaceId:string;
  input:ManagedScheduleInput;launchKey:string;startAt:string;createdAt:string;updatedAt:string;
  status:ManagedScheduleStatus;taskId:string|null;collaborationId:string|null;error:string|null;attempts:number;
};
type Store={version:1;items:ManagedSchedule[]};

export function scheduleReference(id:string){return`${MANAGED_SCHEDULE_PREFIX}${id}`;}
export function parseScheduleReference(reference:string){return reference.startsWith(MANAGED_SCHEDULE_PREFIX)?reference.slice(MANAGED_SCHEDULE_PREFIX.length):null;}

export function validateStartAt(startAt:string,now=Date.now()){
  const at=Date.parse(startAt);
  if(!Number.isFinite(at))throw Object.assign(new Error("startAt must be an ISO 8601 date-time with a timezone offset."),{statusCode:400,code:"MANAGED_SCHEDULE_INVALID"});
  if(at<now+MANAGED_SCHEDULE_MIN_LEAD_MS)throw Object.assign(new Error("startAt must be at least one minute in the future. Omit startAt to start now."),{statusCode:400,code:"MANAGED_SCHEDULE_TOO_SOON"});
  if(at>now+MANAGED_SCHEDULE_MAX_LEAD_MS)throw Object.assign(new Error("startAt must be within seven days."),{statusCode:400,code:"MANAGED_SCHEDULE_TOO_LATE"});
  return new Date(at).toISOString();
}

function normalize(value:unknown):Store{
  const items=Array.isArray((value as Store|undefined)?.items)?(value as Store).items.filter(item=>item&&typeof item.id==="string"&&typeof item.startAt==="string"):[];
  return{version:1,items};
}

export class ManagedScheduleStore{
  constructor(private db:DeckDatabase){}

  async list(){return normalize((await this.db.getSystemSetting(MANAGED_SCHEDULE_SETTING_KEY))?.value).items;}

  // Applies `change` atomically; retries when another writer updated first.
  async update<T>(change:(items:ManagedSchedule[],now:number)=>{items:ManagedSchedule[];result:T}):Promise<T>{
    for(let attempt=0;attempt<8;attempt++){
      const stored=await this.db.getSystemSetting(MANAGED_SCHEDULE_SETTING_KEY),now=Date.now();
      const current=normalize(stored?.value).items.filter(item=>item.status==="scheduled"||item.status==="starting"||now-Date.parse(item.updatedAt)<KEEP_FINISHED_MS);
      const {items,result}=change(current.map(item=>({...item})),now);
      const updatedAt=new Date(Math.max(now,stored?Date.parse(stored.updatedAt)+1:0)).toISOString();
      const saved=await this.db.putSystemSettingIfUpdated(MANAGED_SCHEDULE_SETTING_KEY,{version:1,items},updatedAt,stored?.updatedAt??null);
      if(saved.updated)return result;
    }
    throw Object.assign(new Error("The managed schedule store is busy; try again."),{statusCode:503,code:"MANAGED_SCHEDULE_BUSY"});
  }

  add(input:{sourceTaskId:string;executionHostId:string;workspaceId:string;input:ManagedScheduleInput;startAt:string}){
    return this.update(items=>{
      const pending=items.filter(item=>item.workspaceId===input.workspaceId&&item.executionHostId===input.executionHostId&&(item.status==="scheduled"||item.status==="starting")).length;
      if(pending>=MANAGED_SCHEDULE_MAX_PENDING_PER_WORKSPACE)throw Object.assign(new Error(`This workspace already has ${pending} scheduled managed tasks. Cancel some before scheduling more.`),{statusCode:409,code:"MANAGED_SCHEDULE_LIMIT"});
      const timestamp=new Date().toISOString(),record:ManagedSchedule={id:crypto.randomUUID(),sourceTaskId:input.sourceTaskId,executionHostId:input.executionHostId,workspaceId:input.workspaceId,input:input.input,launchKey:crypto.randomUUID(),startAt:input.startAt,createdAt:timestamp,updatedAt:timestamp,status:"scheduled",taskId:null,collaborationId:null,error:null,attempts:0};
      return{items:[...items,record],result:record};
    });
  }

  // Claims every due record (and any launch left "starting" by a crash) so
  // only this caller starts it.
  claimDue(){
    return this.update((items,now)=>{
      const claimed:ManagedSchedule[]=[],timestamp=new Date(now).toISOString();
      for(const item of items){
        const due=item.status==="scheduled"&&Date.parse(item.startAt)<=now,stale=item.status==="starting"&&now-Date.parse(item.updatedAt)>STALE_STARTING_MS;
        if(!due&&!stale)continue;
        item.status="starting";item.updatedAt=timestamp;item.attempts+=1;claimed.push({...item});
      }
      return{items,result:claimed};
    });
  }

  finish(id:string,patch:Partial<Pick<ManagedSchedule,"status"|"taskId"|"collaborationId"|"error">>){
    return this.update(items=>{
      const item=items.find(entry=>entry.id===id);
      if(item&&item.status==="starting")Object.assign(item,patch,{updatedAt:new Date().toISOString()});
      return{items,result:item?{...item}:null};
    });
  }

  // Owner actions from the web UI pass no scope; agent tools always do.
  startNow(id:string){
    return this.update((items,now)=>{
      const item=items.find(entry=>entry.id===id);
      if(!item)throw Object.assign(new Error("Scheduled managed task not found."),{statusCode:404});
      if(item.status!=="scheduled"&&item.status!=="failed")throw Object.assign(new Error(`This schedule is already ${item.status}.`),{statusCode:409,code:"MANAGED_SCHEDULE_NOT_PENDING",status:item.status,taskId:item.taskId});
      // A retried launch needs a fresh key: the old one recorded the failure.
      if(item.status==="failed")item.launchKey=crypto.randomUUID();
      item.status="scheduled";item.startAt=new Date(now).toISOString();item.error=null;item.updatedAt=item.startAt;
      return{items,result:{...item}};
    });
  }

  cancel(id:string,scope?:{executionHostId:string;workspaceId:string}){
    return this.update(items=>{
      const item=items.find(entry=>entry.id===id&&(!scope||entry.executionHostId===scope.executionHostId&&entry.workspaceId===scope.workspaceId));
      if(!item)throw Object.assign(new Error("Scheduled managed task not found in the current workspace scope."),{statusCode:404});
      if(item.status!=="scheduled"&&!(scope===undefined&&item.status==="failed"))throw Object.assign(new Error(`This schedule is already ${item.status} and cannot be cancelled.`),{statusCode:409,code:"MANAGED_SCHEDULE_NOT_PENDING",status:item.status,taskId:item.taskId});
      item.status="cancelled";item.updatedAt=new Date().toISOString();
      return{items,result:{...item}};
    });
  }
}
