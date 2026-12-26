import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { normalizeAgentEvent } from "./events.js";
import type { AgentEvent, ProviderId, StreamEvent } from "./types.js";

export const STREAM_MAX_BYTES = 8 * 1024 * 1024;
export const STREAM_REPLAY_LIMIT = 2000;
export const STREAM_TTL_MS = 24 * 60 * 60 * 1000;
const STREAM_CACHE_TTL_MS = 10 * 60 * 1000;
const STREAM_CACHE_MAX_FILES = 64;
const STREAM_CACHE_MAX_SOURCE_BYTES = 64 * 1024 * 1024;
// Dropping a file that is read again right away makes that read parse all of
// it, and a few of those at once keep the server busy with nothing else. Files
// a screen follows are therefore never dropped and do not count: the number of
// streams bounds them. Files read in the last seconds, as those of running
// tasks are, may go above the limits up to the hard factor.
const STREAM_CACHE_IN_USE_MS = 10 * 1000;
const STREAM_CACHE_HARD_FACTOR = 4;

type CachedStreamFile = {
  dev:number;
  ino:number;
  offset:number;
  remainder:Buffer;
  events:StreamEvent[];
  fileChanges:StreamEvent[];
  lifecycle:StreamEvent[];
  conversation:StreamEvent[];
  firstSequence:number|null;
  lastUsed:number;
};

const streamFileCache=new Map<string,CachedStreamFile>();
export function expireStreamCache(){pruneStreamFileCache(Date.now());}

const CLAUDE_WORK_AFTER_RESULT=new Set(["turn_started","message_delta","message_completed","command_started","command_completed","tool_started","tool_completed","file_change_started","file_change_completed","agent_started","agent_progress"]);
export function staleClaudeTerminalSequences(events:ReadonlyArray<Pick<StreamEvent,"type"|"terminal"|"sequence">>){
  const pending:number[]=[],stale=new Set<number>();
  for(const event of events){
    if(event.terminal&&["task_completed","task_failed","task_stopped"].includes(event.type)){
      if(Number.isSafeInteger(event.sequence))pending.push(event.sequence);
    }else if(CLAUDE_WORK_AFTER_RESULT.has(event.type)){
      for(const sequence of pending)stale.add(sequence);
      pending.length=0;
    }
  }
  return stale;
}

export function sseResumeSequence(lastEventId:unknown,after:unknown){
  const header=Number(String(lastEventId??"").split(":").at(-1)??0),query=Number(after??0);
  return Math.max(Number.isSafeInteger(header)&&header>0?header:0,Number.isSafeInteger(query)&&query>0?query:0);
}

function fileKey(taskId: string) { return crypto.createHash("sha256").update(taskId).digest("hex"); }
export function streamFile(root: string, taskId: string) { return path.join(root, "data", "stream-events", `${fileKey(taskId)}.ndjson`); }

// On handover only the tail is needed. Grow the window only for unusually
// large events or an interrupted final append. Never restart at sequence 1
// merely because the last line was torn.
function spoolTail(file:string){
  let separator=false;
  for(const candidate of [file,file+".1"]){
    let fd:number|undefined;
    try{
      fd=fs.openSync(candidate,"r");
      const size=fs.fstatSync(fd).size;
      for(let length=Math.min(size,4096);length;length=Math.min(size,length*2)){
        const buf=Buffer.allocUnsafe(length);
        const read=fs.readSync(fd,buf,0,length,size-length);
        if(read!==length)break;
        if(candidate===file)separator=buf[length-1]!==10;
        let end=length;
        while(end>0){
          const start=buf.lastIndexOf(10,end-1)+1;
          if(start===0&&length<size)break;
          if(start<end){
            try{
              const sequence=JSON.parse(buf.toString("utf8",start,end)).sequence;
              if(Number.isSafeInteger(sequence))return {sequence,separator};
            }catch{/* skip torn records */}
          }
          end=start-1;
        }
        if(length===size)break;
      }
    }catch{/* missing file or rotation */}finally{if(fd!==undefined)fs.closeSync(fd);}
  }
  return {sequence:0,separator};
}

export class StreamSpool {
  private sequence: number;
  private separator:boolean;
  private readonly prefix:string;
  private bytes=0;
  private initialized=false;
  readonly file: string;
  constructor(root: string, readonly taskId: string, readonly provider: ProviderId) {
    this.file = streamFile(root, taskId);
    fs.mkdirSync(path.dirname(this.file), { recursive:true, mode:0o700 });
    try { fs.chmodSync(path.dirname(this.file), 0o700); } catch {}
    this.prefix=path.basename(this.file).slice(0,16);
    const tail=spoolTail(this.file);
    this.sequence=tail.sequence;
    this.separator=tail.separator;
  }

