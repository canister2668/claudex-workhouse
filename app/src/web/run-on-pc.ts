import {derived,readonly,writable} from "svelte/store";
import {startPolling,type Poller} from "./polling";
import {watchLive,type LiveWatch} from "./live-updates";
import {uuid} from "./uuid";
import {runOnPcReason,type FolderProgress,type PcFolderView,type RunOnPcReason,type RunOnPcStatus} from "../server/run-on-pc-rules";
import {visibleMovedRequest} from "../server/moved-prompt";
import type {AgentEvent} from "./events";

export {runOnPcReason,type PcFolderView,type RunOnPcReason,type RunOnPcStatus};
type Api=(path:string,init?:RequestInit)=>Promise<any>;
export type DeviceRunView={
  id:string;kind:"create"|"move";state:"running"|"asking"|"uncertain"|"done"|"stayed"|"cancelled";
  step:"waking"|"connecting"|"checking"|"copying"|"starting"|null;code:string|null;detail:string|null;files:string[];
  provider:string;title:string;from:{hostId:string;workspaceId:string};to:{hostId:string;workspaceId:string};sourceTaskId:string|null;threadId?:string|null;taskId:string|null;
  copied:number;excluded:string[];truncated:boolean;linkId:string|null;links?:string[];progress:FolderProgress|null;createdAt:string;updatedAt:string;queued:boolean;prompt:string|null;
};
export type RunOnPcView=RunOnPcStatus&{runs:DeviceRunView[];/** Workspaces whose new sessions go to the PC unless the owner says otherwise. */always?:string[]};
export type TaskDevice={device:RunOnPcStatus["device"];reason:RunOnPcReason|"session"|null;here:boolean;onDevice:boolean;folder:string;workspaceId:string|null;movedTo:string|null};
export type FolderPreview={files:number;bytes:number;held?:{files:number;bytes:number;names:string[]};secrets:{count:number;names:string[]};service:{count:number;names:string[]};unread?:{count:number;names:string[]};readBy?:{count:number;names:string[]};lastSyncedAt:string|null;/** The folders this work changes, when they are not just the chosen one, and those it only reads. */together?:string[];reads?:string[]};

