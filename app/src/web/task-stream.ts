import type { AgentEvent } from "./events";

export type TaskStreamProvider="codex"|"claude"|"deepseek"|"ollama"|"antigravity"|"grok";
export type TaskStreamStatus="connecting"|"live"|"delayed"|"ended";
export type TaskStreamResync={reason?:string;latestSequence?:number};
export type TaskStreamSubscription={
  provider:TaskStreamProvider;
  taskId:string;
  after?:number;
  replay?:boolean;
  onEvent:(event:AgentEvent)=>void;
  onResync?:(value:TaskStreamResync)=>void;
  onStatus?:(status:TaskStreamStatus)=>void;
};

type Subscriber=TaskStreamSubscription&{cursor:number};
type Entry={
  key:string;
  provider:TaskStreamProvider;
  taskId:string;
  cursor:number;
  status:TaskStreamStatus;
  source:EventSource|null;
  retry:number;
  openedAt:number;
  lingerTimer:ReturnType<typeof setTimeout>|null;
  retryTimer:ReturnType<typeof setTimeout>|null;
  buffer:AgentEvent[];
  subscribers:Set<Subscriber>;
  terminal:boolean;
  tail:boolean;
};

const entries=new Map<string,Entry>();
const BUFFER_LIMIT=500;
// The avatar dock follows whichever task was updated last, and views hand a
// stream to each other. Closing at once made every such switch a new connection.
export const TASK_STREAM_LINGER_MS=15_000;
// A connection that opens and drops again must keep backing off.
export const TASK_STREAM_STABLE_MS=10_000;
const keyFor=(provider:TaskStreamProvider,taskId:string)=>`${provider}:${taskId}`;
const sequenceOf=(event:AgentEvent)=>Number.isSafeInteger(Number(event.sequence))?Math.max(0,Number(event.sequence)):0;

export function taskStreamRetryDelay(attempt:number){
  return Math.min(30_000,1_000*2**Math.min(5,Math.max(0,attempt)));
}

function setStatus(entry:Entry,status:TaskStreamStatus){
  entry.status=status;
  for(const subscriber of entry.subscribers)subscriber.onStatus?.(status);
}

function clearRetry(entry:Entry){
  if(entry.retryTimer)clearTimeout(entry.retryTimer);
  entry.retryTimer=null;
}

function clearLinger(entry:Entry){
  if(entry.lingerTimer)clearTimeout(entry.lingerTimer);
  entry.lingerTimer=null;
}

function destroy(entry:Entry){
  clearRetry(entry);
  clearLinger(entry);
  entry.source?.close();
  entry.source=null;
  entries.delete(entry.key);
}

// The emotion and live-update streams already hold two persistent connections.
// On HTTP/1 leave room for interactive requests even with many active cards.
// The task list keeps updating parked subscribers via the normal snapshot poll.
function streamBudget(){
  const navigation=globalThis.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming|undefined;
  return navigation?.nextHopProtocol?.startsWith("http/1")?1:8;
}

function rebalance(){
  const budget=streamBudget();
  const priority=(entry:Entry)=>{
    if(!entry.subscribers.size)return -1;
    let value=0;
    for(const sub of entry.subscribers){
      if(sub.replay!==false)return 2;
      if(sub.onResync)value=1;
    }
    return value;
  };
  const pending=[...entries.values()].filter(entry=>!entry.terminal&&(entry.subscribers.size||entry.source)&&!entry.retryTimer)
    // Between equals an open connection keeps its place: swapping only reconnects.
    .sort((a,b)=>priority(b)-priority(a)||Number(Boolean(b.source))-Number(Boolean(a.source)));
  for(const entry of pending.slice(budget)){
    if(!entry.subscribers.size){destroy(entry);continue;}
    entry.source?.close();
    entry.source=null;
    if(entry.status!=="delayed")setStatus(entry,"delayed");
  }
  for(const entry of pending.slice(0,budget))connect(entry);
}

function restartForReplay(entry:Entry,after:number){
  clearRetry(entry);
  entry.source?.close();
  entry.source=null;
  entry.cursor=after;
  entry.tail=false;
  entry.buffer=[];
  entry.retry=0;
}

function scheduleReconnect(entry:Entry){
  if(!entry.subscribers.size||entry.retryTimer)return;
  setStatus(entry,"delayed");
  const delay=taskStreamRetryDelay(entry.retry++);
  entry.retryTimer=setTimeout(()=>{entry.retryTimer=null;rebalance();},delay);
  rebalance();
}