  append(value: Partial<AgentEvent> & { type:string; content?:string; threadId?:string|null; turnId?:string|null; itemId?:string|null; terminal?:boolean }) {
    try {
      // Each task has one writer. Recheck on takeover and after write errors.
      if(!this.initialized||this.bytes>=STREAM_MAX_BYTES){
        const stat=fs.statSync(this.file,{throwIfNoEntry:false});
        this.bytes=stat?.size??0;
        if(stat&&(stat.mode&0o777)!==0o600)fs.chmodSync(this.file,0o600);
        this.initialized=true;
      }
      if (this.bytes >= STREAM_MAX_BYTES) {
        fs.rmSync(`${this.file}.1`, { force:true });
        fs.renameSync(this.file, `${this.file}.1`);
        this.bytes=0;
      }
      const normalized = normalizeAgentEvent({ ...value, provider:this.provider, content:value.content ?? "" }, this.provider);
      const event: StreamEvent = {
        ...normalized,
        sequence:++this.sequence,
        eventId:`${this.prefix}:${this.sequence}`,
        taskId:this.taskId,
        threadId:value.threadId ?? null,
        turnId:value.turnId ?? null,
        itemId:value.itemId ?? null,
        terminal:Boolean(value.terminal),
        timestamp:value.timestamp ?? new Date().toISOString()
      };
      const line=(this.separator?"\n":"")+JSON.stringify(event)+"\n";
      fs.appendFileSync(this.file,line,{encoding:"utf8",mode:0o600});
      this.separator=false;
      this.bytes+=Buffer.byteLength(line);
      return event;
    } catch (error) {
      this.initialized=false;
      return { error:error instanceof Error ? error.message : String(error) };
    }
  }
}

function parseLines(buffer:Buffer,taskId:string){
  const events:StreamEvent[]=[];
  for(const line of buffer.toString("utf8").split("\n")){
    if(!line)continue;
    try{const event=JSON.parse(line) as StreamEvent;if(event.taskId===taskId)events.push(event);}catch{}
  }
  return events;
}

function pruneStreamFileCache(now:number){
  let sourceBytes=0;const idle:Array<[string,CachedStreamFile]>=[];
  for(const entry of streamFileCache){
    if(channels.has(entry[0].replace(/\.1$/,"")))continue;
    if(now-entry[1].lastUsed>STREAM_CACHE_TTL_MS)streamFileCache.delete(entry[0]);else{idle.push(entry);sourceBytes+=entry[1].offset;}
  }
  let count=idle.length;
  const within=(factor:number)=>count<=STREAM_CACHE_MAX_FILES*factor&&sourceBytes<=STREAM_CACHE_MAX_SOURCE_BYTES*factor;
  if(within(1))return;
  for(const [file,value]of idle.sort((a,b)=>a[1].lastUsed-b[1].lastUsed)){
    if(now-value.lastUsed<STREAM_CACHE_IN_USE_MS&&within(STREAM_CACHE_HARD_FACTOR))break;
    streamFileCache.delete(file);sourceBytes-=value.offset;count--;
    if(within(1))break;
  }
}

function readCachedFile(file:string,taskId:string){
  let descriptor:number|undefined;
  try{
    // Missing rotations and unchanged files are common on an idle stream.
    // Re-stat the opened descriptor on a miss to handle concurrent rotation.
    const cached=streamFileCache.get(file);
    const info=fs.statSync(file,{throwIfNoEntry:false});
    if(!info){streamFileCache.delete(file);return null;}
    if(cached&&info.dev===cached.dev&&info.ino===cached.ino&&info.size===cached.offset){
      cached.lastUsed=Date.now();
      return cached;
    }
    descriptor=fs.openSync(file,"r");
    const stat=fs.fstatSync(descriptor),previous=streamFileCache.get(file),same=Boolean(previous&&previous.dev===stat.dev&&previous.ino===stat.ino&&stat.size>=previous.offset);
    const start=same?previous!.offset:0,remaining=Math.max(0,stat.size-start),chunk=Buffer.allocUnsafe(remaining);let read=0;
    if(same&&remaining===0){previous!.lastUsed=Date.now();return previous!;}
    while(read<remaining){const count=fs.readSync(descriptor,chunk,read,remaining-read,start+read);if(!count)break;read+=count;}
    const bytes=read===chunk.length?chunk:chunk.subarray(0,read),combined=same&&previous!.remainder.length?Buffer.concat([previous!.remainder,bytes]):bytes;
    const newline=combined.lastIndexOf(10),complete=newline>=0?combined.subarray(0,newline):Buffer.alloc(0),remainder=newline>=0?combined.subarray(newline+1):combined;
    const added=complete.length?parseLines(complete,taskId):[],now=Date.now();
    const events=same?previous!.events:[];
    for(const event of added)events.push(event);
    if(events.length>STREAM_REPLAY_LIMIT)events.splice(0,events.length-STREAM_REPLAY_LIMIT);
    const fileChanges=same?previous!.fileChanges:[],lifecycle=same?previous!.lifecycle:[],conversation=same?previous!.conversation:[];
    for(const event of added){
      if(isFileChange(event))fileChanges.push(event);
      if(isLifecycle(event))lifecycle.push(event);
      if(isConversation(event))conversation.push(event);
    }
    if(fileChanges.length>1000)fileChanges.splice(0,fileChanges.length-1000);
    if(lifecycle.length>1000)lifecycle.splice(0,lifecycle.length-1000);
    if(conversation.length>1000)conversation.splice(0,conversation.length-1000);
    const value:CachedStreamFile={fileChanges,lifecycle,conversation,dev:stat.dev,ino:stat.ino,offset:start+read,remainder:Buffer.from(remainder),events,firstSequence:same?(previous!.firstSequence??added[0]?.sequence??null):(added[0]?.sequence??null),lastUsed:now};
    streamFileCache.set(file,value);pruneStreamFileCache(now);return value;
  }catch{streamFileCache.delete(file);return null;}
  finally{if(descriptor!==undefined)try{fs.closeSync(descriptor);}catch{}}
}

