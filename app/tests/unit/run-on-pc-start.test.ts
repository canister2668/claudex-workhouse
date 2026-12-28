import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeckDatabase } from "../../src/server/db/client.js";
import { RemoteTaskManager } from "../../src/server/desktop-worker/tasks.js";
import { createRunOnPc } from "../../src/server/run-on-pc.js";

// The answer to a start got lost. Only the PC saying "no such task" may lead to
// a second start; every other failure could mean that the session runs there.
let root:string,manager:RemoteTaskManager;
beforeEach(()=>{vi.useFakeTimers();root=fs.mkdtempSync(path.join(os.tmpdir(),"run-on-pc-start-"));manager=new RemoteTaskManager({tasks:[],workspaces:[],roots:[],runtimeHome:root} as any,()=>{});});
afterEach(()=>{(manager as any).close?.();vi.clearAllTimers();vi.useRealTimers();fs.rmSync(root,{recursive:true,force:true});});

type Status=(payload:any)=>unknown;
const failure=(message:string,code?:string)=>()=>{throw Object.assign(new Error(message),code?{code}:{});};
async function start(status:Status,startError:Error=new Error("spawn failed")){
  const started:string[]=[],adopted:string[]=[],settings=new Map<string,any>(),current={status};let works=false;
  const link={id:"link",hostId:"pc",path:"",serverWorkspaceId:"nas",deviceWorkspaceId:"pc-nas",secrets:[]};
  const service=await createRunOnPc({
    db:{getSystemSetting:async(key:string)=>settings.has(key)?{value:settings.get(key)}:null,putSystemSetting:async(key:string,value:unknown)=>{settings.set(key,value);},getWorkspace:async(id:string)=>({id,projectId:"p",hostId:id==="nas"?"local":"pc",archivedAt:null}),getHost:async()=>({id:"pc",displayName:"PC",capabilities:{commands:["workspace.sync.gone"]}}),appendAudit:async()=>{}},
    workerHub:{isOnline:()=>true,request:async(_host:string,command:string,payload:any)=>{
      if(command==="host.capabilities.read")return{commands:["workspace.sync.gone"]};
      if(command==="provider.signin.read")return{signedIn:true};
      if(command==="provider.task.status")return current.status(payload);
      throw new Error(`Unexpected command: ${command}`);
    }},
    folders:{links:()=>[link],get:()=>link,linksOf:()=>[],onDevice:()=>null,ensure:async()=>link,view:()=>[],held:()=>[],tick:async()=>{},serverBusy:async()=>false,deviceBusy:async()=>false,toDevice:async()=>({device:{copied:1,removed:0},server:{copied:0,removed:0}})},
    assertRunsElsewhere:async()=>{},deviceHostId:()=>"pc",canWake:()=>true,usesWorker:(id:string)=>id!=="local",taskIdFor:(provider:string,_host:string,nativeId:string)=>`${provider}:remote:${nativeId}`,
    createTask:async(_body:unknown,nativeId:string,opening:any)=>{if(opening?.adopt!==undefined)adopted.push(nativeId);else{started.push(nativeId);if(!works)throw startError;}return{id:`claude:remote:${nativeId}`,metadata:{}};},
    changed:()=>{},warn:()=>{},conversationDirectory:path.join(root,"conversations")
  } as any);
  const run=await service.startCreate({provider:"claude",prompt:"고쳐 줘",workspaceId:"nas"});
  const settle=async()=>{let done=false;void service.runs.settled(run.id).then(()=>{done=true;});for(let i=0;i<60&&!done;i++)await vi.advanceTimersByTimeAsync(5_000);expect(done).toBe(true);};
  await settle();
  return{run,started,adopted,current,fix:()=>{works=true;},answer:async(value:"retry"|"stay"|"cancel")=>{await service.runs.answer(run.id,value);await settle();}};
}

