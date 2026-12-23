import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { buildCommandIdentity, buildTool, isLongJob } from "./build-command.js";
import { BuildLogParser, type BuildStage } from "./build-log.js";
import { readStreamEvents } from "./stream-events.js";
import type { StreamEvent } from "./types.js";

export type BuildSnapshot={
  id:string;taskId:string;key:string;title:string|null;tool:string;host:string|null;status:"running"|"completed"|"failed";
  stages:BuildStage[];current:number|null;total:number|null;percent:number|null;detail:string|null;latestLine:string;errorLine:string|null;
  startedAt:string;finishedAt:string|null;durationMs:number;
  /** Names the configured device runs under, found in the command or the script it starts. Never shown. */
  mentions:string[];
};
const nullableCount=z.number().int().min(0).nullable(),line=z.string().max(300);
/** A worker on another computer sends this; nothing in it is trusted further than these limits. */
export const buildSnapshotSchema=z.object({
  id:z.string().max(200),taskId:z.string().max(200),key:line,title:line.nullable(),tool:z.string().max(40),host:z.string().max(60).nullable(),status:z.enum(["running","completed","failed"]),
  stages:z.array(z.object({key:z.string().max(60),label:z.string().max(60).nullable(),state:z.enum(["done","now","next","failed"]),durationMs:z.number().min(0).nullable()})).max(12),
  current:nullableCount,total:nullableCount,percent:z.number().min(0).max(100).nullable(),detail:line.nullable(),latestLine:line,errorLine:line.nullable(),
  startedAt:z.string().datetime(),finishedAt:z.string().datetime().nullable(),durationMs:z.number().min(0),mentions:z.array(z.string().max(120)).max(4)
}) satisfies z.ZodType<BuildSnapshot>;
export type WatchedTask={id:string;active:boolean;sessionId:string|null;cwd:string|null;tempDir:string|null;progressFile:string|null};
type Source={file:string;offset:number;grewAt:number};
type Watch={id:string;command:string;startedAt:number;finishedAt:number|null;status:"running"|"completed"|"failed";parser:BuildLogParser;output:Source|null;logs:Source[];background:string|null;synthetic:boolean;mentions:string[]};
type TaskState={cursor:number;watches:Watch[];progress:Source|null;touchedAt:number};

const KEEP_FINISHED_MS=10*60_000,MAX_READ=1024*1024;
const time=(value:string|undefined|null,fallback:number)=>{const at=Date.parse(value??"");return Number.isFinite(at)?at:fallback;};
const inside=(root:string|null,file:string)=>{if(!root)return false;try{const base=fs.realpathSync(root),real=fs.realpathSync(file);return real.startsWith(base+path.sep);}catch{return false;}};

