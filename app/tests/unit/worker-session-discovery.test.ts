import fs from "node:fs";
import {describe,expect,it} from "vitest";
import type {DeckTask} from "../../src/server/types.js";
import {WorkerSessionDiscovery} from "../../src/server/worker-session-discovery.js";

const session=(threadId:string,extra={})=>({provider:"claude",threadId,workspaceId:"ws",status:"completed",title:threadId,source:"cli",updatedAt:"2026-12-26T00:00:00.000Z",...extra});
const answer=(...sessions:any[])=>({discovery:{claude:{externalSessionDiscovery:true},ollama:{externalSessionDiscovery:false}},sessions});
function fixture(request:()=>Promise<any>){
  const stored=new Map<string,DeckTask>();
  const discovery=new WorkerSessionDiscovery({request,getWorkspace:async id=>({id,hostId:id==="ws"?"pc":"other",projectId:"project"}),upsertTask:async task=>task,hidden:item=>item.threadId==="deleted",stored:task=>{stored.set(task.id,task);}});
  return{discovery,stored};
}

describe("sessions found on a connected PC",()=>{
  it("stores new ones and leaves unchanged ones alone",async()=>{
    let calls=0;const {discovery,stored}=fixture(async()=>{calls++;return answer(session("new"),session("deleted"),session("owned",{ownership:"claudex-workhouse"}),session("elsewhere",{workspaceId:"other"}),session("engine",{provider:"ollama"}));});
    await discovery.run("pc",new Map());
    expect([...stored.values()]).toEqual([expect.objectContaining({threadId:"new",ownership:"external",executionHostId:"pc",projectId:"project",status:"completed"})]);
    const previous=new Map(stored);stored.clear();
    await discovery.run("pc",previous);expect({calls,stored:stored.size}).toEqual({calls:2,stored:0});
  });
  it("asks a PC once at a time and survives its failure",async()=>{
    let calls=0,fail=(_error:Error)=>{};const {discovery,stored}=fixture(()=>{calls++;return calls===1?new Promise((_resolve,reject)=>{fail=reject;}):Promise.resolve(answer(session("later")));});
    const first=discovery.run("pc",new Map()),second=discovery.run("pc",new Map());
    expect(calls).toBe(1);fail(new Error("offline"));await Promise.all([first,second]);expect(stored.size).toBe(0);
    await discovery.run("pc",new Map());expect({calls,stored:stored.size}).toEqual({calls:2,stored:1});
  });
  it("does not make the task list wait",()=>{
    const source=fs.readFileSync(new URL("../../src/server/index.ts",import.meta.url),"utf8");
    expect(source).toContain("void workerSessionDiscovery.run(");expect(source).not.toMatch(/await workerSessionDiscovery/);
  });
});

describe("active task lookup of the push poll",()=>{
  it.each(["sqlite-worker.py","sqlite-worker.mts"])("names the statuses of the partial index in %s",name=>{
    const source=fs.readFileSync(new URL(`../../src/server/db/${name}`,import.meta.url),"utf8"),start=source.search(/op ?===? ?"list_push_tasks"/),block=source.slice(start,start+1600);
    expect(start).toBeGreaterThan(0);
    const statuses="'pending','queued','running','waiting','unknown'";
    expect(fs.readFileSync(new URL("../../src/server/db/sqlite-worker.py",import.meta.url),"utf8")).toContain(`tasks_active_status_idx ON tasks(status,updated_at DESC) WHERE status IN (${statuses})`);
    expect(block).toContain(`"${statuses}"`);
  });
});
