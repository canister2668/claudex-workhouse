import { normalizeAgentEvent } from "./events.js";
import type { AgentEvent, DeckTask } from "./types.js";

// A Worker keeps one task row for a whole session, so a follow-up has no row of
// its own to carry its request and start time. They are kept here, in the row's
// metadata, together with the stream position the turn starts from.
export type RemoteTurn={prompt:string;startedAt:string;afterSequence:number;previousUpdatedAt?:string|null};
type TurnRow=Pick<DeckTask,"id"|"prompt"|"createdAt"|"metadata">;

const MAX_TURNS=40;
const MAX_PROMPT_CHARS=100_000;
const STALE_REPORT_MS=60_000;
const TERMINAL=new Set(["completed","failed","stopped"]);

export function remoteTurns(task:Pick<DeckTask,"metadata">):RemoteTurn[]{
  const value=task.metadata?.remoteTurns;
  return Array.isArray(value)?value.filter((turn):turn is RemoteTurn=>Boolean(turn)&&typeof turn.prompt==="string"&&typeof turn.startedAt==="string"&&Number.isSafeInteger(turn.afterSequence)):[];
}

function bounded(turns:RemoteTurn[]){
  let size=0;
  const kept:RemoteTurn[]=[];
  for(const turn of turns.slice(-MAX_TURNS).reverse()){
    size+=turn.prompt.length;
    if(kept.length&&size>MAX_PROMPT_CHARS)break;
    kept.push(turn);
  }
  return kept.reverse();
}

// Snapshots and status answers read the row, wait, and write it back. One that
// started before the follow-up would put the previous turn's request back, so
// the newest turn is also remembered here and laid over such a row.
const latest=new Map<string,{prompt:string;turns:RemoteTurn[]}>();

export function recordRemoteTurn<T extends TurnRow>(task:T,turn:RemoteTurn):T{
  const known=remoteTurns(task);
  const previous=(known.length?known:[{prompt:task.prompt??"",startedAt:task.createdAt??turn.startedAt,afterSequence:0}])
    // The stream file expires and then counts from one again.
    .map(item=>item.afterSequence>turn.afterSequence?{...item,afterSequence:0}:item);
  const turns=bounded([...previous,turn]);
  latest.delete(task.id);latest.set(task.id,{prompt:turn.prompt,turns});
  if(latest.size>500)latest.delete(latest.keys().next().value!);
  return{...task,prompt:turn.prompt,metadata:{...task.metadata,remoteTurns:turns,turnStartedAt:turn.startedAt}};
}

export function withLatestRemoteTurn<T extends TurnRow>(task:T):T{
  const known=latest.get(task.id),turn=known?.turns.at(-1);
  if(!known||!turn||(remoteTurns(task).at(-1)?.startedAt??"")>=turn.startedAt)return task;
  return{...task,prompt:known.prompt,metadata:{...task.metadata,remoteTurns:known.turns,turnStartedAt:turn.startedAt}};
}

// Until the new process writes its first state, the Worker still reports the
// previous turn's final state. Its unchanged timestamp gives it away. The time
// limit lets a process that never started be reported as it is.
export function staleRemoteReport(task:Pick<DeckTask,"metadata">,report:{status?:unknown;updatedAt?:unknown}|null|undefined,now=Date.now()){
  const turn=remoteTurns(task).at(-1);
  return Boolean(turn?.previousUpdatedAt&&TERMINAL.has(String(report?.status))&&report?.updatedAt===turn.previousUpdatedAt&&now-Date.parse(turn.startedAt)<STALE_REPORT_MS);
}

// Puts each request in front of the output it started. Null means no follow-up
// was recorded, so the caller keeps its usual view.
export function remoteTurnEvents(task:DeckTask,events:AgentEvent[]):AgentEvent[]|null{
  const turns=remoteTurns(task);
  if(!turns.length||!events.length)return null;
  const sequence=(event:AgentEvent)=>Number((event as AgentEvent&{sequence?:number}).sequence??0);
  const first=sequence(events[0]!);
  const inserts=new Map<number,AgentEvent[]>();
  turns.forEach((turn,index)=>{
    const end=turns[index+1]?.afterSequence??Number.POSITIVE_INFINITY;
    // Everything this turn printed has left the stream file.
    if(end<first)return;
    let at=events.findIndex(event=>sequence(event)>turn.afterSequence);
    if(at<0)at=events.length;
    // Output of the previous turn can still arrive after the follow-up was sent.
    // Every worker process opens with task_started, which marks the real border.
    for(let cursor=at;cursor<events.length&&sequence(events[cursor]!)<=end;cursor++)if(events[cursor]!.type==="task_started"){at=cursor;break;}
    const request=normalizeAgentEvent({type:"message",content:turn.prompt,timestamp:turn.startedAt,metadata:{role:"user",section:"request",remoteTurn:turn.startedAt}},task.provider);
    inserts.set(at,[...(inserts.get(at)??[]),{...request,taskId:task.id} as AgentEvent]);
  });
  const result:AgentEvent[]=[];
  for(let index=0;index<=events.length;index++){
    result.push(...(inserts.get(index)??[]));
    if(index<events.length)result.push(events[index]!);
  }
  return result;
}