const startDirectory=(command:string,cwd:string)=>{const hop=/^\s*cd\s+(?:"([^"$`]+)"|'([^']+)'|([^\s"'$`&;|]+))\s*(?:&&|;|\n)/.exec(command);return hop?path.resolve(cwd,hop[1]??hop[2]??hop[3]!):cwd;};
/** A build script that logs in to the device runs there even when the command does not say so. */
export function commandMentions(command:string,cwd:string|null,names:string[]){
  if(!names.length)return[];
  let text=command;const script=/(?:^|[\s'"])((?:[\w@%+=:,.\/-]+\/)?[\w.-]+\.sh)\b/.exec(command)?.[1];
  if(script&&cwd)try{const file=path.resolve(startDirectory(command,cwd),script),stat=fs.statSync(file);if(stat.isFile()&&stat.size<=256*1024)text+=`\n${fs.readFileSync(file,"utf8")}`;}catch{}
  return names.filter(name=>new RegExp(`(?:^|[^\\w.-])${name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}(?![\\w-])`).test(text));
}

/** Files the command itself says it writes its log to. Shell expansion is not guessed. */
export function commandLogFiles(command:string,cwd:string|null){
  if(!cwd)return[];
  const directory=startDirectory(command,cwd);
  const found=new Set<string>();
  for(const pattern of [/-logFile\s+(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))/gi,/(?:^|[^&\d<])(?:&|1|2)?>>?\s*(?:"([^"]+)"|'([^']+)'|([^\s;&|()<>]+))/g,/\btee\s+(?:-a\s+)?(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))/g])
    for(const match of command.matchAll(pattern)){const value=match[1]??match[2]??match[3]??"";if(value&&value!=="-"&&!/[$`*?~]|^\/dev\//.test(value))found.add(path.resolve(directory,value));}
  return[...found].slice(0,4);
}

/** Follows the builds of running tasks from their event spool and live output files. */
export class BuildWatcher{
  private tasks=new Map<string,TaskState>();
  constructor(private streamRoot:string,private deviceNames:()=>string[]=()=>[]){}

  update(tasks:WatchedTask[],now=Date.now()):BuildSnapshot[]{
    const rows:BuildSnapshot[]=[];
    for(const task of tasks){
      let state=this.tasks.get(task.id);
      if(!state){if(!task.active)continue;state={cursor:0,watches:[],progress:null,touchedAt:now};this.tasks.set(task.id,state);}
      state.touchedAt=now;
      try{this.follow(task,state,now);}catch{/* A log that vanished mid-read is picked up on the next tick. */}
      const shown=[...state.watches].reverse().find(item=>item.status==="running")??state.watches.at(-1);
      if(shown)rows.push(this.snapshot(task.id,shown,now));
    }
    for(const [id,state] of this.tasks)if(now-state.touchedAt>KEEP_FINISHED_MS)this.tasks.delete(id);
    return rows;
  }

  private follow(task:WatchedTask,state:TaskState,now:number){
    const replay=readStreamEvents(this.streamRoot,task.id,state.cursor);
    const events=replay.replayMissed?readStreamEvents(this.streamRoot,task.id,0).events:replay.events;
    state.cursor=Math.max(state.cursor,replay.latestSequence);
    for(const event of events)this.event(task,state,event,now);
    const running=state.watches.filter(item=>item.status==="running");
    for(const watch of running)if(!watch.synthetic){this.readOutput(task,state,watch,now);for(const source of watch.logs)if(inside(task.cwd,source.file)||inside(task.tempDir,source.file))this.read(source,watch,now,watch.startedAt);}
    if(task.progressFile)this.readProgress(task.progressFile,state,running,now);
    for(const watch of state.watches)if(watch.status==="running"){
      if(watch.parser.outcome&&(watch.synthetic||watch.background))this.finish(watch,watch.parser.outcome,now);
      // Without an exit code there is no result to report.
      else if(!task.active)watch.finishedAt=0;
      else if(watch.background&&watch.output&&now-watch.output.grewAt>KEEP_FINISHED_MS)watch.finishedAt=0;
    }
    state.watches=state.watches.filter(item=>item.finishedAt===null||now-item.finishedAt<KEEP_FINISHED_MS).slice(-8);
  }

  private event(task:WatchedTask,state:TaskState,event:StreamEvent,now:number){
    const at=time(event.timestamp,now),metadata=(event.metadata??{}) as Record<string,any>;
    if(event.type==="command_started"){
      const command=Array.isArray(metadata.command)?metadata.command.join(" "):typeof metadata.command==="string"&&metadata.command?metadata.command:event.content;
      if(!command||!isLongJob(command))return;
      state.watches.push({id:event.itemId??`event-${event.sequence}`,command,startedAt:at,finishedAt:null,status:"running",parser:new BuildLogParser(command),output:null,logs:commandLogFiles(command,task.cwd).map(file=>({file,offset:0,grewAt:at})),background:null,synthetic:false,mentions:commandMentions(command,task.cwd,this.deviceNames())});
      return;
    }
    if(!["command_output","command_completed","tool_completed"].includes(event.type))return;
    const watch=event.itemId?state.watches.find(item=>item.id===event.itemId&&item.status==="running"):[...state.watches].reverse().find(item=>item.status==="running"&&!item.background&&!item.synthetic);
    if(!watch)return;
    if(event.type==="command_output"){watch.parser.feed(event.content,at);return;}
    const background=/(?:running in (?:the )?background with ID|moved to the background \(ID):\s*([\w-]+)/i.exec(event.content);
    if(background){watch.background=background[1]!;if(watch.output&&!path.basename(watch.output.file).startsWith(`${watch.background}.`))watch.output=null;return;}
    // Live output was already read from the file; the result repeats it.
    if(!watch.output)watch.parser.feed(`${event.content}\n`,at);else this.read(watch.output,watch,at,watch.startedAt);
    const exit=Number(metadata.exitCode),failed=Number.isFinite(exit)&&metadata.exitCode!==null&&metadata.exitCode!==undefined?exit!==0:event.status==="failed"||event.status==="error"||metadata.isError===true;
    this.finish(watch,failed?"failed":"completed",at);
  }
  private finish(watch:Watch,status:"completed"|"failed",at:number){
    if(status==="completed")watch.parser.end(at);
    watch.status=status;watch.finishedAt=at;
    if(status==="failed"&&!watch.parser.errorLine)watch.parser.errorLine=watch.parser.latestLine||null;
  }

  /** Claude Code writes each command's output to <temp>/claude-*\/<cwd>/<session>/tasks/<id>.output. */
  private readOutput(task:WatchedTask,state:TaskState,watch:Watch,now:number){
    const stale=watch.output&&!watch.background&&now-watch.output.grewAt>3_000;
    if((!watch.output||stale)&&task.tempDir){
      const taken=new Set(state.watches.map(item=>item.output?.file)),files=this.outputFiles(task).filter(file=>watch.background?path.basename(file.file)===`${watch.background}.output`:file.born>=watch.startedAt-1_000&&!taken.has(file.file));
      const next=files.sort((a,b)=>a.born-b.born)[0];
      if(next)watch.output={file:next.file,offset:0,grewAt:now};
    }
    if(watch.output)this.read(watch.output,watch,now,0);
  }
  private outputFiles(task:WatchedTask){
    const found:Array<{file:string;born:number}>=[],list=(directory:string)=>{try{return fs.readdirSync(directory);}catch{return[];}};
    for(const root of list(task.tempDir!).filter(name=>/^claude(?:-\d+)?$/.test(name)))for(const project of list(path.join(task.tempDir!,root)))
      for(const session of task.sessionId?[task.sessionId]:list(path.join(task.tempDir!,root,project))){
        const directory=path.join(task.tempDir!,root,project,session,"tasks");
        for(const name of list(directory))if(/^[\w-]+\.output$/.test(name))try{const file=path.join(directory,name),stat=fs.lstatSync(file);if(stat.isFile())found.push({file,born:stat.birthtimeMs||stat.ctimeMs});}catch{}
      }
    return found;
  }
  private readProgress(file:string,state:TaskState,running:Watch[],now:number){
    let size=0;try{const stat=fs.lstatSync(file);if(!stat.isFile())return;size=stat.size;}catch{return;}
    state.progress??={file,offset:0,grewAt:now};
    if(size<state.progress.offset)state.progress.offset=0;
    if(size===state.progress.offset)return;
    let watch=running.at(-1);
    if(!watch){watch={id:`progress-${now}`,command:"",startedAt:now,finishedAt:null,status:"running",parser:new BuildLogParser(),output:null,logs:[],background:null,synthetic:true,mentions:[]};state.watches.push(watch);}
    this.read(state.progress,watch,now,0);
  }
  private read(source:Source,watch:Watch,now:number,notBefore:number){
    let descriptor:number|null=null;
    try{
      descriptor=fs.openSync(source.file,"r");const stat=fs.fstatSync(descriptor);
      if(!stat.isFile()||stat.mtimeMs<notBefore-1_000)return;
      if(stat.size<source.offset)source.offset=0;
      // A huge backlog says nothing the last part does not.
      if(stat.size-source.offset>MAX_READ)source.offset=stat.size-MAX_READ;
      const length=stat.size-source.offset;if(!length)return;
      const buffer=Buffer.alloc(length),read=fs.readSync(descriptor,buffer,0,length,source.offset);
      source.offset+=read;source.grewAt=now;watch.parser.feed(buffer.toString("utf8",0,read),now);
    }catch{}finally{if(descriptor!==null)fs.closeSync(descriptor);}
  }

  private snapshot(taskId:string,watch:Watch,now:number):BuildSnapshot{
    const {parser}=watch,until=watch.finishedAt??now;
    return{id:watch.id,taskId,key:parser.title??(buildCommandIdentity(watch.command)||"progress").slice(0,200),title:parser.title,tool:/-batchmode\b/i.test(watch.command)?"Unity":/\brsync\b|\brobocopy\b/i.test(watch.command)&&!/build/i.test(watch.command)?"Copy":buildTool(watch.command),host:parser.host,status:watch.status,
      stages:parser.view(until,watch.status),current:parser.current,total:parser.total,percent:watch.status==="completed"?null:parser.percent,detail:parser.detail,latestLine:parser.latestLine,errorLine:watch.status==="failed"?parser.errorLine:null,
      startedAt:new Date(watch.startedAt).toISOString(),finishedAt:watch.finishedAt===null?null:new Date(watch.finishedAt).toISOString(),durationMs:Math.max(0,until-watch.startedAt),mentions:watch.mentions};
  }
}
