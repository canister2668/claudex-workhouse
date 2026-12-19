import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {DatabaseSync} from "node:sqlite";
import {afterEach,describe,expect,it} from "vitest";
import {DeckDatabase,runWithDatabaseRequestTrace,type DatabaseRequestTrace} from "../../src/server/db/client.js";

// Covers the 2026-11-06 efficiency changes against both real SQLite workers.
const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
const task=(id:string,updatedAt:string,extra:Record<string,unknown>={})=>({id,provider:"codex" as const,nativeId:id,threadId:`thread-${id}`,providerSessionId:null,projectId:"project",cwd:"/workspace",title:id,prompt:"p",status:"completed" as const,createdAt:"2026-08-01T00:00:00.000Z",updatedAt,result:"r",error:null,log:"l",owned:true,pid:null,pgid:null,processStart:null,commandMarker:null,parentThreadId:null,ownership:"claudex-workhouse",source:"claudex-workhouse",metadata:{a:1,nested:{b:[1,2]}},...extra}) as any;
// The Python worker runs here; scripts/test-sqlite-node-worker.mjs reruns this
// file with CLAUDEX_WORKHOUSE_DB_WORKER=node against the built Node worker.
const open=(dbPath:string)=>new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),dbPath);

describe("database write efficiency",()=>{
  const setup=async()=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),"db-efficiency-"));roots.push(root);const dbPath=path.join(root,"workhouse.sqlite"),db=open(dbPath);await db.ping(60_000);return{db,dbPath};};

  it("does not commit when an upserted task is identical",async()=>{
    const{db,dbPath}=await setup();
    try{
      const stored=await db.upsertTask(task("codex:one","2026-08-01T00:00:01.000Z"));
      const observer=new DatabaseSync(dbPath,{readOnly:true}),version=()=>Number((observer.prepare("PRAGMA data_version").get() as any).data_version);
      const before=version();
      await expect(db.upsertTask(stored)).resolves.toEqual(stored);
      expect(version()).toBe(before);
      const changed=await db.upsertTask({...stored,title:"renamed"});
      expect(changed.title).toBe("renamed");
      expect(version()).toBeGreaterThan(before);
      observer.close();
    }finally{await db.close();}
  },60_000);

  it("walks a provider in keyset pages without skipping equal timestamps",async()=>{
    const{db}=await setup();
    try{
      const ids:string[]=[];
      for(let index=0;index<7;index++){const id=`codex:${String(index).padStart(2,"0")}`;ids.push(id);await db.upsertTask(task(id,index<4?"2026-08-01T00:00:05.000Z":`2026-08-01T00:00:0${index}.000Z`));}
      const walked:string[]=[];for await(const row of db.walkProviderTasks("codex",5000,2))walked.push(row.id);
      expect([...walked].sort()).toEqual([...ids].sort());
      expect(new Set(walked).size).toBe(ids.length);
      const capped:string[]=[];for await(const row of db.walkProviderTasks("codex",3,2))capped.push(row.id);
      expect(capped).toHaveLength(3);
    }finally{await db.close();}
  },60_000);
});

describe("request-scoped settings reads",()=>{
  it("reads a setting once per request, returns copies, and forgets after a write",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"db-settings-"));roots.push(root);
    const db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),path.join(root,"workhouse.sqlite"));
    try{
      await db.ping(60_000);await db.putSystemSetting("example.key",{n:1},"2026-08-01T00:00:00.000Z");
      const trace:DatabaseRequestTrace={operations:[],totalMs:0};
      await runWithDatabaseRequestTrace(trace,async()=>{
        const first=await db.getSystemSetting("example.key"),second=await db.getSystemSetting("example.key");
        expect(second).toEqual(first);first!.value.n=99;
        expect((await db.getSystemSetting("example.key"))!.value.n).toBe(1);
        expect(trace.operations.filter(item=>item.operation==="get_system_setting")).toHaveLength(1);
        await db.putSystemSetting("example.key",{n:2},"2026-08-01T00:00:01.000Z");
        expect((await db.getSystemSetting("example.key"))!.value.n).toBe(2);
        await db.getSystemSetting("owner.claim");await db.getSystemSetting("owner.claim");
        expect(trace.operations.filter(item=>item.operation==="get_system_setting")).toHaveLength(4);
      });
    }finally{await db.close();}
  },60_000);
});

