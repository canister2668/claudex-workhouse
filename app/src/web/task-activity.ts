import { normalizeTimestamp } from "./task-time";

/**
 * Shared "last activity" rules for every provider. The session view reads the
 * newest of three clocks: the live event stream it already holds, the task's
 * own updatedAt, and the server's activity snapshot (worker output and
 * workspace file changes). None of them alone proves a task is stuck.
 */
export type ServerTaskActivity={
  taskId:string;
  status:string;
  active:boolean;
  processAlive:boolean|null;
  abnormalExit:boolean;
  lastActivityAt:string|null;
  sources?:{providerEventAt:string|null;outputAt:string|null;workspaceChangeAt:string|null};
  checkedAt:string;
};

export const ACTIVITY_POLL_MS=10_000;
/** A stop pressed within this window of real activity asks for confirmation. */
export const ACTIVE_STOP_WINDOW_MS=60_000;
export const STALL_THRESHOLD_DEFAULT_MINUTES=3;
export const STALL_THRESHOLD_CHOICES=[1,3,5,10,30] as const;
const STALL_THRESHOLD_KEY="claudex-stall-threshold-minutes";

export function latestActivityMs(...values:unknown[]){
  let latest=0;
  for(const value of values){
    const ms=typeof value==="number"?value:normalizeTimestamp(value);
    if(typeof ms==="number"&&Number.isFinite(ms)&&ms>latest)latest=ms;
  }
  return latest||undefined;
}

/** The newest event timestamp in a list, scanning from the end. */
export function lastEventMs(events:ReadonlyArray<{timestamp?:string|null}>){
  for(let index=events.length-1;index>=0;index--){
    const ms=normalizeTimestamp(events[index]?.timestamp);
    if(typeof ms==="number")return ms;
  }
  return undefined;
}

export type ActivityAgeLabel={key:"activity.lastSeconds"|"activity.lastMinutes"|"activity.lastHours";params:Record<string,number>};
export function activityAgeLabel(ageMs:number):ActivityAgeLabel{
  const total=Math.max(0,Math.floor(ageMs/1_000));
  if(total<60)return{key:"activity.lastSeconds",params:{seconds:total}};
  if(total<3_600)return{key:"activity.lastMinutes",params:{minutes:Math.floor(total/60),seconds:total%60}};
  return{key:"activity.lastHours",params:{hours:Math.floor(total/3_600),minutes:Math.floor(total%3_600/60)}};
}

export function normalizeStallMinutes(value:unknown){
  const minutes=Number(value);
  return (STALL_THRESHOLD_CHOICES as readonly number[]).includes(minutes)?minutes:STALL_THRESHOLD_DEFAULT_MINUTES;
}
export function loadStallMinutes(){
  try{return normalizeStallMinutes(localStorage.getItem(STALL_THRESHOLD_KEY));}catch{return STALL_THRESHOLD_DEFAULT_MINUTES;}
}
export function saveStallMinutes(minutes:number){
  const value=normalizeStallMinutes(minutes);
  try{localStorage.setItem(STALL_THRESHOLD_KEY,String(value));}catch{}
  return value;
}

/**
 * The notice appears once activity has been absent for the threshold. "Keep
 * waiting" snoozes it for one more threshold, and any new activity clears it.
 * It never stops a task on its own.
 */
export function stallNoticeVisible(input:{busy:boolean;now:number;lastActivityMs?:number;thresholdMs:number;snoozedUntil?:number}){
  if(!input.busy||!input.lastActivityMs)return false;
  if(input.now-input.lastActivityMs<input.thresholdMs)return false;
  return!(input.snoozedUntil&&input.now<input.snoozedUntil&&input.snoozedUntil>input.lastActivityMs);
}

export function stopNeedsActiveConfirmation(lastActivity:number|undefined,now=Date.now()){
  return typeof lastActivity==="number"&&now-lastActivity>=0&&now-lastActivity<ACTIVE_STOP_WINDOW_MS;
}
