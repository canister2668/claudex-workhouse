import {readonly,writable} from "svelte/store";
import {buildDurationLabel} from "./build-progress";
import {isLongJob} from "../server/build-command";
import type {AgentEvent} from "./events";
import {startPolling,type Poller} from "./polling";
import {watchLive,type LiveWatch} from "./live-updates";

export type BuildStage={key:string;label:string|null;state:"done"|"now"|"next"|"failed";durationMs:number|null};
export type BuildRow={
  id:string;taskId:string;title:string|null;tool:string;host:string|null;hostId:string|null;onDevice:boolean;status:"running"|"completed"|"failed";
  stages:BuildStage[];current:number|null;total:number|null;percent:number|null;detail:string|null;latestLine:string;errorLine:string|null;
  startedAt:string;finishedAt:string|null;durationMs:number;etaMs:number|null;savedMs:number|null;
  /** When this answer arrived, so the clock can run between two answers. */
  receivedAt:number;
};
type Api=(path:string)=>Promise<any>;
type Translate=(key:string,params?:Record<string,string|number>)=>string;

const rows=writable<Record<string,BuildRow>>({});
export const builds=readonly(rows);
const FINISHED_MS=10*60_000,BUILDING_POLL_MS=2_000,WATCHING_POLL_MS=20_000,STARTING_MS=10_000;
let live:LiveWatch|null=null,answers=0;
let poller:Poller|null=null,wanted=false,building=false,startingUntil=0,request:Api|null=null;

function show(list:unknown){
  const now=Date.now(),next:Record<string,BuildRow>={};
  for(const item of Array.isArray(list)?list as BuildRow[]:[])if(item?.taskId&&(item.status==="running"||now-Date.parse(item.finishedAt??"")<FINISHED_MS))next[item.taskId]={...item,receivedAt:now};
  rows.set(next);
  return Object.values(next).some(item=>item.status==="running");
}
// An answer that was asked for before the last pushed one is already old.
async function read(){if(!request)return;const before=answers,data=await request("/api/build-progress");if(before===answers)building=show(data.builds);}
function pushed(value:{builds:unknown}){answers++;building=show(value?.builds);}
function interval(){
  if(live?.covered())return null;
  if(building||wanted&&startingUntil>Date.now())return BUILDING_POLL_MS;
  return wanted?WATCHING_POLL_MS:null;
}
/** Follows a running build closely and otherwise only looks now and then while a task runs. */
export function followBuilds(api:Api,active:boolean){
  const changed=active!==wanted;request=api;wanted=active;
  live??=watchLive("builds",pushed,()=>poller?.reschedule());
  if(!poller)poller=startPolling(read,interval);
  else if(live.covered())return;
  // A task that just ended may have left a build behind.
  else if(changed)void poller.now();
  else poller.reschedule();
}
/** A build command seen in the open session: the server lists it within seconds. */
export function noticeBuildCommand(event:Pick<AgentEvent,"type"|"content"|"metadata">){
  if(event.type!=="command_started"||building||startingUntil>Date.now())return;
  const command=event.metadata?.command,text=Array.isArray(command)?command.join(" "):typeof command==="string"&&command.trim()?command:String(event.content??"");
  if(!isLongJob(text))return;
  startingUntil=Date.now()+STARTING_MS;poller?.reschedule();
}
export function stopBuilds(){wanted=building=false;startingUntil=0;request=null;poller?.stop();poller=null;live?.stop();live=null;}

export const elapsedMs=(row:BuildRow,now:number)=>row.durationMs+(row.status==="running"?Math.max(0,now-row.receivedAt):0);
export function durationText(ms:number|null,t:Translate){const label=buildDurationLabel(ms);return label?t(label.key,label.params):"";}
export function buildName(row:BuildRow,t:Translate){return row.title??(row.tool==="Copy"?t("job.copy"):row.tool==="Build"?t("job.build"):t("job.toolBuild",{tool:row.tool==="Unity"?t("job.unity"):row.tool}));}
export const stageName=(stage:BuildStage,t:Translate)=>stage.label??t(`job.stage.${stage.key}`);
export const currentStage=(row:BuildRow)=>row.stages.find(stage=>stage.state==="now"||stage.state==="failed")??null;
/** "C++ compile 458/898": what runs now, in the words the log allows. */
export function stageText(row:BuildRow,t:Translate){
  const stage=currentStage(row),count=row.total===null?row.detail??"":`${row.current}/${row.total}`;
  return[stage?stageName(stage,t):"",count].filter(Boolean).join(" ");
}