function connect(entry:Entry){
  if(entry.terminal||!entry.subscribers.size||entry.source)return;
  clearRetry(entry);
  setStatus(entry,"connecting");
  const query=entry.tail?`tail=1`:`after=${entry.cursor}`;
  const source=new EventSource(`/api/tasks/${entry.provider}/${encodeURIComponent(entry.taskId)}/events/stream?${query}`);
  entry.source=source;
  source.addEventListener("open",()=>{
    if(entry.source!==source)return;
    entry.openedAt=Date.now();
    setStatus(entry,"live");
  });
  // Where a tail starts, so a detail view that already read that far can join it.
  source.addEventListener("position",message=>{
    if(entry.source!==source||!entry.tail)return;
    try{
      const latest=Number(JSON.parse((message as MessageEvent).data).latestSequence);
      if(Number.isSafeInteger(latest)&&latest>=entry.cursor){entry.cursor=latest;entry.tail=false;}
    }catch{}
  });
  source.addEventListener("agent-event",message=>{
    if(entry.source!==source)return;
    try{
      const event=JSON.parse((message as MessageEvent).data) as AgentEvent,sequence=sequenceOf(event);
      if(sequence&&sequence<=entry.cursor)return;
      if(sequence)entry.cursor=sequence;
      if(sequence)entry.tail=false;
      entry.buffer.push(event);
      if(entry.buffer.length>BUFFER_LIMIT)entry.buffer=entry.buffer.slice(-BUFFER_LIMIT);
      for(const subscriber of entry.subscribers){
        if(sequence&&sequence<=subscriber.cursor)continue;
        if(sequence)subscriber.cursor=sequence;
        subscriber.onEvent(event);
      }
    }catch{}
  });
  source.addEventListener("resync",message=>{
    if(entry.source!==source)return;
    let value:TaskStreamResync={reason:"server-resync"};
    try{value=JSON.parse((message as MessageEvent).data) as TaskStreamResync;}catch{}
    const latest=Number(value.latestSequence);
    if(Number.isSafeInteger(latest)&&latest>=0)entry.cursor=Math.max(entry.cursor,latest);
    entry.buffer=[];
    setStatus(entry,"delayed");
    for(const subscriber of entry.subscribers){subscriber.cursor=Math.max(subscriber.cursor,entry.cursor);subscriber.onResync?.(value);}
  });
  source.addEventListener("stream-end",()=>{
    if(entry.source!==source)return;
    entry.terminal=true;
    source.close();
    entry.source=null;
    if(!entry.subscribers.size){destroy(entry);rebalance();return;}
    setStatus(entry,"ended");
    // A tail subscription can start after the terminal event. The server
    // closes only after its status check, but the outcome may also be failure.
    for(const subscriber of [...entry.subscribers]){
      subscriber.onResync?.({reason:"stream-end",latestSequence:entry.cursor});
    }
    rebalance();
  });
  source.onerror=()=>{
    if(entry.source!==source)return;
    source.close();
    entry.source=null;
    if(!entry.subscribers.size){destroy(entry);return;}
    if(entry.openedAt&&Date.now()-entry.openedAt>=TASK_STREAM_STABLE_MS)entry.retry=0;
    entry.openedAt=0;
    if(!entry.terminal)scheduleReconnect(entry);
  };
}

export function subscribeTaskStream(options:TaskStreamSubscription){
  const key=keyFor(options.provider,options.taskId),after=Math.max(0,Number(options.after)||0),replay=options.replay!==false;
  let entry=entries.get(key);
  if(!entry){
    entry={key,provider:options.provider,taskId:options.taskId,cursor:after,status:"connecting",source:null,retry:0,openedAt:0,lingerTimer:null,retryTimer:null,buffer:[],subscribers:new Set(),terminal:false,tail:!replay};
    entries.set(key,entry);
  }
  clearLinger(entry);
  entry.terminal=false;
  const subscriber:Subscriber={...options,cursor:replay?after:entry.cursor};
  entry.subscribers.add(subscriber);
  const buffered=replay?entry.buffer.filter(event=>sequenceOf(event)>after):[];
  const first=sequenceOf(buffered[0]??({} as AgentEvent));
  // A status-only subscriber (the avatar dock) can reconnect with a cursor
  // ahead of a detail view while the old replay buffer has already gone
  // away. Rewind the one shared source instead of leaving the late subscriber
  // attached to a healthy-looking stream that can never deliver its gap.
  if(replay&&(entry.tail||(entry.cursor>after&&(!buffered.length||first>after+1))))restartForReplay(entry,after);
  else for(const event of buffered){const sequence=sequenceOf(event);if(sequence)subscriber.cursor=sequence;subscriber.onEvent(event);}
  // A joining subscriber can know a newer position than the shared source.
  // Only its own cursor should skip those events.
  subscriber.onStatus?.(entry.status);
  rebalance();
  let active=true;
  return()=>{
    if(!active)return;
    active=false;
    entry!.subscribers.delete(subscriber);
    const left=entry!;
    if(!left.subscribers.size){
      // With one connection to spend there is nothing to keep warm.
      if(!left.source||left.terminal||streamBudget()===1)destroy(left);
      else left.lingerTimer=setTimeout(()=>{destroy(left);rebalance();},TASK_STREAM_LINGER_MS);
    }
    rebalance();
  };
}

export function resetTaskStreamsForTests(){
  for(const entry of [...entries.values()])destroy(entry);
}

export function taskStreamCountForTests(){return entries.size;}