describe("a start on the PC whose result is not known",()=>{
  it("starts again only after the Worker itself said that it has no such task",async()=>{
    const item=await start(payload=>manager.command("provider.task.status",payload));
    expect(item.run).toMatchObject({state:"asking",code:"START_FAILED",detail:"spawn failed"});expect(item.started).toHaveLength(1);
    item.fix();await item.answer("retry");
    expect(item.run.state).toBe("done");expect(item.started).toHaveLength(2);expect(new Set(item.started).size).toBe(2);expect(item.adopted).toEqual([]);
  });

  it.each([
    ["no answer in time",failure("Worker command timed out.","WORKER_TIMEOUT")],
    ["a lost connection",failure("Worker went offline. (provider.task.status)","HOST_OFFLINE")],
    ["a replaced connection",failure("Worker connection replaced. (provider.task.status)","HOST_OFFLINE")],
    ["an unreadable task record",failure("EACCES: permission denied, open 'state.json'","EACCES")],
    ["a missing file",failure("ENOENT: no such file or directory")],
    ["another thing that was not found",failure("Remote workspace not found.")],
    ["a missing CLI",failure("Provider runtime not found.","PROVIDER_RUNTIME_NOT_FOUND")],
    ["an unknown command",failure("Unsupported worker command.")],
    ["an error without words",()=>{throw "broken";}]
  ] as Array<[string,Status]>)("never starts again after %s",async(_name,status)=>{
    const item=await start(status);
    expect(item.run).toMatchObject({state:"uncertain",code:"START_UNKNOWN"});expect(item.started).toHaveLength(1);
    // Nothing may run on the server either, and "look again" only looks.
    for(const answer of ["stay","cancel"] as const)await expect(item.answer(answer)).rejects.toMatchObject({code:"DEVICE_RUN_STATE"});
    item.fix();await item.answer("retry");expect(item.run.state).toBe("uncertain");expect(item.started).toHaveLength(1);
    // Once the PC answers, the session that runs there is taken over.
    item.current.status=()=>({status:"running"});await item.answer("retry");
    expect(item.run.state).toBe("done");expect(item.started).toHaveLength(1);expect(item.adopted).toEqual(item.started);
  });
});