describe("session-level metadata is stored once",()=>{
  it("keeps only a task's own images and the session's first character snapshot",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"db-metadata-"));roots.push(root);
    const db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),path.join(root,"workhouse.sqlite"));
    try{
      await db.ping(60_000);
      const image=(source:string,file:string)=>({itemId:file,turnId:null,threadId:"thread-x",itemType:"imageGeneration",mediaPath:file,mediaPathBase:"workspace",sourceTaskId:source,workspaceId:null,timestamp:null});
      const first=await db.upsertTask(task("codex:first","2026-08-01T00:00:01.000Z",{threadId:"thread-x",metadata:{characterSnapshot:{nickname:"n",sourceTaskId:"codex:first"},imageOutputs:[image("codex:first","a.png")]}}));
      expect(first.metadata).toMatchObject({characterSnapshot:{nickname:"n"},imageOutputs:[expect.objectContaining({mediaPath:"a.png"})]});
      const second=await db.upsertTask(task("codex:second","2026-08-01T00:00:02.000Z",{threadId:"thread-x",metadata:{...first.metadata,imageOutputs:[...(first.metadata as any).imageOutputs,image("codex:second","b.png")]}}));
      expect(second.metadata).not.toHaveProperty("characterSnapshot");
      expect((second.metadata as any).imageOutputs.map((item:any)=>item.mediaPath)).toEqual(["b.png"]);
      const union=(await db.listThreadImageOutputs("codex","thread-x")).flat().map((item:any)=>item.mediaPath);
      expect(union).toEqual(["a.png","b.png"]);
    }finally{await db.close();}
  },60_000);

  it("the maintenance script removes legacy per-turn copies and is idempotent",async()=>{
    const {spawnSync}=await import("node:child_process");
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"db-dedupe-"));roots.push(root);const dbPath=path.join(root,"workhouse.sqlite");
    const db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),dbPath);
    await db.ping(60_000);
    const legacyImage=(source:string)=>({itemId:source,turnId:null,threadId:"t",itemType:"imageGeneration",mediaPath:`${source}.png`,mediaPathBase:"workspace",sourceTaskId:source,workspaceId:null,timestamp:null});
    await db.upsertTask(task("codex:a","2026-08-01T00:00:01.000Z",{threadId:"t",createdAt:"2026-08-01T00:00:01.000Z",metadata:{characterSnapshot:{nickname:"n"},imageOutputs:[legacyImage("codex:a")],gitAttribution:{version:2,observedFiles:["x.ts"],dirtyFilesAtCapture:["x.ts","y.ts"]}}}));
    await db.close();
    // Simulate a legacy row written before the runtime rule: copy a's metadata plus its own image into b.
    const raw=new DatabaseSync(dbPath);
    const meta=JSON.parse((raw.prepare("SELECT metadata_json FROM tasks WHERE id='codex:a'").get() as any).metadata_json);
    meta.imageOutputs.push(legacyImage("codex:b"));
    raw.prepare("INSERT INTO tasks(id,provider,native_id,thread_id,project_id,title,prompt,status,created_at,updated_at,log,owned,metadata_json) VALUES('codex:b','codex','b','t','project','b','p','completed','2026-08-01T00:00:02.000Z','2026-08-01T00:00:02.000Z','',1,?)").run(JSON.stringify(meta));
    raw.close();
    const run=(...extra:string[])=>JSON.parse(spawnSync("python3",[path.resolve("scripts/maintenance/dedupe-task-metadata.py"),dbPath,...extra],{encoding:"utf8"}).stdout);
    expect(run()).toMatchObject({mode:"dry-run",rows:2,images_removed:1,snapshots_removed:1,dirty_removed:2});
    expect(run("--apply","--pause","0")).toMatchObject({mode:"apply",rows:2});
    expect(run()).toMatchObject({rows:0});
    const check=new DatabaseSync(dbPath,{readOnly:true}),row=(id:string)=>JSON.parse((check.prepare("SELECT metadata_json FROM tasks WHERE id=?").get(id) as any).metadata_json);
    expect(row("codex:a")).toMatchObject({characterSnapshot:{nickname:"n"},gitAttribution:{dirtyFilesAtCapture:["x.ts"]}});
    expect(row("codex:b")).not.toHaveProperty("characterSnapshot");
    expect(row("codex:b").imageOutputs.map((item:any)=>item.sourceTaskId)).toEqual(["codex:b"]);
    check.close();
  },60_000);
});

it("loads the recent owned turn window in creation order and limits dispatch by thread",async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"db-turn-window-"));roots.push(root);
  const db=open(path.join(root,"test.sqlite"));
  try{
    const now="2026-09-01T00:00:00Z";
    for(let i=0;i<16;i++){
      const id=String(i).padStart(2,"0");
      await db.upsertTask(task(id,now,{threadId:i===15?"other":"session",owned:i!==14}));
      await db.enqueueSessionMessage({id,provider:"codex",threadId:i===15?"other":"session",sourceTaskId:id,prompt:"body",createdAt:now,updatedAt:now,error:i===0?"paid-credit-consent-required:codex:unknown":null});
    }
    expect((await db.recentOwnedTurns("codex","session",12)).map(t=>t.id)).toEqual(["02","03","04","05","06","07","08","09","10","11","12","13"]);
    expect(await db.listQueuedSessionMessages(2,true)).toEqual([{id:"01",provider:"codex",threadId:"session"},{id:"15",provider:"codex",threadId:"other"}]);
    expect((await db.listQueuedSessionMessages(2)).map(x=>x.id)).toEqual(["01","02"]);
    expect(await db.taskStreamStatus("01")).toBe("completed");
    expect(await db.taskStreamStatus("missing")).toBeUndefined();
  }finally{await db.close();}
},60_000);