export function createStreamEndCheck(initialStatus:string,readStatus:()=>Promise<string|undefined>,finish:()=>void){
  const ended=(status?:string)=>status==="completed"||status==="failed"||status==="stopped";
  let deadline=ended(initialStatus)?Date.now()+2000:0;
  let nextCheck=Date.now()+5000;
  let checking=false;
  return {
    terminal(){if(!deadline)deadline=Date.now()+2000;},
    poll(){
      if(checking||Date.now()<(deadline||nextCheck))return;
      checking=true;
      return readStatus().then(status=>{
        if(!ended(status))deadline=0;
        else if(!deadline)deadline=Date.now()+2000;
        else if(Date.now()>=deadline)finish();
      }).catch(()=>{deadline=0;}).finally(()=>{checking=false;nextCheck=Date.now()+5000;});
    }
  };
}

/** Changes with every append and rotation. Costs two stat calls instead of a read. */
export function streamStamp(root:string,taskId:string){
  const file=streamFile(root,taskId);
  return [file,`${file}.1`].map(item=>{const info=fs.statSync(item,{throwIfNoEntry:false});return info?`${info.dev}:${info.ino}:${info.size}:${info.mtimeMs}`:"-";}).join("|");
}

/**
 * The next events after a position, read from the files themselves. The shared
 * reader keeps only the newest STREAM_REPLAY_LIMIT events and calls everything
 * older missed, although the files still hold it. `gap` tells that events right
 * after the position are really gone.
 */
export function readStreamBacklog(root:string,taskId:string,afterSequence:number,limit=STREAM_REPLAY_LIMIT){
  const file=streamFile(root,taskId),events:StreamEvent[]=[];
  for(const candidate of [`${file}.1`,file]){
    let text:string;try{text=fs.readFileSync(candidate,"utf8");}catch{continue;}
    for(let start=0,end:number;events.length<limit&&(end=text.indexOf("\n",start))>=0;start=end+1){
      let event:StreamEvent;try{event=JSON.parse(text.slice(start,end)) as StreamEvent;}catch{continue;}
      if(event.taskId===taskId&&event.sequence>(events.at(-1)?.sequence??afterSequence))events.push(event);
    }
    if(events.length>=limit)break;
  }
  return{events,gap:events.length>0&&events[0]!.sequence>afterSequence+1};
}

export function readStreamEvents(root: string, taskId: string, afterSequence = 0, limit = STREAM_REPLAY_LIMIT) {
  const file = streamFile(root, taskId);
  const rotated=readCachedFile(`${file}.1`,taskId),current=readCachedFile(file,taskId);
  return replayWindow(rotated,current,afterSequence,limit);
}

function replayWindow(rotated:CachedStreamFile|null,current:CachedStreamFile|null,afterSequence:number,limit:number){
  const firstSequence = rotated?.firstSequence??current?.firstSequence??null;
  const latestSequence = current?.events.at(-1)?.sequence ?? rotated?.events.at(-1)?.sequence ?? 0;
  if(afterSequence>0&&afterSequence>=latestSequence)return{events:[],firstSequence,latestSequence,replayMissed:false};
  const pending:StreamEvent[]=[];
  for(const events of [rotated?.events,current?.events]){
    if(!events?.length||events[events.length-1]!.sequence<=afterSequence)continue;
    let i=events.length;
    while(i&&events[i-1]!.sequence>afterSequence)i--;
    for(;i<events.length;i++)pending.push(events[i]!);
  }
  const boundedLimit=Math.max(1,Math.min(STREAM_REPLAY_LIMIT,limit));
  const firstCachedSequence=rotated?.events[0]?.sequence??current?.events[0]?.sequence??null;
  const replayMissed = afterSequence > 0 && ((firstSequence !== null && afterSequence < firstSequence - 1) || (firstCachedSequence!==null&&afterSequence<firstCachedSequence-1) || pending.length > boundedLimit);
  return { events:replayMissed ? [] : pending.slice(-boundedLimit), firstSequence, latestSequence, replayMissed };
}

