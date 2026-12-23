import {describe,expect,it,vi} from "vitest";
import {deleteWorkerSession,SessionDeletions,type SessionDeletion} from "../../src/server/session-deletions.js";
import type {DeckTask} from "../../src/server/types.js";

const task=(id:string,extra:Partial<DeckTask>={})=>({id,provider:"claude",nativeId:id,threadId:"t1",projectId:"p",title:"시험 세션",prompt:"go",status:"completed",createdAt:id,updatedAt:id,result:null,error:null,log:"",owned:true,executionHostId:"local",...extra}) as DeckTask;
const hostError=(code:string)=>Object.assign(new Error(code),{code});

function setup(rows:DeckTask[],options:{online?:boolean;stored?:unknown}={}){
  const state={rows,online:options.online??true,clock:0,saved:options.stored as SessionDeletion[]|undefined};
  const deps={
    load:async()=>state.saved,save:async(entries:SessionDeletion[])=>{state.saved=JSON.parse(JSON.stringify(entries));},
    rows:async(target:{threadId?:string|null;taskId?:string|null})=>state.rows.filter(row=>target.threadId?row.threadId===target.threadId:row.id===target.taskId),
    title:async(_target:unknown,found:DeckTask[])=>found[0]?.title??null,
    workerHost:(row:DeckTask)=>row.executionHostId==="local"?null:row.executionHostId??null,
    reachable:()=>state.online,
    stop:vi.fn(async(row:DeckTask)=>{state.rows=state.rows.map(item=>item.id===row.id?{...item,status:"stopped"}:item);return state.rows.find(item=>item.id===row.id)!;}),
    purge:vi.fn(async(_entry:SessionDeletion,found:DeckTask[])=>{state.rows=state.rows.filter(row=>!found.includes(row));}),
    onHidden:vi.fn(),onRestored:vi.fn(),report:vi.fn(),now:()=>state.clock
  };
  return{state,deps,deletions:new SessionDeletions(deps as any)};
}
const pc={executionHostId:"pc"};

