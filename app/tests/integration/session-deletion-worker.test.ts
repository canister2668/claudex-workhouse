import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {afterEach,describe,expect,it,vi} from "vitest";
import {RemoteTaskManager} from "../../src/server/desktop-worker/tasks.js";
import {DeckDatabase} from "../../src/server/db/client.js";
import type {DeckTask} from "../../src/server/types.js";

const roots:string[]=[];
afterEach(()=>{vi.unstubAllEnvs();while(roots.length)fs.rmSync(roots.pop()!,{recursive:true,force:true,maxRetries:10,retryDelay:50});});
const thread="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222";

function device(){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"session-deletion-"));roots.push(root);
  vi.stubEnv("HOME",path.join(root,"home"));vi.stubEnv("USERPROFILE",path.join(root,"home"));vi.stubEnv("CLAUDE_CONFIG_DIR","");
  const home=path.join(root,"worker"),workspace=path.join(root,"workspace"),store=path.join(root,"home",".claude","projects","any");
  for(const directory of [home,store,path.join(workspace,"build")])fs.mkdirSync(directory,{recursive:true});
  fs.writeFileSync(path.join(workspace,"build","game.apk"),"apk");fs.writeFileSync(path.join(workspace,"notes.md"),"notes");
  for(const id of [thread,other])fs.writeFileSync(path.join(store,`${id}.jsonl`),"{}\n");
  const row=(id:string,threadId:string|null,status="completed")=>{const stateFile=path.join(home,`${id}.json`);fs.writeFileSync(stateFile,JSON.stringify({status,sessionId:threadId,updatedAt:"2026-12-22T00:00:00.000Z"}));return{id,provider:"claude",workspaceId:"workspace",status,threadId,stateFile,updatedAt:""};};
  const config:any={runtimeHome:home,serverUrl:"http://127.0.0.1:1",hostId:"pc",roots:[],workspaces:[{id:"workspace",projectId:"p",hostId:"pc",rootId:"root",relativePath:"workspace",canonicalPath:workspace,displayName:"workspace"}],tasks:[row("one",thread),row("two",thread),row("never-started",null,"failed"),row("keep",other)]};
  const manager=new RemoteTaskManager(config,()=>true,()=>{});manager.close();
  const files=()=>fs.readdirSync(workspace,{recursive:true}).map(String).sort();
  return{config,manager,store,home,files,row};
}
const remove=(manager:RemoteTaskManager,payload:Record<string,unknown>)=>manager.command("provider.session.delete",{provider:"claude",workspaceId:"workspace",...payload}) as Promise<any>;

describe("deleting a session on the device that ran it",()=>{
  it("removes the transcript and every record of that session, and no workspace file",async()=>{
    const {config,manager,store,home,files}=device(),before=files();
    await expect(remove(manager,{taskId:"one",threadId:thread})).resolves.toMatchObject({deleted:true,deletedTasks:2});
    expect(fs.readdirSync(store)).toEqual([`${other}.jsonl`]);
    expect(config.tasks.map((item:any)=>item.id)).toEqual(["never-started","keep"]);
    expect(fs.existsSync(path.join(home,"one.json"))).toBe(false);
    expect(files()).toEqual(before);expect(before).toContain(path.join("build","game.apk"));
  });
  it("removes a task that failed before it got a session, and nothing else",async()=>{
    const {config,manager,store,files}=device(),before=files();
    await expect(remove(manager,{taskId:"never-started",threadId:null})).resolves.toMatchObject({deletedTasks:1});
    expect(config.tasks.map((item:any)=>item.id)).toEqual(["one","two","keep"]);
    expect(fs.readdirSync(store)).toHaveLength(2);expect(files()).toEqual(before);
  });
  it("removes a session that was not started from Workhouse",async()=>{
    const {config,manager,store}=device();config.tasks=[];
    await expect(remove(manager,{taskId:"claude:external:x",threadId:thread})).resolves.toMatchObject({deletedTasks:0});
    expect(fs.readdirSync(store)).toEqual([`${other}.jsonl`]);
  });
  it("still refuses a running session, a mismatched session and an invalid id",async()=>{
    const {config,manager,store,row}=device();config.tasks.push(row("busy",other,"running"));
    await expect(remove(manager,{taskId:"keep",threadId:other})).rejects.toThrow(/Stop the provider session/);
    await expect(remove(manager,{taskId:"one",threadId:other})).rejects.toThrow(/identity/);
    await expect(remove(manager,{taskId:"unknown",threadId:"../../x"})).rejects.toThrow(/invalid/);
    expect(fs.readdirSync(store)).toHaveLength(2);
  });
});

it("a task record without a session is deleted by id only",async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"session-deletion-db-"));roots.push(root);
  const db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),path.join(root,"test.sqlite"));
  try{
    const now="2026-12-22T00:00:00.000Z",task=(id:string,threadId:string|null)=>({id,provider:"claude",nativeId:id,threadId,projectId:"p",title:id,prompt:"",status:"failed",createdAt:now,updatedAt:now,result:null,error:null,log:"",owned:true,pid:null,pgid:null,processStart:null,commandMarker:null,parentThreadId:null} as unknown as DeckTask);
    for(const item of [task("a",null),task("b",null),task("c",thread)])await db.upsertTask(item);
    expect(await db.deleteTaskRecord("claude","a")).toBe(1);
    expect(await db.deleteTaskRecord("claude","c")).toBe(0);
    expect((await db.listTasks()).map(item=>item.id).sort()).toEqual(["b","c"]);
  }finally{await db.close();}
});
