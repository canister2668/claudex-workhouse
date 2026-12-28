import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { relativePathInfo, unifiedLineDiff } from "./diff.js";
import {providerOutputBlockId} from "./provider-output-block.js";
import {claudeAgentNotificationEvents,claudeAgentStartedEvent,claudeAgentToolResultEvent,isClaudeAgentTool} from "./claude-subagents.js";

// Parses a local Claude Code session transcript (~/.claude/projects/<slug>/<id>.jsonl)
// into the same AgentEvent shapes the live worker emits, so external sessions render
// with the identical conversation UI (user turns, assistant text, diffs, commands).

const EDIT_TOOLS = new Set(["Edit", "MultiEdit", "Write", "NotebookEdit"]);
export const CLAUDE_TRANSCRIPT_TAIL_BYTES=4*1024*1024;
export const CLAUDE_TRANSCRIPT_MIN_TURNS=12;
export const CLAUDE_TRANSCRIPT_MAX_TURNS=24;
export const CLAUDE_TRANSCRIPT_MAX_BYTES=24*1024*1024;
export const CLAUDE_TRANSCRIPT_EVENT_CONTENT_BYTES=64*1024;
const CLAUDE_TRANSCRIPT_MAX_LINES=6000;
const CLAUDE_TRANSCRIPT_MAX_EVENTS=1500;
export type ClaudeTranscriptTruncation={before:true;droppedTurns:number|null;droppedBytes:number};
export type ClaudeTranscriptResult={events:any[];truncated?:ClaudeTranscriptTruncation;windowBytes:number;turns:number};
const transcriptCache=new Map<string,{dev:number;ino:number;size:number;mtimeMs:number;result:ClaudeTranscriptResult;usedAt:number}>();

// Claude Code names a project folder after its working directory. On Windows
// every character outside [A-Za-z0-9] becomes `-` (`C:\Users\me\proj` ->
// `C--Users-me-proj`); the Linux form only ever differed at `/`.
export function projectSlug(realPath: string, platform: NodeJS.Platform = process.platform) { return platform === "win32" ? realPath.replace(/[^a-zA-Z0-9]/g, "-") : realPath.replaceAll("/", "-"); }
export function transcriptFile(realPath: string, sessionId: string) {
  const home=process.env.HOME || os.homedir();
  return path.join(home, ".claude", "projects", projectSlug(realPath), `${sessionId}.jsonl`);
}

export function transcriptProjectsRoot() {
  return path.join(process.env.HOME || os.homedir(), ".claude", "projects");
}

// The Claude CLI derives its project slug from the working directory the process
// actually started in, which is not always the task's recorded cwd. When those
// disagree the slug path misses and callers used to silently fall back to a
// single-turn stream replay. Session IDs are unique across the store, so locate
// the transcript by ID before giving up.
export function resolveTranscriptFile(realPath: string, sessionId: string) {
  const expected=transcriptFile(realPath, sessionId);
  if(fs.existsSync(expected))return expected;
  const name=`${sessionId}.jsonl`;
  if(!/^[0-9A-Za-z][0-9A-Za-z._-]*$/.test(sessionId)||sessionId.includes("..")) return expected;
  const root=transcriptProjectsRoot();
  let entries:fs.Dirent[];
  try{entries=fs.readdirSync(root,{withFileTypes:true});}catch{return expected;}
  let best:{file:string;mtimeMs:number}|null=null;
  for(const entry of entries){
    if(!entry.isDirectory())continue;
    const candidate=path.join(root,entry.name,name);
    let stat:fs.Stats;
    try{stat=fs.lstatSync(candidate);}catch{continue;}
    if(!stat.isFile())continue;
    if(!best||stat.mtimeMs>best.mtimeMs)best={file:candidate,mtimeMs:stat.mtimeMs};
  }
  return best?best.file:expected;
}

