import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import Fastify from "fastify";
import fastifyWebsocket from "@fastify/websocket";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CollaborationEventBus } from "../../src/server/collaboration/events.js";
import { CollaborationOrchestrator } from "../../src/server/collaboration/orchestrator.js";
import { RelayArtifactStore } from "../../src/server/collaboration/relay-artifacts.js";
import { DeckDatabase } from "../../src/server/db/client.js";
import { DesktopWorkerClient, pairWorker } from "../../src/server/desktop-worker/client.js";
import { loadWorkerConfig, saveWorkerConfig } from "../../src/server/desktop-worker/config.js";
import { addRoot, workspaceCommand } from "../../src/server/desktop-worker/workspaces.js";
import { ManagedProviderBridge, managedProviderRemoteHandler } from "../../src/server/managed-provider-mcp.js";
import { assertRemoteProviderReady } from "../../src/server/managed-provider-remote.js";
import type { DeckTask, ProviderId } from "../../src/server/types.js";
import { WorkerHub } from "../../src/server/worker-hub.js";

// The fake CLIs stand in for the three real ones on a PC. Each finds the tools
// the way its real counterpart does, then follows the steps in its prompt.
const STEPS=`
import fs from "node:fs";
export async function follow(prompt,server,seen){
  const found=/STEPS(\\[.*\\])END/s.exec(prompt);if(!found)return "42 from the fake";
  if(!server)return JSON.stringify({noTools:true});
  fs.writeFileSync(seen,JSON.stringify(server));
  let id=0;const call=async(method,params)=>{const response=await fetch(server.url,{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream",...server.headers},body:JSON.stringify({jsonrpc:"2.0",id:++id,method,params})});return response.json();};
  const out=[];let last=null;
  for(const [name,input] of JSON.parse(found[1])){
    if(name==="list"){out.push((await call("tools/list",{})).result.tools.map(item=>item.name));continue;}
    const answer=await call("tools/call",{name,arguments:{...input,...(input.taskId==="LAST"?{taskId:last}:{})}}),text=answer.result?.content?.[0]?.text??"";
    if(answer.error||answer.result?.isError){out.push({error:answer.error?.message??text});continue;}
    const value=JSON.parse(text);if(value.taskId)last=value.taskId;out.push(value);
  }
  return JSON.stringify(out);
}`;
const CLAUDE=`#!/usr/bin/env node
import path from "node:path";import {follow} from "./steps.mjs";
const args=process.argv.slice(2);if(args[0]==="auth"){console.log(JSON.stringify({loggedIn:true}));process.exit(0);}
const at=args.indexOf("--mcp-config"),config=at<0?null:JSON.parse(args[at+1].replace(/\\$\\{(\\w+)\\}/g,(_,name)=>process.env[name]??"")).mcpServers["claudex-workhouse"];
console.log(JSON.stringify({type:"system",subtype:"init",session_id:"11111111-1111-4111-8111-111111111111"}));
const result=await follow(args.at(-1),config,path.join(import.meta.dirname,"seen-claude.json"));
console.log(JSON.stringify({type:"result",subtype:"success",is_error:false,result,session_id:"11111111-1111-4111-8111-111111111111"}));
`;
const CODEX=`#!/usr/bin/env node
import path from "node:path";import fs from "node:fs";import readline from "node:readline";import {follow} from "./steps.mjs";
const args=process.argv.slice(2);if(args.includes("--version")){console.log("codex-fake 1.0");process.exit(0);}
if(args[0]==="login"){const out=fs.existsSync(path.join(import.meta.dirname,"signed-out"));console.log(out?"Not logged in":"Logged in");process.exit(out?1:0);}
const setting=name=>{const line=args.find(item=>item.startsWith("mcp_servers.claudex_workhouse."+name+"="));return line?JSON.parse(line.slice(line.indexOf("=")+1)):null;};
const url=setting("url"),server=url?{url,headers:{Authorization:"Bearer "+process.env[setting("bearer_token_env_var")],"X-Claudex-Workhouse-Task-Id":process.env.CLAUDEX_WORKHOUSE_CURRENT_TASK_ID}}:null;
const send=value=>console.log(JSON.stringify(value)),thread={id:"22222222-2222-4222-8222-222222222222",turns:[]};
readline.createInterface({input:process.stdin}).on("line",async line=>{const m=JSON.parse(line);if(m.id===undefined)return;
  if(m.method==="turn/start"){send({id:m.id,result:{turn:{id:"turn-1",status:"inProgress"}}});fs.appendFileSync(path.join(import.meta.dirname,"codex-turns.jsonl"),JSON.stringify({cwd:process.cwd(),sandbox:m.params.sandboxPolicy??null})+"\\n");
    const text=await follow(m.params.input.map(item=>item.text??"").join("\\n"),server,path.join(import.meta.dirname,"seen-codex.json"));
    send({method:"item/completed",params:{threadId:thread.id,turnId:"turn-1",item:{type:"agentMessage",id:"a1",text}}});send({method:"turn/completed",params:{threadId:thread.id,turn:{id:"turn-1",status:"completed",error:null}}});return;}
  if(m.method==="thread/start"||m.method==="thread/resume"){send({id:m.id,result:{thread,model:"fake",approvalPolicy:m.params.approvalPolicy,sandbox:{type:{"read-only":"readOnly","workspace-write":"workspaceWrite","danger-full-access":"dangerFullAccess"}[m.params.sandbox]}}});return;}
  send({id:m.id,result:{}});});
`;
const GEMINI=`#!/usr/bin/env node
import path from "node:path";import fs from "node:fs";import {follow} from "./steps.mjs";
const args=process.argv.slice(2);if(args[0]==="login"){console.log("Signed in");process.exit(0);}
const at=args.indexOf("--add-dir"),server=at<0?null:JSON.parse(fs.readFileSync(path.join(args[at+1],".agents","mcp_config.json"),"utf8")).mcpServers["claudex-workhouse"];
console.log(JSON.stringify({event:"init",conversation_id:"33333333-3333-4333-8333-333333333333"}));
const response=await follow(args[args.indexOf("--print")+1],server,path.join(import.meta.dirname,"seen-antigravity.json"));
console.log(JSON.stringify({event:"result",result:{conversation_id:"33333333-3333-4333-8333-333333333333",status:"SUCCESS",response,num_turns:1}}));
`;