// File edits are durable session artifacts, not transient progress. A noisy
// provider can emit more than STREAM_REPLAY_LIMIT progress events after an edit,
// so recover these sparse events from the complete bounded spool.
function isFileChange(event:StreamEvent){return event.type==="file_change_started"||event.type==="file_change_completed";}
export function readStreamFileChanges(root:string,taskId:string,limit=1000){
  const file=streamFile(root,taskId);
  const events=[`${file}.1`,file].flatMap(candidate=>{
    const cached=readCachedFile(candidate,taskId);
    if(!cached)return [];
    return cached.remainder.length?cached.fileChanges.concat(parseLines(cached.remainder,taskId).filter(isFileChange)):cached.fileChanges;
  });
  return events.slice(-Math.max(1,Math.min(1000,limit)));
}

// Keep sparse child lifecycle records available after noisy progress pushes
// them out of the normal replay window. Both files are size bounded by the
// spool rotation policy.
function isLifecycle(event:StreamEvent){return event.type==="agent_started"||event.type==="agent_progress"||event.type==="agent_completed"||event.type==="agent_failed";}
export function readStreamAgentLifecycle(root:string,taskId:string,limit=1000){
  const file=streamFile(root,taskId);
  const events=[`${file}.1`,file].flatMap(candidate=>{
    const cached=readCachedFile(candidate,taskId);
    if(!cached)return [];
    return cached.remainder.length?cached.lifecycle.concat(parseLines(cached.remainder,taskId).filter(isLifecycle)):cached.lifecycle;
  });
  return events.slice(-Math.max(1,Math.min(1000,limit)));
}

// Answers and turn borders of a task that spans several turns. Token deltas of
// the running turn alone can fill the normal replay window.
function isConversation(event:StreamEvent){return event.type==="message_completed"||event.type==="task_started"||event.terminal;}
export function readStreamConversation(root:string,taskId:string,limit=1000){
  const file=streamFile(root,taskId);
  return [`${file}.1`,file].flatMap(candidate=>readCachedFile(candidate,taskId)?.conversation??[]).slice(-Math.max(1,Math.min(1000,limit)));
}

export function mergeStreamAgentLifecycle(replay:StreamEvent[],lifecycle:StreamEvent[]){
  if(!lifecycle.length)return replay;
  const bySequence=new Map<number,StreamEvent>();
  for(const event of [...lifecycle,...replay])bySequence.set(event.sequence,event);
  return [...bySequence.values()].sort((left,right)=>left.sequence-right.sequence);
}

// A single tick reads both files once, with separate resume cursors per viewer.
type ReplayReader=(after:number)=>ReturnType<typeof readStreamEvents>;
type Subscriber=(read:ReplayReader)=>void;
const channels=new Map<string,{listeners:Set<Subscriber>;timer:ReturnType<typeof setInterval>}>();
export function followStream(root:string,taskId:string,listener:Subscriber){
  const file=streamFile(root,taskId);
  let channel=channels.get(file);
  if(!channel){
    const listeners=new Set<Subscriber>();
    const timer=setInterval(()=>{
      const rotated=readCachedFile(file+".1",taskId),current=readCachedFile(file,taskId);
      // A slow or disconnected client must not stop another viewer.
      for(const notify of listeners)notify(after=>replayWindow(rotated,current,after,STREAM_REPLAY_LIMIT));
    },250);
    timer.unref?.();
    channel={listeners,timer};
    channels.set(file,channel);
  }
  const active=channel;
  active.listeners.add(listener);
  return ()=>{
    if(active.listeners.delete(listener)&&!active.listeners.size){
      clearInterval(active.timer);
      channels.delete(file);
    }
  };
}

export async function cleanupStreamEvents(root: string) {
  const directory = path.join(root, "data", "stream-events");
  try {
    for (const name of await fs.promises.readdir(directory)) {
      const file = path.join(directory, name);
      if(!/^[a-f0-9]{64}\.ndjson(?:\.1)?$/.test(name))continue;
      const stat = await fs.promises.lstat(file).catch(()=>null);
      if(channels.has(file.replace(/\.1$/,"")))continue;
      if (stat?.isFile() && Date.now()-stat.mtimeMs > STREAM_TTL_MS){await fs.promises.rm(file,{force:true});streamFileCache.delete(file);}
    }
  } catch {}
}
