import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {RemoteTaskManager} from "../../src/server/desktop-worker/tasks.js";
import {buildSnapshotSchema} from "../../src/server/build-watch.js";
import {StreamSpool} from "../../src/server/stream-events.js";
import type {WorkerConfig} from "../../src/server/desktop-worker/config.js";

let home="";
const managers:RemoteTaskManager[]=[];

const config=(taskId:string):WorkerConfig=>({
  schemaVersion:1,serverUrl:null,hostId:"local",credential:null,credentialVersion:0,entryKey:"k",
  roots:[],workspaces:[],claudeBinary:"claude",codexBinary:"codex",runtimeHome:home,
  tasks:[{id:taskId,provider:"claude",workspaceId:"w",stateFile:path.join(home,"state.json"),pid:null,marker:"m",createdAt:"",updatedAt:"",status:"running",threadId:null,lastForwardedSequence:0}]
});

function drain(taskId:string,total:number){
  const spool=new StreamSpool(home,taskId,"claude");
  for(let index=0;index<total;index++)spool.append({type:"agent_message_delta",content:`chunk-${index}`});
  const forwarded:Array<{eventId:string;event:any}>=[];
  const manager=new RemoteTaskManager(config(taskId),(_task,eventId,event)=>{forwarded.push({eventId,event});return true;});
  managers.push(manager);
  (manager as unknown as {poll:()=>Promise<void>}).poll();
  return forwarded;
}

beforeEach(()=>{home=fs.mkdtempSync(path.join(os.tmpdir(),"worker-forward-"));});
afterEach(()=>{for(const manager of managers.splice(0))manager.close();fs.rmSync(home,{recursive:true,force:true});});

describe("Worker event forwarding",()=>{
  it("forwards a small backlog in order",()=>{
    const forwarded=drain("task-small",12);
    expect(forwarded).toHaveLength(12);
    expect(forwarded.map(item=>item.event.content)).toEqual(Array.from({length:12},(_value,index)=>`chunk-${index}`));
  });

  it("forwards a burst larger than one read window instead of declaring it lost",()=>{
    // A local Windows host emits far more than 500 events inside one 300ms
    // tick. Reading a single bounded batch made `readStreamEvents` report
    // `replayMissed`, so the Worker skipped to the newest sequence and the
    // browser rendered a truncated stream with half-built output cards.
    const forwarded=drain("task-burst",1400);
    expect(forwarded).toHaveLength(1400);
    expect(forwarded.some(item=>item.eventId.startsWith("replay-missed:"))).toBe(false);
    expect(forwarded.at(-1)?.event.content).toBe("chunk-1399");
    expect(new Set(forwarded.map(item=>item.eventId)).size).toBe(1400);
  });

  it("still reports a real gap when the spool rotated past the last forwarded sequence",()=>{
    const taskId="task-rotated",spool=new StreamSpool(home,taskId,"claude");
    for(let index=0;index<5;index++)spool.append({type:"agent_message_delta",content:`chunk-${index}`});
    const forwarded:Array<{eventId:string}>=[];
    const state=config(taskId);state.tasks[0].lastForwardedSequence=1;
    // Drop the first events so the spool no longer covers sequence 1.
    const file=(spool as unknown as {file:string}).file;
    fs.writeFileSync(file,fs.readFileSync(file,"utf8").split("\n").slice(3).join("\n"));
    const manager=new RemoteTaskManager(state,(_task,eventId)=>{forwarded.push({eventId});return true;});
    managers.push(manager);
    (manager as unknown as {poll:()=>Promise<void>}).poll();
    // The gap is told, and what the file still holds follows it.
    expect(forwarded.map(item=>item.eventId.replace(/^.*?:/,""))).toEqual(["4:replay-missed","4","5"]);
    expect(state.tasks[0].lastForwardedSequence).toBe(5);
  });

  it("stops forwarding when the transport refuses a message and resumes from there",()=>{
    const taskId="task-backpressure",spool=new StreamSpool(home,taskId,"claude");
    for(let index=0;index<10;index++)spool.append({type:"agent_message_delta",content:`chunk-${index}`});
    const state=config(taskId);let accepted=0;
    const manager=new RemoteTaskManager(state,()=>++accepted<=4);
    managers.push(manager);
    (manager as unknown as {poll:()=>Promise<void>}).poll();
    expect(state.tasks[0].lastForwardedSequence).toBe(4);
  });

  it("does not read the files of finished sessions again on every tick",()=>{
    const ids=Array.from({length:12},(_value,index)=>`task-idle-${index}`),line="x".repeat(64*1024),state=config(ids[0]!),seen:string[]=[];
    state.tasks=ids.map(id=>({...state.tasks[0]!,id,stateFile:path.join(home,`${id}.json`)}));
    // Together larger than the shared read cache, as on a computer used for weeks.
    const spools=ids.map(id=>{const spool=new StreamSpool(home,id,"claude");for(let index=0;index<110;index++)spool.append({type:"agent_message_delta",content:line});return spool;});
    const manager=new RemoteTaskManager(state,(task,_id,event)=>{seen.push(`${task}:${(event as any).content.length}`);return true;});managers.push(manager);
    const poll=()=>(manager as unknown as {poll:()=>Promise<void>}).poll();
    void poll();expect(seen).toHaveLength(12*110);
    const reads=vi.spyOn(fs,"readSync");
    try{
      for(let index=0;index<20;index++)void poll();
      expect(reads).not.toHaveBeenCalled();
      // A session that goes on is still forwarded at once.
      spools[3]!.append({type:"agent_message_delta",content:"next"});void poll();
      expect(seen.at(-1)).toBe("task-idle-3:4");expect(seen).toHaveLength(12*110+1);
    }finally{reads.mockRestore();}
  });

  it("sends the progress of a build as numbers, without the command or its output",()=>{
    const forwarded=drain("task-build",0),manager=managers.at(-1) as unknown as {reportBuilds:()=>void;progressFile:(id:string)=>string},rows=()=>forwarded.filter(item=>item.event.type==="build_progress").map(item=>item.event.metadata.build);
    manager.reportBuilds();expect(rows()).toEqual([]);
    const spool=new StreamSpool(home,"task-build","claude");spool.append({type:"command_started",content:"ninja -C private-folder",itemId:"a"});
    const file=manager.progressFile("task-build");fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,"@title Game\n@progress 3/4 core.cpp\n");
    manager.reportBuilds();
    expect(rows()).toHaveLength(1);expect(buildSnapshotSchema.parse(rows()[0])).toMatchObject({taskId:"task-build",status:"running",title:"Game",percent:75});
    expect(JSON.stringify(rows())).not.toContain("private-folder");
    fs.appendFileSync(file,"@done\n");spool.append({type:"command_completed",content:"",itemId:"a",metadata:{exitCode:0}});manager.reportBuilds();manager.reportBuilds();
    expect(rows().filter(item=>item.status==="completed")).toHaveLength(1);
  });
});
