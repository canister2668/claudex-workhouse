import type { AgentEvent } from "./events";

// A session on another computer keeps one task id for every turn, so a new turn
// shows up as a newer start time on the same row instead of as a new row.
type TurnTask={status:string;createdAt?:string|null;executionHostId?:string|null;metadata?:Record<string,any>};

const ACTIVE=new Set(["pending","queued","running","waiting"]);
const TERMINAL=new Set(["completed","failed","stopped"]);

const recordedStart=(task:TurnTask)=>typeof task.metadata?.turnStartedAt==="string"?task.metadata.turnStartedAt:"";
export function turnStartedAt(task:TurnTask){return recordedStart(task)||(task.createdAt??"");}
export function keepsTaskAcrossTurns(task:TurnTask){return Boolean(task.executionHostId&&task.executionHostId!=="local"||recordedStart(task));}

/** The stream position the current turn starts after; 0 replays the stream. */
export function turnCursor(task:TurnTask){
  const turns=task.metadata?.remoteTurns,cursor=Array.isArray(turns)?Number(turns.at(-1)?.afterSequence):0;
  return Number.isSafeInteger(cursor)&&cursor>0?cursor:0;
}

export function olderTurn(row:TurnTask,shown:TurnTask){return recordedStart(row)<recordedStart(shown);}
export function turnAdvanced(shown:TurnTask,row:TurnTask){
  if(!keepsTaskAcrossTurns(row)||olderTurn(row,shown))return false;
  return recordedStart(row)>recordedStart(shown)||TERMINAL.has(shown.status)&&ACTIVE.has(row.status);
}

/** Between two turns the stream is closed, which must not read as "finished". */
export function conversationBusy(task:TurnTask,liveStatus:string){
  return ACTIVE.has(task.status)&&(keepsTaskAcrossTurns(task)||liveStatus!=="History");
}

/** Whether the last turn's closing event, which follows its answer, is here. */
export function turnOutputComplete(events:AgentEvent[]){
  for(let index=events.length-1;index>=0;index--){
    const event=events[index]!;
    if(event.type==="task_completed"||event.type==="task_failed"||event.type==="task_stopped")return true;
    if(event.type==="task_started"||event.type==="message"&&event.metadata?.role==="user")return false;
  }
  return false;
}
/** Waits before each re-read while a finished turn's last output is missing. */
export const LATE_OUTPUT_DELAYS_MS=[3_000,5_000,10_000,20_000,40_000];
