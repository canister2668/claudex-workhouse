import { normalizeAgentEvent } from "./events.js";
import type { AgentEvent, DeckTask } from "./types.js";

// A Worker keeps one task row for a whole session, so a follow-up has no row of
// its own to carry its request and start time. They are kept here, in the row's
// metadata, together with the stream position the turn starts from.
export type RemoteTurn={prompt:string;startedAt:string;afterSequence:number;previousUpdatedAt?:string|null;
  /** Set when this turn replaced earlier ones: their output starts after this position. */
  hidesAfter?:number};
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

/** Every request of the session, the opening one included. */
export function sessionTurns(task:TurnRow):RemoteTurn[]{
  const known=remoteTurns(task);
  return known.length?known:[{prompt:task.prompt??"",startedAt:task.createdAt??"",afterSequence:0}];
}

/** `replaces` is the start time of the turn this one takes the place of; it and every later turn go. */
export function recordRemoteTurn<T extends TurnRow>(task:T,turn:RemoteTurn,replaces?:string):T{
  const all=sessionTurns(task).map(item=>item.startedAt?item:{...item,startedAt:turn.startedAt}),from=replaces?all.findIndex(item=>item.startedAt===replaces):-1;
  if(from>=0){
    const start=Math.min(...all.slice(from).map(item=>Math.min(item.afterSequence,item.hidesAfter??item.afterSequence)));
    turn={...turn,hidesAfter:start<=turn.afterSequence?start:0};
  }
  const previous=(from>=0?all.slice(0,from):all)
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

const remoteRequests=(task:DeckTask,turns:RemoteTurn[])=>turns.map(turn=>({...normalizeAgentEvent({type:"message",content:turn.prompt,timestamp:turn.startedAt,metadata:{role:"user",section:"request",remoteTurn:turn.startedAt}},task.provider),taskId:task.id}) as AgentEvent);

// Puts each request in front of the output it started. Null means no follow-up
// was recorded, so the caller keeps its usual view.
export function remoteTurnEvents(task:DeckTask,events:AgentEvent[],turns=remoteTurns(task)):AgentEvent[]|null{
  if(!turns.length||!events.length)return null;
  const sequence=(event:AgentEvent)=>Number((event as AgentEvent&{sequence?:number}).sequence??0);
  const replaced=turns.filter(turn=>turn.hidesAfter!==undefined);
  if(replaced.length)events=events.filter(event=>!replaced.some(turn=>sequence(event)>turn.hidesAfter!&&sequence(event)<=turn.afterSequence));
  if(!events.length)return remoteRequests(task,turns);
  const first=sequence(events[0]!);
  const inserts=new Map<number,AgentEvent[]>();
  turns.forEach((turn,index)=>{
    const next=turns[index+1],end=next?.hidesAfter??next?.afterSequence??Number.POSITIVE_INFINITY;
    // Everything this turn printed has left the stream file.
    if(end<first)return;
    let at=events.findIndex(event=>sequence(event)>turn.afterSequence);
    if(at<0)at=events.length;
    // Output of the previous turn can still arrive after the follow-up was sent.
    // Every worker process opens with task_started, which marks the real border.
    for(let cursor=at;cursor<events.length&&sequence(events[cursor]!)<=end;cursor++)if(events[cursor]!.type==="task_started"){at=cursor;break;}
    inserts.set(at,[...(inserts.get(at)??[]),...remoteRequests(task,[turn])]);
  });
  const result:AgentEvent[]=[];
  for(let index=0;index<=events.length;index++){
    result.push(...(inserts.get(index)??[]));
    if(index<events.length)result.push(events[index]!);
  }
  return result;
}

// How long a finished turn may still wait for output from its computer. A
// stopped process may end without a closing event.
const OUTPUT_WAIT_MS={completed:10*60_000,failed:10*60_000,stopped:30_000} as const;

/**
 * The state of a turn and its output travel separately. A turn that is reported
 * finished while its closing event is missing is not shown as final yet, and
 * when only pieces of the answer are here, the complete answer reported with
 * the state takes their place.
 */
export function settleRemoteOutput<T extends AgentEvent>(task:Pick<DeckTask,"id"|"status"|"provider"|"updatedAt"|"result"|"metadata">,events:T[],now=Date.now()):{events:Array<T|AgentEvent>;outputPending:boolean}{
  const wait=OUTPUT_WAIT_MS[task.status as keyof typeof OUTPUT_WAIT_MS];
  if(!wait)return{events,outputPending:false};
  let start=0;
  for(let index=events.length-1;index>=0;index--){const event=events[index]!;if(event.type==="task_started"||event.type==="message"&&event.metadata?.role==="user"){start=index+1;break;}}
  const turn=events.slice(start),closed=turn.some(event=>event.type==="task_completed"||event.type==="task_failed"||event.type==="task_stopped");
  const interrupted=Boolean(task.metadata?.interruptionCause),age=now-Date.parse(task.updatedAt);
  const outputPending=!closed&&!interrupted&&!(age>wait);
  const answer=task.status==="completed"?task.result?.trim():"";
  if(!answer)return{events,outputPending};
  const itemOf=(event:AgentEvent)=>String((event as AgentEvent&{itemId?:string|null}).itemId??event.metadata?.itemId??"");
  const plain=(text:string)=>text.replace(/\s+/g," ").trim(),wanted=plain(answer);
  const complete=turn.filter(event=>event.type==="message_completed"||event.type==="message"&&event.metadata?.role==="agent");
  const done=new Set(complete.map(itemOf)),pieces=new Map<string,string>();
  for(const event of turn)if(event.type==="message_delta"&&!(done.has(itemOf(event))&&itemOf(event)))pieces.set(itemOf(event),(pieces.get(itemOf(event))??"")+event.content);
  if([...complete.map(event=>event.content),...pieces.values()].some(text=>plain(text).includes(wanted)))return{events,outputPending};
  // A complete answer that merely differs from the reported one is left alone.
  const fragments=new Set([...pieces].filter(([,text])=>wanted.includes(plain(text))).map(([item])=>item));
  if(closed&&!fragments.size&&complete.length)return{events,outputPending};
  const kept=turn.filter(event=>event.type!=="message_delta"||done.has(itemOf(event))&&itemOf(event)||!fragments.has(itemOf(event)));
  const at=kept.findIndex(event=>event.type==="task_completed"),final={...normalizeAgentEvent({type:"message",content:answer,status:task.status,timestamp:task.updatedAt,metadata:{role:"agent",section:"result",replacesItems:[...fragments]}},task.provider),taskId:task.id} as AgentEvent;
  kept.splice(at<0?kept.length:at,0,final as T);
  return{events:[...events.slice(0,start),...kept],outputPending};
}