const until=async(check:()=>unknown,timeout=20_000)=>{for(const end=Date.now()+timeout;Date.now()<end;await new Promise(resolve=>setTimeout(resolve,50)))if(await check())return;throw new Error("condition timed out");};
const post=(url:string,headers:Record<string,string>,body:string)=>new Promise<number>((resolve,reject)=>{const request=http.request(url,{method:"POST",headers},response=>{response.resume();resolve(response.statusCode!);});request.on("error",reject);request.end(body);});

async function pc(options:{gemini?:boolean;managed?:boolean}={}){
  const temp=path.resolve("../data");fs.mkdirSync(temp,{recursive:true});
  const base=fs.mkdtempSync(path.join(temp,"worker-managed-")),bin=path.join(base,"runtime","bin"),home=path.join(base,"runtime","worker");fs.mkdirSync(bin,{recursive:true});fs.mkdirSync(path.join(base,"home"));
  vi.stubEnv("HOME",path.join(base,"home"));vi.stubEnv("CLAUDEX_WORKHOUSE_WORKER_HOME",home);vi.stubEnv("CLAUDEX_WORKHOUSE_ANTIGRAVITY_BINARY","");
  // A Worker started from inside a task must not hand that task's access on.
  vi.stubEnv("CLAUDEX_WORKHOUSE_MANAGED_PROVIDER_TOKEN","inherited");vi.stubEnv("CLAUDEX_WORKHOUSE_CURRENT_TASK_ID","claude:inherited");
  vi.stubEnv("PATH",[path.dirname(process.execPath),"/usr/bin","/bin"].join(path.delimiter));
  fs.writeFileSync(path.join(bin,"steps.mjs"),STEPS);fs.writeFileSync(path.join(bin,"package.json"),'{"type":"module"}');
  for(const [name,source] of [["claude",CLAUDE],["codex",CODEX],...(options.gemini===false?[]:[["agy",GEMINI]])])fs.writeFileSync(path.join(bin,name),source,{mode:0o755});
  const db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),path.join(base,"deck.sqlite"));await db.ping();
  const hub=new WorkerHub(db,base),app=Fastify({logger:false});await app.register(fastifyWebsocket,{options:{maxPayload:1024*1024}});await hub.register(app);
  const orchestrator=new CollaborationOrchestrator(db,new Map(),hub,new CollaborationEventBus(base),new RelayArtifactStore(base,db),async()=>({sourceCommit:null,sourceBranch:null,dirty:false,changedFiles:[],diffChecksum:null,leaseGeneration:null,snapshotAt:new Date().toISOString()}));
  const starts:string[]=[];orchestrator.aroundRemoteStart((workspaceId,start)=>{starts.push(workspaceId);return start();});
  const command=async(task:DeckTask,name:"provider.task.status"|"provider.session.resume",payload:Record<string,unknown>={})=>{const result=await hub.request(task.executionHostId!,name,{taskId:task.id,provider:task.provider,workspaceId:task.workspaceId,permissionProfile:task.permissionProfile,automationLevel:task.metadata?.automationLevel,...payload}) as any;return db.upsertTask({...task,...(payload.prompt?{prompt:String(payload.prompt)}:{}),status:result.status,threadId:result.threadId??task.threadId,result:payload.prompt?null:result.result??task.result,error:result.error??null,updatedAt:result.updatedAt});};
  const model=(id:string)=>({models:[{id,displayName:id,source:"runtime" as const,validatedAt:null}]});
  const bridge=new ManagedProviderBridge(db,orchestrator,task=>command(task,"provider.task.status"),(task,prompt)=>command(task,"provider.session.resume",{prompt}),undefined,async()=>({updatedAt:null,settings:{version:1,claude:model("claude-opus-5[1m]"),codex:model("gpt-fake"),deepseek:model("deepseek-fake"),ollama:model("ollama-fake"),antigravity:model("gemini-fake"),grok:model("grok-fake")}}),
    (source,provider)=>assertRemoteProviderReady({db,hub,hostId:source.executionHostId!,provider,assertRunsElsewhere:async()=>{}}));
  if(options.managed!==false)hub.onManagedRequest(managedProviderRemoteHandler(bridge,base));
  await app.listen({host:"127.0.0.1",port:0});
  const url=`http://127.0.0.1:${(app.server.address() as any).port}`,paired=await pairWorker(url,hub.createPairing().code,"Test PC"),hostId=paired.hostId!;
  const folder=path.join(base,"work");fs.mkdirSync(folder);const config=loadWorkerConfig(),root=addRoot(config,folder,"Work"),timestamp=new Date().toISOString();
  const made=(await workspaceCommand(config,"workspace.create",{rootId:root.id,projectId:"p",folderName:"game",displayName:"Game",mode:"empty"},hostId) as any).workspace;
  config.claudeBinary=path.join(bin,"claude");config.codexBinary=path.join(bin,"codex");saveWorkerConfig(config);
  await db.upsertProject({id:"p",name:"P",slug:"p",description:null,defaultProvider:null,createdAt:timestamp,updatedAt:timestamp,archivedAt:null});
  await db.upsertWorkspaceRoot({id:root.id,hostId,displayName:"Work",canonicalPath:root.canonicalPath,allowCreate:true,allowRegister:true,allowClone:false,allowDelete:false,createdAt:timestamp,verifiedAt:timestamp,disabledAt:null});
  await db.upsertWorkspace({...made,gitRemote:null,defaultBranch:null,lastKnownCommit:null,lastGitStatus:null,lastVerifiedAt:timestamp,archivedAt:null});
  let client=new DesktopWorkerClient(),running=client.run();await until(()=>hub.isOnline(hostId));
  await until(async()=>Array.isArray((await db.getHost(hostId))?.capabilities?.providerCapabilities));
  const start=async(provider:ProviderId,steps:unknown[],level="full",extra:Record<string,unknown>={})=>{
    const id=`${provider}:remote:${crypto.randomUUID()}`,permissionProfile=level==="full"?":danger-full-access":":read-only",prompt=`STEPS${JSON.stringify(steps)}END`,createdAt=new Date().toISOString();
    const remote=await hub.request(hostId,"provider.task.start",{taskId:id,provider,workspaceId:made.id,prompt,permissionProfile,automationLevel:level,...extra}) as any;
    // The row is written after the process began, as the server does it.
    await db.upsertTask({id,provider,nativeId:id,threadId:null,projectId:"p",title:"source",prompt,status:remote.status,createdAt,updatedAt:createdAt,result:null,error:null,log:"",owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",pid:null,pgid:null,processStart:null,commandMarker:null,parentThreadId:null,executionHostId:hostId,workspaceId:made.id,hostTaskId:id,permissionProfile,metadata:{automationLevel:level}} as DeckTask);return id;
  };
  const finish=async(id:string)=>{let status:any;await until(async()=>["completed","failed","stopped"].includes((status=await hub.request(hostId,"provider.task.status",{taskId:id}) as any).status),40_000);if(status.status!=="completed")throw new Error(JSON.stringify(status));return JSON.parse(status.result);};
  const restart=async()=>{client.stop();await running;await until(()=>!hub.isOnline(hostId));client=new DesktopWorkerClient();running=client.run();await until(()=>hub.isOnline(hostId));};
  const close=async()=>{client.stop();await running;hub.shutdown();await app.close();await db.close();fs.rmSync(base,{recursive:true,force:true,maxRetries:20,retryDelay:100});};
  return{base,bin,home,db,hub,hostId,workspace:made,starts,start,finish,restart,close,seen:(provider:string)=>JSON.parse(fs.readFileSync(path.join(bin,`seen-${provider}.json`),"utf8")) as {url:string;headers:Record<string,string>}};
}
type Pc=Awaited<ReturnType<typeof pc>>;
let current:Pc|null=null;
const open=async(options?:Parameters<typeof pc>[0])=>current=await pc(options);
beforeEach(()=>{current=null;});
afterEach(async()=>{await current?.close();vi.unstubAllEnvs();},30_000);
const key=()=>crypto.randomUUID();
const TOOLS=["managed_provider_models","managed_provider_task_create","managed_provider_task_get","managed_provider_task_wait","managed_provider_task_resume"];

describe("Managed sessions from a task on a PC",()=>{
  it.each(["claude","codex","antigravity"] as const)("lets a %s task ask GPT, wait for the answer and go on with it on the same PC",async provider=>{
    const f=await open(),id=await f.start(provider,[["list"],["managed_provider_models",{provider:"codex"}],["managed_provider_task_create",{provider:"codex",prompt:"What is the answer?",automationLevel:"read",idempotencyKey:key()}],["managed_provider_task_wait",{taskId:"LAST",timeoutMs:20000}],["managed_provider_task_get",{taskId:"LAST"}],["managed_provider_task_resume",{taskId:"LAST",prompt:"And again?",idempotencyKey:key()}],["managed_provider_task_wait",{taskId:"LAST",timeoutMs:20000}]]);
    const [tools,models,created,waited,got,resumed,again]=await f.finish(id);
    expect(tools).toEqual(expect.arrayContaining(TOOLS));expect(models.models[0].id).toBe("gpt-fake");
    expect(created).toMatchObject({provider:"codex",workspaceId:f.workspace.id});expect(waited).toMatchObject({status:"completed",result:"42 from the fake"});
    expect(got.taskId).toBe(created.taskId);expect(resumed.error).toBeNull();expect(again).toMatchObject({status:"completed",result:"42 from the fake"});
    // Stored like every other session, on this PC and in this folder.
    expect(await f.db.getTask(created.taskId)).toMatchObject({executionHostId:f.hostId,workspaceId:f.workspace.id,owned:true,ownership:"claudex-workhouse"});
    expect(f.starts).toEqual([f.workspace.id]);
    const turns=fs.readFileSync(path.join(f.bin,"codex-turns.jsonl"),"utf8").trim().split("\n").map(line=>JSON.parse(line));expect(turns.every(turn=>turn.cwd===f.workspace.canonicalPath)).toBe(true);
    // The access ended with the task, and nothing usable was kept.
    const seen=f.seen(provider),token=seen.headers.Authorization!.slice(7),config=fs.readFileSync(path.join(f.home,"config.json"),"utf8");
    expect(new URL(seen.url).hostname).toBe("127.0.0.1");expect(token).not.toBe("inherited");expect(seen.headers["X-Claudex-Workhouse-Task-Id"]).toBe(id);
    expect(await post(seen.url,seen.headers,'{"jsonrpc":"2.0","id":1,"method":"tools/list"}')).toBe(401);
    expect(config).not.toContain(token);expect(JSON.stringify(await f.db.getTask(id))).not.toContain(token);
    expect(JSON.stringify(seen)).not.toContain(JSON.parse(config).credential);
    if(provider==="antigravity")await until(()=>!fs.existsSync(path.join(f.home,"managed-mcp"))||!fs.readdirSync(path.join(f.home,"managed-mcp")).length);
  },90_000);

  it("never gives a new session more than the asking task has, and names why a provider cannot run",async()=>{
    const f=await open({gemini:false});fs.writeFileSync(path.join(f.bin,"signed-out"),"");
    const create=(provider:string,automationLevel?:string,model?:string)=>["managed_provider_task_create",{provider,prompt:"q",...(automationLevel?{automationLevel}:{}),...(model?{model}:{}),idempotencyKey:key()}];
    const result=await f.finish(await f.start("claude",[create("claude","full"),create("claude","auto"),create("codex"),create("antigravity"),create("deepseek"),create("claude","read","gpt-fake"),create("claude")],"read"));
    expect(result[0].error).toContain("exceeds this source task's");expect(result[1].error).toContain("exceeds this source task's");
    expect(result[2].error).toMatch(/Codex is installed on Test PC but not signed in/);expect(result[3].error).toMatch(/Gemini Antigravity cannot run on Test PC.*not installed/);
    expect(result[4].error).toMatch(/DeepSeek sessions run on the Workhouse server only/);expect(result[5].error).toContain("is not enabled");
    expect((await f.db.getTask(result[6].taskId))?.permissionProfile).toBe(":read-only");
    expect((await f.db.listTasks()).filter((task:DeckTask)=>task.title!=="source")).toHaveLength(1);
  },60_000);

  it("holds a task to the level its process was started with, whatever the stored row says",async()=>{
    const f=await open(),id=await f.start("claude",[["managed_provider_task_wait",{taskId:"missing"}],["managed_provider_task_create",{provider:"codex",prompt:"q",automationLevel:"full",idempotencyKey:key()}]],"read");
    await f.db.upsertTask({...(await f.db.getTask(id))!,permissionProfile:":danger-full-access",metadata:{automationLevel:"full"}});
    expect((await f.finish(id))[1].error).toContain("exceeds this source task's");
  },60_000);

  it("keeps working for a task that was running while the Worker restarted, and refuses strangers",async()=>{
    const f=await open(),id=await f.start("claude",[["managed_provider_task_create",{provider:"codex",prompt:"STEPS[[\"managed_provider_task_wait\",{\"taskId\":\"none\"}]]END",automationLevel:"read",idempotencyKey:key()}],["managed_provider_task_wait",{taskId:"LAST",timeoutMs:20000}]]);
    await until(()=>fs.existsSync(path.join(f.bin,"seen-claude.json")));const seen=f.seen("claude"),list='{"jsonrpc":"2.0","id":1,"method":"tools/list"}';
    // The process of the source is held still, so it is certainly alive for each check.
    const pid=loadWorkerConfig(f.home).tasks.find(task=>task.id===id)!.pid!;process.kill(-pid,"SIGSTOP");
    try{
      expect(await post(seen.url,seen.headers,list)).toBe(200);
      expect(await post(seen.url,{...seen.headers,Authorization:`Bearer ${"x".repeat(43)}`},list)).toBe(401);
      expect(await post(seen.url,{...seen.headers,"X-Claudex-Workhouse-Task-Id":"claude:remote:other"},list)).toBe(401);
      expect(await post(seen.url,{...seen.headers,Origin:"https://example.com"},list)).toBe(403);
      expect(await post(seen.url,{...seen.headers,Host:"example.com"},list)).toBe(403);
      expect(await post(seen.url,seen.headers,"x".repeat(600*1024)).catch(()=>413)).toBe(413);
      await f.restart();
      await until(async()=>await post(seen.url,seen.headers,list).catch(()=>0)===200);
    }finally{process.kill(-pid,"SIGCONT");}
  },60_000);

  it("offers nothing when the server does not have the feature, and nothing to a conversation",async()=>{
    const f=await open({managed:false});expect(await f.finish(await f.start("claude",[["list"]]))).toEqual({noTools:true});
    await f.close();vi.unstubAllEnvs();
    const g=await open();expect(await g.finish(await g.start("claude",[["list"]],"read",{runtimeProfile:"conversation"}))).toEqual({noTools:true});
  },60_000);
});