// Tool and command output is folded away in the conversation, yet it made up
// most of a transcript response: a dozen turns could ship 1.2MB of output
// nobody expanded. Responses carry the head and tail (the tail is where build
// progress reads its latest line); the full text loads on demand by outputRef.
export const CLAUDE_TRANSCRIPT_OUTPUT_PREVIEW_BYTES=4*1024;
const OUTPUT_PREVIEW_TYPES=new Set(["tool_completed","command_completed"]);
const OUTPUT_PREVIEW_MARKER="\n…\n";
export function previewTranscriptOutputs<T extends {type:string;content:string;metadata?:Record<string,unknown>}>(events:T[],limit=CLAUDE_TRANSCRIPT_OUTPUT_PREVIEW_BYTES):T[]{
  return events.map(event=>{
    if(!OUTPUT_PREVIEW_TYPES.has(event.type)||typeof event.metadata?.outputRef!=="string")return event;
    const bytes=Buffer.byteLength(event.content,"utf8");
    if(bytes<=limit)return event;
    const buffer=Buffer.from(event.content,"utf8"),half=Math.floor(limit/2);
    const head=buffer.subarray(0,half).toString("utf8").replace(/\uFFFD$/u,""),tail=buffer.subarray(buffer.length-half).toString("utf8").replace(/^\uFFFD/u,"");
    return{...event,content:`${head}${OUTPUT_PREVIEW_MARKER}${tail}`,metadata:{...event.metadata,outputPreview:true,outputBytes:bytes}};
  });
}

export function claudeTranscriptOutput(file:string,cwd:string|null,outputRef:string,turns?:number){
  const find=(requested?:number)=>claudeTranscriptEvents(file,cwd,{turns:requested}).events.find(event=>OUTPUT_PREVIEW_TYPES.has(event.type)&&event.metadata?.outputRef===outputRef);
  // An active session may have rolled the requested window forward since the
  // preview was served; the widest window still holds recently shown output.
  return find(turns)??(turns===CLAUDE_TRANSCRIPT_MAX_TURNS?undefined:find(CLAUDE_TRANSCRIPT_MAX_TURNS))??null;
}

function truncateEventContent(event:any){
  const content=typeof event.content==="string"?event.content:"",bytes=Buffer.byteLength(content,"utf8");
  if(bytes<=CLAUDE_TRANSCRIPT_EVENT_CONTENT_BYTES)return event;
  const shortened=Buffer.from(content,"utf8").subarray(0,CLAUDE_TRANSCRIPT_EVENT_CONTENT_BYTES).toString("utf8").replace(/\uFFFD$/u,"");
  return{...event,content:shortened,metadata:{...(event.metadata??{}),truncatedBytes:bytes-Buffer.byteLength(shortened,"utf8")}};
}

function toolEvent(part: any, cwd: string | null, bashCommandsByToolId:Map<string,string>, agentToolIds:Set<string>, timestamp?: string) {
  const name = part.name || "tool";
  const input = part.input || {};
  const events: any[] = [];
  const time=timestamp?{timestamp}:{};
  if (isClaudeAgentTool(name)) {
    if(typeof part.id==="string"&&part.id)agentToolIds.add(part.id);
    events.push(claudeAgentStartedEvent(part,time));
    return events;
  }
  if (EDIT_TOOLS.has(name)) {
    const changes = name === "MultiEdit" ? (input.edits || []).map((e: any) => ({ file: input.file_path, old: e.old_string, new: e.new_string }))
      : name === "Write" ? [{ file: input.file_path, old: "", new: input.content ?? "" }]
      : [{ file: input.file_path, old: input.old_string ?? "", new: input.new_string ?? "" }];
    for (const ch of changes) {
      const d = unifiedLineDiff(ch.old, ch.new);
      const resolved=relativePathInfo(ch.file,cwd??undefined);events.push(truncateEventContent({ type: "file_change_started", content: d.text, toolName: name, itemId: part.id ?? null, ...time, metadata: { path: resolved.path, pathBase:resolved.pathBase, tool: name, additions: d.additions, deletions: d.deletions } }));
    }
    return events;
  }
  if (name === "Bash") {
    const command=String(input.command??""),itemId=typeof part.id==="string"?part.id:null;
    if(itemId&&command)bashCommandsByToolId.set(itemId,command);
    events.push({type:"command_started",content:command,toolName:name,itemId,...time,metadata:{command,description:input.description??null,source:"provider"}});
    return events;
  }
  const detail = input.file_path ?? input.pattern ?? input.query ?? input.url ?? input.description ?? "";
  events.push({ type: "tool_started", content: typeof detail === "string" && detail ? `${name}: ${detail}` : name, toolName: name, itemId: part.id ?? null, ...time, metadata: {} });
  return events;
}

function userTurn(entry:any){
  if(entry?.type!=="user"||entry.isMeta===true)return false;
  const content=entry.message?.content;
  if(typeof content==="string")return Boolean(content.trim()&&!content.startsWith("<"));
  return(Array.isArray(content)?content:[]).some((part:any)=>part?.type==="text"&&typeof part.text==="string"&&part.text.trim()&&!part.text.startsWith("<"));
}