const state=writable<RunOnPcView|null>(null);
export const runOnPc=readonly(state);
// Progress and results belong to the screen that asked, or that has the session open. Questions go to every screen.
// This device keeps its own runs across a reload.
const RUNS_KEY="deck-pc-runs",MAX_RUNS=20;
const ownRuns=():string[]=>{try{const value=JSON.parse(localStorage.getItem(RUNS_KEY)??"[]");return Array.isArray(value)?value.filter(item=>typeof item==="string"):[];}catch{return[];}};
const mine=writable<{runs:string[];open:Record<string,string|null>;closed:Record<string,string>}>({runs:ownRuns(),open:{},closed:{}});
export const followed=readonly(mine);
export const viewSession=(view:"app"|"codex",taskId:string|null)=>mine.update(value=>value.open[view]===taskId?value:{...value,open:{...value.open,[view]:taskId}});
let live:LiveWatch|null=null,poller:Poller|null=null,answers=0,busy=false;
function show(value:RunOnPcView|null|undefined){if(!value||!Array.isArray(value.runs))return;const folders=value.folders??[];busy=value.runs.some(run=>run.state==="running")||folders.some(item=>item.progress||item.onDevice);state.set({...value,folders});}
export function startRunOnPc(api:Api){
  if(poller)return;
  live=watchLive("runs",value=>{answers++;show(value);},()=>poller?.reschedule());
  poller=startPolling(async()=>{const before=answers,value=await api("/api/run-on-pc");if(before===answers)show(value);},()=>live?.covered()?null:busy?2_000:30_000);
}
/** For a start before the first answer came, so that it does not go to the wrong computer. */
export async function readRunOnPc(api:Api){const before=answers,value=await api("/api/run-on-pc");if(before===answers)show(value);}
export async function setAlwaysOnPc(api:Api,workspaceId:string,always:boolean){const value=await api(`/api/run-on-pc/always/${encodeURIComponent(workspaceId)}`,write("PUT",{always}));answers++;show(value);poller?.reschedule();}
export function stopRunOnPc(){live?.stop();poller?.stop();live=null;poller=null;}
type Followed={runs:string[];open:Record<string,string|null>};
export const waits=(run:DeviceRunView)=>run.state==="asking"||run.state==="uncertain";
/** Belongs to this screen: asked for on this device, or its session is open. */
export const ownRun=(value:Followed,run:DeviceRunView)=>value.runs.includes(run.id)||Boolean(run.sourceTaskId)&&Object.values(value.open).includes(run.sourceTaskId);
/** Runs that wait for an answer and have no window here; the lists show one line for each. */
export const waitingRuns=derived([state,mine],([view,value])=>(view?.runs??[]).filter(run=>waits(run)&&(!ownRun(value,run)||value.closed[run.id]===run.state)));
function follow(id:string){
  mine.update(value=>{
    const runs=[...value.runs.filter(item=>item!==id),id].slice(-MAX_RUNS),closed={...value.closed};delete closed[id];
    try{localStorage.setItem(RUNS_KEY,JSON.stringify(runs));}catch{/* Blocked storage: remembered until the reload. */}
    return{...value,runs,closed};
  });
}
export const openRun=follow;
export const closeRun=(run:DeviceRunView)=>mine.update(value=>({...value,closed:{...value.closed,[run.id]:run.state}}));
/** The answer to the user's own request; the next pushed value replaces it. */
export function noteRun(run:DeviceRunView){
  follow(run.id);
  answers++;state.update(current=>current?{...current,runs:[...current.runs.filter(item=>item.id!==run.id),run]}:{device:null,folders:[],runs:[run]});
  busy=run.state==="running"||busy;poller?.reschedule();
}
const write=(method:string,body:unknown):RequestInit=>({method,headers:{"Idempotency-Key":uuid()},body:JSON.stringify(body)});
export async function answerRun(api:Api,id:string,answer:"stay"|"retry"|"cancel"){const data=await api(`/api/run-on-pc/runs/${id}/answer`,write("POST",{answer}));noteRun(data.run);return data.run as DeviceRunView;}
export const readTaskDevice=(api:Api,provider:string,taskId:string)=>api(`/api/tasks/${provider}/${encodeURIComponent(taskId)}/device`) as Promise<TaskDevice>;
export const setTaskDevice=(api:Api,provider:string,taskId:string,onDevice:boolean,folder="")=>api(`/api/tasks/${provider}/${encodeURIComponent(taskId)}/device`,write("PUT",{onDevice,folder})) as Promise<TaskDevice>;
export type FolderSuggestion={folder:string|null;server?:boolean;project?:string;fresh?:{project:string;label:string};candidates:Array<{folder:string;reason:"session"|"used"|"project"|"request"|"recent"|"workspace"}>};
/** Works out which folder a session or a request is about. A null folder means that the owner has to choose. */
export const suggestFolder=(api:Api,workspaceId:string,prompt:string,task:{provider:string;taskId:string}|null)=>api("/api/run-on-pc/suggest",{method:"POST",body:JSON.stringify({workspaceId,prompt:prompt.slice(0,20_000),task})}) as Promise<FolderSuggestion>;
export const previewFolder=(api:Api,workspaceId:string,folder:string,prompt="")=>api("/api/run-on-pc/preview",{method:"POST",body:JSON.stringify({workspaceId,folder,...(prompt?{prompt:prompt.slice(0,20_000)}:{})})}) as Promise<FolderPreview>;
export type PcProject={id:string;name:string;aliases:string[];folders:string[];reads:string[];copies:string[];ask:boolean;joins:boolean;fresh:{label:string;prefix:string;command:string}|null};
export type PcProjectList={revision:number;projects:PcProject[];serverWords:string[]};
export const readPcProjects=(api:Api,workspaceId:string)=>api(`/api/run-on-pc/projects/${encodeURIComponent(workspaceId)}`) as Promise<PcProjectList>;
export const savePcProjects=(api:Api,workspaceId:string,value:PcProjectList)=>api(`/api/run-on-pc/projects/${encodeURIComponent(workspaceId)}`,write("PUT",value)) as Promise<PcProjectList>;
export async function folderAction(api:Api,linkId:string,action:"resolve"|"release"|"sync"|"undo"|"forget"|"whole"|"seen",body:object={}){
  const data=await api(`/api/run-on-pc/folders/${linkId}/${action}`,write("POST",body));
  answers++;state.update(current=>current&&Array.isArray(data?.folders)?{...current,folders:data.folders}:current);poller?.reschedule();return data;
}
export const makePcWorkspace=async(api:Api,name:string)=>(await api("/api/run-on-pc/general",write("POST",{name}))).workspace as{id:string;canonicalPath:string};

export type EarlierView={parts:Array<{fromHostId:string;toHostId:string;movedAt:string;lines:Array<{role:"user"|"assistant";content:string;timestamp:string|null}>}>;truncated:boolean};
/** What was said on the other computer comes first, so a moved session still reads as one conversation. */
export function withEarlier(events:AgentEvent[],earlier:EarlierView|null):AgentEvent[]{
  if(!earlier?.parts.length)return events;
  const before=earlier.parts.flatMap((part,index)=>[
    ...part.lines.map((line,at)=>({type:line.role==="user"?"message":"message_completed",content:line.content,timestamp:line.timestamp??undefined,metadata:{role:line.role==="user"?"user":"agent",earlierId:`${index}:${at}`,...(line.role==="user"?{section:"request"}:{phase:"final_answer"})}}) as unknown as AgentEvent),
    {type:"context_compaction",content:"",timestamp:part.movedAt,metadata:{trigger:"moved",movedToHostId:part.toHostId}} as unknown as AgentEvent
  ]);
  return[...before,...events.map(event=>event.type==="message"&&event.metadata?.role==="user"?{...event,content:visibleMovedRequest(String(event.content??""))}:event)];
}
