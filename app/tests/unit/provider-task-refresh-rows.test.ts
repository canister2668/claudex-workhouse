import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {afterEach,describe,expect,it,vi} from "vitest";
import {CodexProvider} from "../../src/server/providers/codex.js";
import {DeckDatabase} from "../../src/server/db/client.js";

const PLANS=`import json,sqlite3,sys
db=sqlite3.connect(sys.argv[1])
proven="outcome='success' AND action IN ('create','message','fork','codex-message','codex-fork') AND task_id IS NOT NULL"
queries=["SELECT id,thread_id,status,updated_at,provider_session_id,owned,ownership FROM tasks WHERE provider='claude' AND NOT (owned=1 OR ownership='claudex-workhouse')",
"SELECT id FROM tasks WHERE provider='claude'",
"SELECT * FROM tasks WHERE status IN ('pending','queued','starting','running','waiting','stopping','unknown') ORDER BY updated_at DESC",
"SELECT DISTINCT task_id FROM audit_log WHERE "+proven]
print(json.dumps([" ".join(row[3] for row in db.execute("EXPLAIN QUERY PLAN "+query)) for query in queries]))`;
const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
const tempRoot=()=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),"refresh-rows-"));roots.push(root);return root;};
const task=(id:string,owned:boolean,metadata:Record<string,unknown>)=>({id,provider:"claude" as const,nativeId:id,threadId:id,providerSessionId:id,projectId:"project",cwd:"/workspace",title:id,prompt:"prompt",status:"completed" as const,createdAt:"2026-08-01T00:00:00.000Z",updatedAt:"2026-08-01T00:00:00.000Z",result:"result",error:null,log:"log",owned,pid:null,pgid:null,processStart:null,commandMarker:null,parentThreadId:null,ownership:owned?"claudex-workhouse":"external",source:owned?"claudex-workhouse":"cli",metadata});

describe("provider task refresh rows",()=>{
  it("compares every listed Codex job outside the visible window, including old terminal jobs",async()=>{
    const root=tempRoot(),date="2020-01-01T00:00:00Z",requested:string[][]=[],proven:string[][]=[],writes:string[]=[];
    const jobs=["visible","unchanged","changed","new"].map(jobId=>({jobId,title:jobId,status:"completed",updatedAt:date}));
    const row=(jobId:string)=>({id:`codex:${jobId}`,title:jobId,threadId:null,status:"completed",updatedAt:date});
    const db={
      provenTaskIds:async(ids:string[])=>{proven.push(ids);return[];},
      listProviderTaskRefreshRows:async(_provider:string,ids:string[])=>{requested.push(ids);return [row("unchanged"),{...row("changed"),title:"old title"}];},
      upsertTask:async(task:any)=>{writes.push(task.id);return task;}
    };
    const provider=new CodexProvider({dataDir:root,projects:[{id:"p",realPath:root,enabled:true}]} as any,db as any);
    (provider as any).cx=async()=>({exitCode:0,stdout:JSON.stringify({result:jobs})});
    await (provider as any).refreshTaskList([row("visible")]);
    expect(requested).toEqual([["codex:unchanged","codex:changed","codex:new"]]);
    expect(writes).toEqual(["codex:changed","codex:new"]);
    expect(proven).toEqual([["codex:visible","codex:unchanged","codex:changed","codex:new"]]);
  });

  it("keeps old owned and mirror identities without transferring metadata",async()=>{
    const root=tempRoot(),db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),path.join(root,"workhouse.sqlite"));
    try{
      await db.ping();
      await db.upsertTask(task("claude:owned",true,{characterSnapshot:{directive:"x".repeat(4096)},gitAttribution:{observedFiles:["a.ts"]}}) as any);
      await db.upsertTask(task("claude:external:mirror",false,{customTitle:"Renamed"}) as any);
      const rows=new Map((await db.listProviderTaskRefreshRows("claude")).map(row=>[row.id,row]));
      expect(rows.get("claude:owned")).toMatchObject({owned:true,status:"completed",threadId:"claude:owned"});
      expect(rows.get("claude:external:mirror")).toMatchObject({owned:false,providerSessionId:"claude:external:mirror"});
      expect((await db.listProviderTaskRefreshRows("claude",["missing","claude:owned"])).map(row=>row.id)).toEqual(["claude:owned"]);
      expect(await db.listProviderTaskRefreshRows("claude",[])).toEqual([]);
      for(const row of rows.values())expect(row).not.toHaveProperty("metadata");
      // The full row is untouched; only the refresh projection is trimmed.
      expect((await db.getTask("claude:owned"))?.metadata).toMatchObject({gitAttribution:{observedFiles:["a.ts"]}});
    }finally{await db.close();}
  });

  it("sends one owned row per session and reads the refresh columns from indexes",async()=>{
    const root=tempRoot(),file=path.join(root,"workhouse.sqlite"),db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),file);
    try{
      await db.ping();
      for(let index=0;index<4;index++)await db.upsertTask({...task(`claude:turn-${index}`,true,{}),threadId:"session",providerSessionId:"session"} as any);
      await db.upsertTask(task("claude:external:mirror",false,{}) as any);
      expect((await db.listProviderTaskRefreshRows("claude")).map(row=>[row.providerSessionId,row.owned]).sort()).toEqual([["claude:external:mirror",false],["session",true]]);
      const plans=JSON.parse(execFileSync("python3",["-c",PLANS,file],{encoding:"utf8"})) as string[];
      expect(plans[0]).toContain("COVERING INDEX tasks_refresh_rows_idx");
      expect(plans[1]).toContain("COVERING INDEX");
      expect(plans[2]).toContain("INDEX tasks_open_status_idx");
      expect(plans[3]).toContain("COVERING INDEX audit_log_proven_task_idx");
    }finally{await db.close();}
  });

  it("runs background reads on the second worker, falls back, and sees finished writes",async()=>{
    const root=tempRoot(),worker=path.resolve("src/server/db/sqlite-worker.py"),file=path.join(root,"workhouse.sqlite");
    const db=new DeckDatabase(worker,file);await db.ping();
    const reader=new DeckDatabase(worker,file);
    try{
      await reader.ping();db.useBackgroundReader(reader);
      const primary=vi.spyOn(db as any,"requestHere"),background=vi.spyOn(reader,"request");
      await db.upsertTask(task("claude:first",true,{}) as any);
      expect((await db.listProviderTaskRefreshRows("claude")).map(row=>row.threadId)).toEqual(["claude:first"]);
      expect(primary.mock.calls.map(call=>call[0])).toEqual(["upsert_task"]);
      expect(background.mock.calls.map(call=>call[0])).toEqual(["list_provider_task_refresh_rows"]);
      await reader.close();
      expect(await db.listProviderTaskIds("claude")).toEqual(["claude:first"]);
      expect(primary.mock.calls.at(-1)?.[0]).toBe("list_provider_task_ids");
    }finally{await reader.close();await db.close();}
  });

  it("sends a shared setting again only after it changed",async()=>{
    const root=tempRoot(),db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),path.join(root,"workhouse.sqlite"));
    try{
      expect(await db.getSharedSystemSetting("big")).toBeNull();
      await db.putSystemSetting("big",{n:1},"2026-12-29T00:00:00.000Z");
      const first=await db.getSharedSystemSetting("big");expect(first?.value).toEqual({n:1});
      expect(await db.getSharedSystemSetting("big")).toBe(first);
      await db.putSystemSetting("big",{n:2},"2026-12-29T00:00:00.001Z");
      expect((await db.getSharedSystemSetting("big"))?.value).toEqual({n:2});
    }finally{await db.close();}
  });
});