function emittedEventCount(entry:any){
  if(!entry||entry.isSidechain)return 0;
  if((entry.type==="system"&&entry.subtype==="compact_boundary")||entry.type==="compact_boundary")return 1;
  if(entry.type==="user"){
    if(entry.isMeta===true)return 0;
    const content=entry.message?.content;
    if(typeof content==="string")return content.trim()&&!content.startsWith("<")||content.startsWith("<task-notification>")?1:0;
    return(Array.isArray(content)?content:[]).reduce((count:number,part:any)=>count+(
      part?.type==="text"&&typeof part.text==="string"&&part.text.trim()&&!part.text.startsWith("<")||part?.type==="tool_result"?1:0
    ),0);
  }
  if(entry.type!=="assistant")return 0;
  return(Array.isArray(entry.message?.content)?entry.message.content:[]).reduce((count:number,part:any)=>{
    if(part?.type==="text"&&part.text)return count+1;
    if(part?.type!=="tool_use")return count;
    return count+(part.name==="MultiEdit"&&Array.isArray(part.input?.edits)?part.input.edits.length:1);
  },0);
}

function parseLines(raw:string){
  let offset=0;
  return raw.split("\n").flatMap((line)=>{
    const start=offset;offset+=Buffer.byteLength(line,"utf8")+1;
    if(!line)return[];
    try{return[{line,entry:JSON.parse(line),offset:start}];}catch{return[{line,entry:null,offset:start}];}
  });
}

function transcriptParent(entry:any){
  // A compaction boundary restarts the chain (parentUuid null) but keeps the
  // logical link, so following it still reaches the turn it summarized.
  const parent=entry?.parentUuid??entry?.logicalParentUuid;
  return typeof parent==="string"&&parent?parent:null;
}

// Editing an earlier input resumes the session at that input's parent, so the
// CLI appends the replacement prompt as a sibling of the original and the file
// keeps both branches. Only the newest sibling is live: earlier siblings and
// everything chained under them are the abandoned branch. Pruning is limited to
// genuine prompt forks so ordinary linear sessions are returned untouched.
export function pruneAbandonedTranscriptBranches<T extends {entry:any}>(items:T[]):T[]{
  const promptsByParent=new Map<string,string[]>();
  for(const item of items){
    const entry=item.entry;if(!entry||entry.isSidechain||!userTurn(entry)||typeof entry.uuid!=="string")continue;
    const parent=transcriptParent(entry);if(!parent)continue;
    const siblings=promptsByParent.get(parent);if(siblings)siblings.push(entry.uuid);else promptsByParent.set(parent,[entry.uuid]);
  }
  const abandoned=new Set<string>();
  for(const siblings of promptsByParent.values())if(siblings.length>1)for(const uuid of siblings.slice(0,-1))abandoned.add(uuid);
  if(!abandoned.size)return items;
  const byUuid=new Map<string,any>();
  for(const item of items)if(typeof item.entry?.uuid==="string")byUuid.set(item.entry.uuid,item.entry);
  const memo=new Map<string,boolean>();
  const isAbandoned=(start:string)=>{
    const path:string[]=[];let current:string|null=start,result=false;
    while(current){
      const known=memo.get(current);if(known!==undefined){result=known;break;}
      if(abandoned.has(current)){result=true;break;}
      path.push(current);
      const entry=byUuid.get(current);if(!entry)break;
      current=transcriptParent(entry);
      if(path.length>byUuid.size)break;
    }
    for(const uuid of path)memo.set(uuid,result);
    return result;
  };
  return items.filter(item=>typeof item.entry?.uuid!=="string"||!isAbandoned(item.entry.uuid));
}

export type ClaudeRewindPoint={sessionId:string;targetUuid:string;resumeAt:string|null;prompt:string;timestamp:string|null};

