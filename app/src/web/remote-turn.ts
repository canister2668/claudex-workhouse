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

export type TurnBreak=""|"interrupted"|"disconnected"|"receiving";
/** Why the last turn on another computer must not be read as finished. */
export function turnBreak(task:TurnTask|null|undefined,outputPending=false):TurnBreak{
  if(!task||!keepsTaskAcrossTurns(task))return"";
  if(task.status==="unknown")return"disconnected";
  if(task.status==="stopped"&&["worker-process-lost","worker-host-restarted"].includes(task.metadata?.interruptionCause))return"interrupted";
  return TERMINAL.has(task.status)&&outputPending?"receiving":"";
}

/** Live pieces of an answer the server already replaced with the complete one. */
export function withoutReplacedPieces(live:AgentEvent[],snapshot:AgentEvent[]){
  const items=new Set(snapshot.flatMap(event=>Array.isArray(event.metadata?.replacesItems)?event.metadata.replacesItems as string[]:[]));
  return items.size?live.filter(event=>event.type!=="message_delta"||!items.has(String(event.itemId??event.metadata?.itemId??""))):live;
}