describe("move cleanup and persistence guarantees",()=>{
  it("records audit and preserves >500-char failure detail on move startup failure, and marks all source turns on move success",async()=>{
    const audits:any[]=[],upserted:any[]=[],discarded:string[]=[],settings=new Map<string,any>();
    const link={id:"link",hostId:"pc",path:"",serverWorkspaceId:"nas",deviceWorkspaceId:"pc-nas",secrets:[]};
    const source1={id:"claude:local:1",provider:"claude",nativeId:"1",threadId:"th-1",projectId:"p",executionHostId:"local",workspaceId:"nas",title:"t",prompt:"p1",result:"r1",status:"completed",owned:true,ownership:"managed",createdAt:"2026-12-23T00:00:00.000Z",updatedAt:"2026-12-23T00:01:00.000Z",metadata:{}};
    const source2={...source1,id:"claude:local:2",nativeId:"2",prompt:"p2",updatedAt:"2026-12-23T00:02:00.000Z"};
    let nextFail=true;
    const longErr="E".repeat(700),longResult="R".repeat(200);
    const created=new Map<string,any>();
    const service=await createRunOnPc({
      db:{
        getSystemSetting:async(key:string)=>settings.has(key)?{value:settings.get(key)}:null,
        putSystemSetting:async(key:string,value:unknown)=>{settings.set(key,value);},
        getWorkspace:async(id:string)=>({id,projectId:"p",hostId:id==="nas"?"local":"pc",archivedAt:null}),
        getHost:async()=>({id:"pc",displayName:"PC",platform:"linux",capabilities:{commands:["workspace.sync.gone"]}}),
        getTask:async(id:string)=>id===source2.id?source2:created.get(id)??null,
        listThreadTasks:async(_p:string,threadId:string)=>threadId==="th-1"?[source1,source2]:[],
        upsertTask:async(task:any)=>{upserted.push(task);return task;},
        appendAudit:async(entry:any)=>{audits.push(entry);}
      },
      workerHub:{isOnline:()=>true,request:async(_host:string,command:string)=>{
        if(command==="host.capabilities.read")return{commands:["workspace.sync.gone"]};
        if(command==="provider.signin.read")return{signedIn:true};
        throw new Error(`Unexpected command: ${command}`);
      }},
      folders:{links:()=>[link],get:()=>link,linksOf:()=>[],onDevice:()=>null,ensure:async()=>link,view:()=>[],held:()=>[],tick:async()=>{},serverBusy:async()=>false,deviceBusy:async()=>false,toDevice:async()=>({device:{copied:1,removed:0},server:{copied:0,removed:0}})},
      assertRunsElsewhere:async()=>{},deviceHostId:()=>"pc",canWake:()=>true,usesWorker:(id:string)=>id!=="local",taskIdFor:(provider:string,_host:string,nativeId:string)=>`${provider}:remote:${nativeId}`,
      createTask:async(_body:unknown,nativeId:string)=>{
        const task={id:`claude:remote:${nativeId}`,provider:"claude",threadId:`th-pc-${nativeId}`,projectId:"p",status:nextFail?"failed":"completed",error:nextFail?longErr:null,result:nextFail?longResult:"ok",metadata:{}};
        created.set(task.id,task);return task;
      },
      conversation:async()=>({events:[],truncated:false}),
      refresh:async(task:any)=>task,
      spoke:()=>({words:true,tools:false}),
      discard:async(task:any)=>{discarded.push(task.id);},
      sessionMoved:()=>{},pumpQueue:()=>{},changed:()=>{},warn:()=>{},conversationDirectory:path.join(root,"conversations")
    } as any);
    await service.runs.reserve("claude","th-1",{hostId:"pc",workspaceId:link.id});
    const run=await service.startMove(source2 as any,"continue");
    expect(run).toBeTruthy();
    const settle=async()=>{let done=false;void service.runs.settled(run!.id).then(()=>{done=true;});for(let i=0;i<60&&!done;i++)await vi.advanceTimersByTimeAsync(1_000);expect(done).toBe(true);};
    await settle();
    expect(run).toMatchObject({state:"asking",code:"START_FAILED"});
    expect(run!.detail).toContain(longErr);
    expect(run!.detail).toContain(longResult);
    expect(discarded).toHaveLength(1);
    expect(audits.some(item=>item.action==="device-run-discard-failed-start"&&item.detail.includes(longErr))).toBe(true);
    nextFail=false;
    await service.runs.answer(run!.id,"retry");await settle();
    expect(run!.state).toBe("done");
    expect(upserted.map(item=>item.id).sort()).toEqual(["claude:local:1","claude:local:2"]);
    expect(upserted.every(item=>item.metadata.movedToTaskId===run!.taskId)).toBe(true);
  });

  it("deleteTaskById removes only the targeted task row without deleting sibling turns or queued messages",async()=>{
    vi.useRealTimers();
    const db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),path.join(root,"test.sqlite"));
    try{
      await db.ping(30_000);
      const now="2026-12-23T00:00:00.000Z";
      const mk=(id:string)=>({id,provider:"claude" as const,nativeId:id,threadId:"shared-thread",projectId:"p",executionHostId:"local",workspaceId:"w",title:"t",prompt:"hi",status:"failed" as const,owned:true,ownership:"managed" as const,createdAt:now,updatedAt:now,log:"",result:null,error:"err",metadata:{}});
      await db.upsertTask(mk("t-keep") as any);
      await db.upsertTask(mk("t-drop") as any);
      await db.enqueueSessionMessage({id:"q-1",provider:"claude",threadId:"shared-thread",sourceTaskId:"t-keep",prompt:"queued",createdAt:now,updatedAt:now});
      expect(await db.deleteTaskById("claude","t-drop")).toBe(1);
      expect(await db.getTask("t-drop")).toBeNull();
      expect(await db.getTask("t-keep")).not.toBeNull();
      expect(await db.listSessionMessages("claude","shared-thread")).toHaveLength(1);
    }finally{await db.close();}
  },30_000);
});