// Resolves the chain entry a truncating resume keeps when the user prompt
// `targetUuid` is replaced. The prompt must be a real user input on the live
// branch; a null resumeAt means it is the first input of the session.
export function claudeRewindPoint(file:string,targetUuid:string):ClaudeRewindPoint{
  const fail=(message:string,code:string,statusCode=409)=>Object.assign(new Error(message),{statusCode,code});
  let raw:string;
  try{raw=fs.readFileSync(file,"utf8");}catch{throw fail("The Claude session transcript could not be read.","REWIND_TRANSCRIPT_UNAVAILABLE");}
  const items=pruneAbandonedTranscriptBranches(parseLines(raw));
  const item=items.find(candidate=>candidate.entry?.uuid===targetUuid);
  if(!item)throw fail("The selected input is not part of the current conversation branch.","REWIND_TARGET_NOT_FOUND",404);
  const entry=item.entry;
  if(entry.isSidechain||!userTurn(entry))throw fail("Only a user input can be edited.","REWIND_TARGET_NOT_INPUT");
  const content=entry.message?.content;
  const prompt=typeof content==="string"?content:(Array.isArray(content)?content:[]).filter((part:any)=>part?.type==="text"&&typeof part.text==="string").map((part:any)=>part.text).join("\n");
  return{sessionId:path.basename(file,path.extname(file)),targetUuid,resumeAt:transcriptParent(entry),prompt,timestamp:typeof entry.timestamp==="string"?entry.timestamp:null};
}

const promptText=(entry:any)=>{const content=entry?.message?.content;return typeof content==="string"?content:(Array.isArray(content)?content:[]).filter((part:any)=>part?.type==="text"&&typeof part.text==="string").map((part:any)=>part.text).join("\n");};
// What a request looks like in the transcript: instructions may surround it and
// attachment paths differ per computer, so its first line stands for it.
const requestKey=(text:string)=>(text.split("\n").map(line=>line.trim()).find(Boolean)??"").slice(0,80);
const REQUEST_TIME_TOLERANCE_MS=10*60_000;

/**
 * Finds an input by what was asked instead of by its transcript entry, for a
 * session on another computer whose transcript the server cannot read.
 * `requests` holds that input and every later one, oldest first. They are
 * matched from the end, so equal words asked twice stay apart.
 */
export function claudeInputUuid(file:string,requests:string[],startedAt:string):string{
  const fail=(message:string,code:string,statusCode=409)=>Object.assign(new Error(message),{statusCode,code});
  let raw:string;
  try{raw=fs.readFileSync(file,"utf8");}catch{throw fail("The Claude session transcript could not be read.","REWIND_TRANSCRIPT_UNAVAILABLE");}
  const inputs=pruneAbandonedTranscriptBranches(parseLines(raw)).map(item=>item.entry).filter(entry=>entry&&!entry.isSidechain&&entry.isMeta!==true&&typeof entry.uuid==="string"&&userTurn(entry));
  const notFound=()=>fail("The selected input was not found in the Claude session on that computer.","REWIND_TARGET_NOT_FOUND",404);
  let end=inputs.length;
  for(let index=requests.length-1;index>=0;index--){
    const key=requestKey(requests[index]!);let at=end-1;
    while(at>=0&&!(key&&promptText(inputs[at]).includes(key)))at--;
    if(index>0){if(at>=0)end=at;continue;}
    if(at<0)throw notFound();
    const apart=Math.abs(Date.parse(inputs[at].timestamp??"")-Date.parse(startedAt));
    if(Number.isFinite(apart)&&apart>REQUEST_TIME_TOLERANCE_MS)throw notFound();
    return inputs[at].uuid;
  }
  throw notFound();
}