describe("session deletion",()=>{
  it("hides at once, purges only after the undo window, and leaves a tombstone",async()=>{
    const {state,deps,deletions}=setup([task("a"),task("b")]);
    const deletion=await deletions.request({provider:"claude",taskId:"a",threadId:"t1"});
    expect(deletion.taskIds).toEqual(["a","b"]);
    expect(deletions.hidden(task("later-turn"))).toBe(true);
    expect(deletions.hidden(task("other",{threadId:"t2"}))).toBe(false);
    state.clock=deletion.undoMs;await deletions.pump();
    expect(deps.purge).not.toHaveBeenCalled();
    state.clock+=5000;await deletions.pump();await deletions.pump();
    expect(deps.purge).toHaveBeenCalledTimes(1);
    expect(state.rows).toEqual([]);
    expect(deletions.hidden(task("a"))).toBe(true);
    await expect(deletions.undo(deletion.id)).rejects.toMatchObject({code:"SESSION_UNDO_EXPIRED"});
  });

  it("puts the session back on undo and never purges it",async()=>{
    const {state,deps,deletions}=setup([task("a")]);
    const deletion=await deletions.request({provider:"claude",taskId:"a"});
    await deletions.undo(deletion.id);
    expect(deletions.hidden(task("a"))).toBe(false);
    expect(deps.onRestored.mock.calls[0][1]).toHaveLength(1);
    state.clock=1e9;await deletions.pump();
    expect(deps.purge).not.toHaveBeenCalled();
  });

  it("asks before stopping, and hides a running session before it is stopped",async()=>{
    const {deps,deletions}=setup([task("a",{status:"running"})]);
    await expect(deletions.request({provider:"claude",taskId:"a"})).rejects.toMatchObject({code:"SESSION_RUNNING"});
    expect(deps.stop).not.toHaveBeenCalled();
    let hiddenDuringStop=false;const stop=deps.stop.getMockImplementation()!;
    deps.stop.mockImplementation(async row=>{hiddenDuringStop=deletions.hidden(row);return stop(row);});
    await deletions.request({provider:"claude",taskId:"a"},{stop:true});
    expect(hiddenDuringStop).toBe(true);
  });

  it("keeps the session when it could not be stopped",async()=>{
    const {deps,deletions}=setup([task("a",{status:"running"})]);
    deps.stop.mockRejectedValue(new Error("identity"));
    await expect(deletions.request({provider:"claude",taskId:"a"},{stop:true})).rejects.toMatchObject({code:"SESSION_STOP_FAILED"});
    expect(deletions.hidden(task("a"))).toBe(false);
    expect(deps.onHidden).not.toHaveBeenCalled();
  });

  it("hides a session of a device that is away and cleans up after it returns, across a restart",async()=>{
    const first=setup([task("a",{...pc,status:"unknown"})],{online:false});
    const deletion=await first.deletions.request({provider:"claude",taskId:"a"},{stop:true});
    expect(deletion.waitingForDevice).toBe(true);
    expect(first.deps.stop).not.toHaveBeenCalled();
    first.state.clock=1e9;await first.deletions.pump();
    expect(first.deps.purge).not.toHaveBeenCalled();
    const second=setup(first.state.rows,{online:false,stored:first.state.saved});second.state.clock=1e9;
    await second.deletions.restore();
    expect(second.deletions.hidden(task("a",pc))).toBe(true);
    await second.deletions.pump();expect(second.deps.purge).not.toHaveBeenCalled();
    second.state.online=true;await second.deletions.pump();
    expect(second.deps.stop).toHaveBeenCalledTimes(1);
    expect(second.deps.purge).toHaveBeenCalledTimes(1);
    expect(second.state.rows).toEqual([]);
  });

  it("a connection lost during the purge waits; a real failure shows the session again",async()=>{
    const {state,deps,deletions}=setup([task("a",pc)]);
    await deletions.request({provider:"claude",taskId:"a"});
    deps.purge.mockRejectedValue(hostError("HOST_OFFLINE"));
    for(let round=0;round<10;round++){state.clock+=1e6;await deletions.pump();}
    expect(deletions.hidden(task("a"))).toBe(true);
    deps.purge.mockRejectedValue(new Error("disk"));
    for(let round=0;round<4;round++){state.clock+=1e6;await deletions.pump();}
    expect(deletions.hidden(task("a"))).toBe(false);
    expect(deps.report).toHaveBeenLastCalledWith(expect.anything(),"failed","disk");
  });

  it("a task without a session is deleted by its own id, once",async()=>{
    const {state,deletions}=setup([task("a",{threadId:null,status:"failed"}),task("b",{threadId:null})]);
    await deletions.request({provider:"claude",taskId:"a"});
    expect(deletions.hidden({provider:"claude",id:"b",threadId:null})).toBe(false);
    await expect(deletions.request({provider:"claude",taskId:"a"})).rejects.toMatchObject({code:"SESSION_ALREADY_DELETED"});
    await expect(deletions.request({provider:"claude",taskId:"missing"})).rejects.toMatchObject({statusCode:404});
    state.clock=1e9;await deletions.pump();
    expect(state.rows.map(row=>row.id)).toEqual(["b"]);
  });
});

describe("cleaning up the device",()=>{
  const failed=hostError("WORKER_COMMAND_FAILED");
  it("treats a session the device does not know as already gone",async()=>{
    await expect(deleteWorkerSession(async()=>{throw failed;},"pc","claude","t1",[task("a",pc)])).resolves.toBeUndefined();
  });
  it("accepts an older worker that refuses a task without a session",async()=>{
    const calls:string[]=[];
    await deleteWorkerSession(async(_host,command)=>{calls.push(command);if(command==="provider.session.delete")throw failed;return{status:"failed",threadId:null};},"pc","claude",null,[task("a",{...pc,threadId:null})]);
    expect(calls).toEqual(["provider.session.delete","provider.task.status"]);
  });
  it("reports a session that is still there, and a device that went away",async()=>{
    await expect(deleteWorkerSession(async(_host,command)=>{if(command==="provider.session.delete")throw failed;return{status:"completed",threadId:"t1"};},"pc","claude","t1",[task("a",pc)])).rejects.toBe(failed);
    await expect(deleteWorkerSession(async()=>{throw hostError("HOST_OFFLINE");},"pc","claude","t1",[task("a",pc)])).rejects.toMatchObject({code:"HOST_OFFLINE"});
  });
});