export function claudeTranscriptEvents(file: string, cwd: string | null, options:{turns?:number}={}):ClaudeTranscriptResult {
  const requestedTurns=Math.max(CLAUDE_TRANSCRIPT_MIN_TURNS,Math.min(CLAUDE_TRANSCRIPT_MAX_TURNS,Math.floor(options.turns??CLAUDE_TRANSCRIPT_MIN_TURNS)));
  const cacheKey=`${file}\0${cwd??""}\0${requestedTurns}`;let descriptor:number|undefined,raw="",rawStart=0,parsedWindow:ReturnType<typeof parseLines>=[],stat:fs.Stats|undefined,start=0;
  try {
    descriptor=fs.openSync(file,"r");stat=fs.fstatSync(descriptor);const cached=transcriptCache.get(cacheKey);
    if(cached&&cached.dev===stat.dev&&cached.ino===stat.ino&&cached.size===stat.size&&cached.mtimeMs===stat.mtimeMs){cached.usedAt=Date.now();return cached.result;}
    let windowBytes=Math.min(stat.size,CLAUDE_TRANSCRIPT_TAIL_BYTES,CLAUDE_TRANSCRIPT_MAX_BYTES);
    while(true){
      start=Math.max(0,stat.size-windowBytes);const buffer=Buffer.allocUnsafe(stat.size-start);let read=0;
      while(read<buffer.length){const count=fs.readSync(descriptor,buffer,read,Math.min(CLAUDE_TRANSCRIPT_TAIL_BYTES,buffer.length-read),start+read);if(!count)break;read+=count;}
      const newline=start>0?buffer.subarray(0,read).indexOf(0x0a):-1,contentOffset=start>0?(newline>=0?newline+1:read):0;
      rawStart=start+contentOffset;raw=buffer.subarray(contentOffset,read).toString("utf8");
      parsedWindow=parseLines(raw);
      if(parsedWindow.filter(item=>userTurn(item.entry)).length>=requestedTurns||start===0||windowBytes>=CLAUDE_TRANSCRIPT_MAX_BYTES)break;
      const nextWindow=Math.min(stat.size,CLAUDE_TRANSCRIPT_MAX_BYTES,windowBytes+CLAUDE_TRANSCRIPT_TAIL_BYTES);
      windowBytes=stat.size-nextWindow<CLAUDE_TRANSCRIPT_TAIL_BYTES?Math.min(stat.size,CLAUDE_TRANSCRIPT_MAX_BYTES):nextWindow;
    }
  } catch { transcriptCache.delete(cacheKey);return{events:[],windowBytes:0,turns:0}; }
  finally{if(descriptor!==undefined)try{fs.closeSync(descriptor);}catch{}}
  let parsed=pruneAbandonedTranscriptBranches(parsedWindow),lineLimited=false;
  if(parsed.length>CLAUDE_TRANSCRIPT_MAX_LINES){parsed=parsed.slice(-CLAUDE_TRANSCRIPT_MAX_LINES);lineLimited=true;}
  const turnIndexes=parsed.map((item,index)=>userTurn(item.entry)?index:-1).filter(index=>index>=0);
  // Preserve every complete turn already present in a partial tail when it is
  // within the 24-turn safety bound. A whole-file or denser tail is paged to
  // the requested 12/24 turns so the explicit expansion remains meaningful.
  const selectedTurns=start===0||turnIndexes.length>CLAUDE_TRANSCRIPT_MAX_TURNS?requestedTurns:CLAUDE_TRANSCRIPT_MAX_TURNS;
  let selectedStart=turnIndexes.length>selectedTurns
    ?turnIndexes.at(-selectedTurns)!
    :(rawStart>0||lineLimited)&&turnIndexes.length
      ?turnIndexes[0]!
      :0;
  let selected=parsed.slice(selectedStart),droppedTurnsInWindow=turnIndexes.filter(index=>index<selectedStart).length;
  // Keep the emitted-event cap turn-aligned. One JSONL assistant row can emit
  // many cards (notably MultiEdit), so a line-count bound followed by an event
  // tail slice would still cut through the first retained turn.
  let selectedEventCount=selected.reduce((count,item)=>count+emittedEventCount(item.entry),0);
  while(selectedStart<parsed.length&&selectedEventCount>CLAUDE_TRANSCRIPT_MAX_EVENTS){
    const nextTurn=turnIndexes.find(index=>index>selectedStart);if(nextTurn===undefined)break;
    selectedStart=nextTurn;selected=parsed.slice(selectedStart);droppedTurnsInWindow=turnIndexes.filter(index=>index<selectedStart).length;
    selectedEventCount=selected.reduce((count,item)=>count+emittedEventCount(item.entry),0);
  }
  const droppedBytes=selectedStart===0?rawStart:rawStart+(selected[0]?.offset??0);
  const exactDroppedTurns=start===0&&!lineLimited?droppedTurnsInWindow:null;
  const lines=selected;
  const events: any[] = [];
  const transcriptThreadId=path.basename(file,path.extname(file));
  const completedBlocks=new Map<string,number>();
  const bashCommandsByToolId=new Map<string,string>();
  const agentToolIds=new Set<string>(),agentToolByAgentId=new Map<string,string>();
  for (const parsedLine of lines) {
    const entry=parsedLine.entry;if(!entry)continue;
    if (entry.isSidechain) continue;
    const timestamp=typeof entry.timestamp==="string"?entry.timestamp:undefined,time=timestamp?{timestamp}:{};
    if ((entry.type === "system" && entry.subtype === "compact_boundary") || entry.type === "compact_boundary") {
      const compactMetadata=entry.compactMetadata&&typeof entry.compactMetadata==="object"
        ?entry.compactMetadata
        :entry.compact_metadata&&typeof entry.compact_metadata==="object"
          ?entry.compact_metadata
          :{};
      const nativeTrigger=compactMetadata.trigger,trigger=nativeTrigger==="auto"?"auto":nativeTrigger==="manual"?"manual":null;
      const nativeItemId=typeof entry.uuid==="string"&&entry.uuid?entry.uuid:typeof entry.id==="string"&&entry.id?entry.id:null;
      const preTokens=Number(compactMetadata.preTokens??compactMetadata.pre_tokens);
      events.push({
        type:"context_compaction",
        content:`Claude context ${trigger==="auto"?"automatically ":""}compacted.`,
        itemId:nativeItemId,
        ...time,
        metadata:{
          nativeType:entry.type,
          subtype:entry.subtype??null,
          trigger,
          preTokens:Number.isFinite(preTokens)?preTokens:null,
          ...(nativeItemId?{itemId:nativeItemId}:{}),
          ...(transcriptThreadId?{threadId:transcriptThreadId}:{})
        }
      });
    } else if (entry.type === "user") {
      if(entry.isMeta===true)continue;
      const content = entry.message?.content;
      // The transcript UUID identifies this input for an in-place edit.
      const inputAnchor=typeof entry.uuid==="string"&&entry.uuid?{transcriptUuid:entry.uuid}:{};
      if (typeof content === "string") {
        if (content.trim() && !content.startsWith("<")) events.push({ type: "message", content, ...time, metadata: { role: "user", ...inputAnchor } });
        else if (agentToolIds.size) events.push(...claudeAgentNotificationEvents(content,agentToolByAgentId,agentToolIds,time).map(truncateEventContent));
        continue;
      }
      for (const part of Array.isArray(content) ? content : []) {
        if (part.type === "text" && part.text?.trim() && !part.text.startsWith("<")) events.push({ type: "message", content: part.text, ...time, metadata: { role: "user", ...inputAnchor } });
        else if (part.type === "tool_result") {
          const itemId=typeof part.tool_use_id==="string"?part.tool_use_id:null,command=itemId?bashCommandsByToolId.get(itemId):undefined,isError=Boolean(part.is_error),result=typeof part.content==="string"?part.content:JSON.stringify(part.content??"");
          if(itemId)bashCommandsByToolId.delete(itemId);
          if(itemId&&agentToolIds.has(itemId)){const agentEvent=claudeAgentToolResultEvent(part,entry.toolUseResult,time);if(typeof agentEvent.metadata.agentId==="string")agentToolByAgentId.set(agentEvent.metadata.agentId,itemId);events.push(truncateEventContent(agentEvent));}
          else if(command)events.push(truncateEventContent({type:"command_completed",content:result,status:isError?"failed":"completed",toolName:"Bash",itemId,...time,metadata:{command,isError,ok:!isError,source:"provider",...(itemId?{outputRef:itemId}:{})}}));
          else events.push(truncateEventContent({type:"tool_completed",content:result,itemId,...time,metadata:{isError,...(itemId?{outputRef:itemId}:{})}}));
        }
      }
    } else if (entry.type === "assistant") {
      for (const part of entry.message?.content ?? []) {
        if (part.type === "text" && part.text) {
          const callId=typeof entry.message?.id==="string"?entry.message.id:"",ordinal=completedBlocks.get(callId)??0,itemId=providerOutputBlockId(callId,ordinal);
          if(callId)completedBlocks.set(callId,ordinal+1);
          events.push({ type:"message_completed", content:part.text, itemId, threadId:transcriptThreadId, ...time, metadata:{...(itemId?{itemId}:{}),threadId:transcriptThreadId} });
        }
        else if (part.type === "tool_use") events.push(...toolEvent(part,cwd,bashCommandsByToolId,agentToolIds,timestamp));
      }
    }
  }
  const result:ClaudeTranscriptResult={events,windowBytes:(stat?.size??0)-start,turns:turnIndexes.length-droppedTurnsInWindow,...(droppedBytes>0?{truncated:{before:true,droppedTurns:exactDroppedTurns,droppedBytes}}:{})};
  if(stat)transcriptCache.set(cacheKey,{dev:stat.dev,ino:stat.ino,size:stat.size,mtimeMs:stat.mtimeMs,result,usedAt:Date.now()});
  if(transcriptCache.size>32)for(const[key]of [...transcriptCache.entries()].sort((a,b)=>a[1].usedAt-b[1].usedAt).slice(0,transcriptCache.size-32))transcriptCache.delete(key);
  return result;
}
