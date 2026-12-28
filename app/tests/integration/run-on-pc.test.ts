import {spawn,type ChildProcess} from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {DeckDatabase} from "../../src/server/db/client.js";

// The built server and a real Worker, each with a home of its own. Only the
// three official CLIs are replaced, on both computers.
const app=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../.."),root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),"run-on-pc-")));
const data=path.join(root,"server"),nas=path.join(root,"nas","project-a"),pcHome=path.join(root,"pc"),space=path.join(pcHome,"workhouse"),pcBin=path.join(pcHome,".local","bin"),serverBin=path.join(root,"server-bin");
let server:ChildProcess,worker:ChildProcess|null=null,origin="",log="",workspaceId="",hostId="";
const dockerSocket=path.join(root,"docker.sock");let mounts:object[]=[],docker:http.Server;
const fixture=path.join(app,"tests/fixtures/fake-agent-cli.mjs");
const install=(folder:string,names:string[])=>{fs.mkdirSync(folder,{recursive:true});for(const name of names){fs.copyFileSync(fixture,path.join(folder,name));fs.chmodSync(path.join(folder,name),0o755);}};
const inherited=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith("CLAUDEX_")&&!["VITEST","NODE_ENV","HOME","PATH"].includes(key)));
const systemPath=`${path.dirname(process.execPath)}:/usr/bin:/bin`;
async function api(method:string,url:string,body?:unknown,status=200):Promise<any>{
  const answer=await fetch(`${origin}${url}`,{method,headers:{"x-claudex-workhouse-test-user":"admin@example.com","x-claudex-workhouse-request":"1",origin,...(body?{"content-type":"application/json","idempotency-key":crypto.randomUUID()}:{})},...(body?{body:JSON.stringify(body)}:{})}),value=await answer.json().catch(()=>null) as any;
  // The tests start more sessions in a minute than a person may.
  if(answer.status===429&&status!==429){await new Promise(resolve=>setTimeout(resolve,1_000*(Number(value?.errorParams?.seconds)||5)));return api(method,url,body,status);}
  if(answer.status!==status)throw new Error(`${method} ${url}: ${answer.status} ${JSON.stringify(value)} ${reason()}`);return value;
}
async function until<T>(read:()=>Promise<T|null|undefined|false>|T|null|undefined|false,what:string,ms=30_000):Promise<T>{for(const end=Date.now()+ms;;){const value=await read();if(value)return value;if(Date.now()>end)throw new Error(`Timed out: ${what} ${reason()}`);await new Promise(resolve=>setTimeout(resolve,400));}}
const reason=()=>[...log.matchAll(/"(?:message|err)\\?":\s*\\?"[^"]{0,300}/g)].slice(-3).map(item=>item[0]).join(" | ");
const calls=(folder:string)=>fs.existsSync(path.join(folder,"calls.jsonl"))?fs.readFileSync(path.join(folder,"calls.jsonl"),"utf8").trim().split("\n").map(line=>JSON.parse(line)):[];
const workerEnvironment=()=>({...inherited,HOME:pcHome,PATH:systemPath,CLAUDEX_WORKHOUSE_WORKER_HOME:path.join(pcHome,"worker"),CLAUDEX_WORKHOUSE_SPACE:space}) as NodeJS.ProcessEnv;
const cli=path.join(app,"dist-server/desktop-worker/cli.js");
const startWorker=async()=>{worker=spawn(process.execPath,[cli,"run"],{cwd:pcHome,env:workerEnvironment(),stdio:["ignore","pipe","pipe"]});for(const stream of [worker.stdout!,worker.stderr!])stream.on("data",part=>{log=(log+part).slice(-6000);});await until(async()=>(await api("GET","/api/run-on-pc")).device?.online,"the Worker connects");};
const end=async(child:ChildProcess|null)=>{if(!child||child.exitCode!==null)return;const gone=new Promise(resolve=>child.once("exit",resolve));child.kill("SIGTERM");const timer=setTimeout(()=>child.kill("SIGKILL"),8_000);await gone;clearTimeout(timer);};
const runEnds=(id:string)=>until(async()=>{const run=(await api("GET","/api/run-on-pc")).runs.find((item:any)=>item.id===id);if(run?.state==="asking")throw new Error(`The run asks: ${run.code} ${run.detail} ${run.files} ${reason()}`);return run&&run.state!=="running"?run:null;},"the run ends",60_000);
const link=async(folder:string)=>(await api("GET","/api/run-on-pc")).folders.find((item:any)=>item.path===folder);
const returned=(folder:string)=>until(async()=>{const item=await link(folder);return item&&!item.onDevice?item:null;},"the files come back");
const thread=(provider:string,taskId:string)=>until(async()=>{const{task}=await api("GET",`/api/tasks/${provider}/${encodeURIComponent(taskId)}`);return task.threadId&&["completed","failed","stopped"].includes(task.status)?task:null;},"the turn ends");

beforeAll(async()=>{
  const port=await new Promise<number>(resolve=>{const probe=net.createServer().listen(0,"127.0.0.1",()=>{const{port}=probe.address() as net.AddressInfo;probe.close(()=>resolve(port));});});
  origin=`http://127.0.0.1:${port}`;fs.mkdirSync(path.join(data,"config"),{recursive:true});fs.mkdirSync(path.join(data,"data"));fs.mkdirSync(nas,{recursive:true});fs.mkdirSync(pcHome);
  install(serverBin,["claude","codex","agy"]);install(pcBin,["claude","codex","agy"]);
  for(const [folder,name] of [["claude-bin","claude"],["codex-bin","codex"],["bin","agy"]] as const){fs.mkdirSync(path.join(data,"runtime",folder),{recursive:true});fs.symlinkSync(path.join(serverBin,name),path.join(data,"runtime",folder,name));}
  const db=new DeckDatabase(path.join(app,"src/server/db/sqlite-worker.py"),path.join(data,"data","claudex-workhouse.sqlite"));await db.ping(60_000);await db.close();
  fs.writeFileSync(path.join(data,"config","claudex-workhouse.json"),JSON.stringify({host:"127.0.0.1",port,externalOrigin:origin,allowedEmail:"admin@example.com",teamDomain:"",audience:"",authMode:"test",promptMaxLength:20000,commandTimeoutMs:15000,commandOutputLimit:2097152,claudeBinary:path.join(serverBin,"claude")}));
  fs.writeFileSync(path.join(data,"config","projects.json"),JSON.stringify({projects:[{id:"p",name:"P",path:nas}]}));
  docker=http.createServer((request,response)=>response.end(JSON.stringify(request.url==="/info"?{Containers:1,DockerRootDir:"/var/lib/docker"}:request.url==="/volumes"?{Volumes:[],Warnings:null}:[{Id:"1",Names:["/game"],State:"exited",Mounts:mounts}])));await new Promise<void>(resolve=>docker.listen(dockerSocket,resolve));
  server=spawn(process.execPath,["dist-server/index.js"],{cwd:app,env:{...inherited,HOME:path.join(root,"server-home"),PATH:`${serverBin}:${systemPath}`,CLAUDEX_WORKHOUSE_APP_ROOT:path.dirname(app),CLAUDEX_WORKHOUSE_DATA_ROOT:data,CLAUDEX_WORKHOUSE_AUTH_MODE:"test",CLAUDEX_WORKHOUSE_TEST_MODE:"1",CLAUDEX_WORKHOUSE_TEST_DOCKER_SOCKET:dockerSocket,CLAUDEX_WORKHOUSE_ALLOWED_EMAIL:"admin@example.com",CLAUDEX_WORKHOUSE_HOST:"127.0.0.1",CLAUDEX_WORKHOUSE_PORT:String(port),CLAUDEX_WORKHOUSE_EXTERNAL_ORIGIN:origin} as NodeJS.ProcessEnv,stdio:["ignore","pipe","pipe"]});
  for(const stream of [server.stdout!,server.stderr!])stream.on("data",part=>{log=(log+part).slice(-6000);});
  await until(()=>{if(server.exitCode!==null)throw new Error(log);return fetch(`${origin}/api/health/live`).then(answer=>answer.ok,()=>false);},"the server starts",110_000);
  const{pairing}=await api("POST","/api/hosts/pairings",{}),pair=spawn(process.execPath,[cli,"pair","--url",origin,"--code",pairing.code,"--name","Test PC"],{env:workerEnvironment(),stdio:"ignore"});await new Promise(resolve=>pair.once("exit",resolve));
  hostId=(await api("GET","/api/hosts")).hosts.find((item:any)=>item.id!=="local").id;const{settings}=await api("GET","/api/system-settings/device-status");await api("PUT","/api/system-settings/device-status",{...settings,hostId});await startWorker();
  workspaceId=(await api("GET","/api/workspaces")).workspaces.find((item:any)=>item.canonicalPath===nas).id;
},150_000);
afterAll(async()=>{await end(worker);await end(server);docker?.closeAllConnections();docker?.close();fs.rmSync(root,{recursive:true,force:true,maxRetries:5,retryDelay:200});},40_000);

describe.each([["claude","claude"],["codex","codex"],["antigravity","agy"]] as const)("%s on the PC",(provider,binary)=>{
  const folder=`${binary} 앱`,server=()=>path.join(nas,folder),mine=(where:string)=>calls(where).filter(item=>item.name===binary);
  let taskId="",device="",model:string|null=null;
  it("starts with a copy of one folder and sends its files back",async()=>{
    fs.mkdirSync(server());fs.writeFileSync(path.join(server(),"설명.md"),"안녕");fs.writeFileSync(path.join(server(),".env"),"TOKEN=1");
    // The screen always names a Gemini model.
    if(provider==="antigravity")model=(await api("GET","/api/system-settings/models")).settings.antigravity.models[0].id;
    expect(await api("POST","/api/run-on-pc/preview",{workspaceId,folder})).toMatchObject({files:1,secrets:{names:[".env"]}});
    const{run}=await api("POST","/api/run-on-pc/tasks",{provider,model,projectId:"p",workspaceId,folder,prompt:"WRITE first.txt",automationLevel:"full",dangerConfirmation:true,fullAccessAcknowledged:true,acknowledgementVersion:1}),done=await runEnds(run.id);expect(done).toMatchObject({state:"done",copied:1,excluded:[".env"]});taskId=done.taskId;
    await thread(provider,taskId);await returned(folder);device=(await link(folder)).devicePath;expect(path.dirname(device)).toBe(space);
    expect(mine(pcBin).at(-1)).toMatchObject({cwd:device,resumed:false});expect(mine(pcBin).at(-1).prompt).toContain("no .git folder");expect(mine(pcBin).at(-1).prompt).toMatch(/Programs on this computer: .*Node\.js/);expect(mine(pcBin).at(-1).prompt).not.toContain("Large files stayed");expect(mine(serverBin)).toEqual([]);
    expect(fs.readFileSync(path.join(server(),"first.txt"),"utf8")).toBe(`${binary} wrote first.txt`);expect(fs.readdirSync(device).sort()).toEqual([".workhouse","first.txt","설명.md"].sort());
  },90_000);
  it("continues the same conversation there with the newest server files, while a session of the server works beside it",async()=>{
    fs.writeFileSync(path.join(server(),"설명.md"),"서버에서 고침");const before=(await thread(provider,taskId)).threadId;
    const{task}=await api("POST",`/api/tasks/${provider}/${encodeURIComponent(taskId)}/messages`,{prompt:"WAIT then WRITE second.txt"});taskId=task.id;
    await until(()=>mine(pcBin).length===2,"the second turn starts");expect(mine(pcBin)[1]).toMatchObject({cwd:device,resumed:true,session:before});expect(fs.readFileSync(path.join(device,"설명.md"),"utf8")).toBe("서버에서 고침");
    const beside=(await api("POST","/api/tasks",{provider,model,projectId:"p",workspaceId,prompt:"WRITE beside.txt",automationLevel:"full",dangerConfirmation:true,fullAccessAcknowledged:true,acknowledgementVersion:1})).task;await thread(provider,beside.id);
    expect(beside.prompt).toBe("WRITE beside.txt");expect(mine(serverBin).at(-1)).toMatchObject({cwd:nas});expect(mine(serverBin).at(-1).prompt).toContain(`being worked on on another computer right now:\n- ${JSON.stringify(folder)}`);expect(fs.existsSync(path.join(nas,"beside.txt"))).toBe(true);
    fs.writeFileSync(path.join(pcBin,"go"),"");await thread(provider,taskId);await returned(folder);fs.rmSync(path.join(pcBin,"go"));expect(fs.existsSync(path.join(server(),"second.txt"))).toBe(true);
  },90_000);
  it("moves to the server and back to the PC as one conversation",async()=>{
    for(const [onDevice,where,file] of [[false,serverBin,"third.txt"],[true,pcBin,"fourth.txt"]] as const){
      const url=`/api/tasks/${provider}/${encodeURIComponent(taskId)}`;expect(await api("PUT",`${url}/device`,{onDevice,folder})).toMatchObject({onDevice,reason:null});
      const{run}=await api("POST",`${url}/messages`,{prompt:`WRITE ${file}`});expect(run).toBeTruthy();const done=await runEnds(run.id);expect(done).toMatchObject({state:"done"});taskId=done.taskId;await thread(provider,taskId);
      const call=mine(where).at(-1);expect(call.prompt).toContain("WRITE first.txt");expect(call.prompt).toContain(`${binary} answered second.txt`);expect(call.cwd).toBe(onDevice?await until(()=>device,"device"):nas);
      if(onDevice){await returned(folder);expect(fs.existsSync(path.join(server(),file))).toBe(true);}else expect(fs.existsSync(path.join(nas,file))).toBe(true);
      expect((await api("GET",`/api/tasks/${provider}/${encodeURIComponent(taskId)}/earlier`)).parts.length).toBeGreaterThan(0);
    }
  },120_000);
});

describe("work that finds its own way",()=>{
  const body=(folder:string,prompt:string)=>({provider:"claude",projectId:"p",workspaceId,folder,prompt,automationLevel:"full",dangerConfirmation:true,fullAccessAcknowledged:true,acknowledgementVersion:1});
  it("starts a large folder with its sources; the task fetches the rest itself and reads files beside it",async()=>{
    const MB=1024*1024,at=(name:string)=>path.join(nas,"큰 게임",name);fs.mkdirSync(at("영상"),{recursive:true});fs.mkdirSync(at("src"));fs.mkdirSync(path.join(nas,"공용"),{recursive:true});fs.writeFileSync(at("package.json"),"{}");fs.writeFileSync(at("src/a.ts"),"code");fs.writeFileSync(path.join(nas,"공용/규칙.md"),"rules");fs.writeFileSync(path.join(nas,"공용/.env"),"TOKEN=1");
    for(const [name,size] of [["영상/원본.mp4",300*MB],["영상/짧은.mp4",7*MB]] as const){fs.writeFileSync(at(name),"");fs.truncateSync(at(name),size);}
    expect(await api("POST","/api/run-on-pc/suggest",{workspaceId,prompt:"큰 게임의 버그를 고쳐 줘"})).toMatchObject({folder:"큰 게임",candidates:expect.arrayContaining([{folder:"큰 게임",reason:"request"}])});
    expect((await api("POST","/api/run-on-pc/suggest",{workspaceId,prompt:"버그를 고쳐 줘"})).folder).toBeNull();
    // The owner's own name for it leads there too.
    const list=`/api/run-on-pc/projects/${workspaceId}`,project={id:crypto.randomUUID(),name:"용의 성",aliases:["dragon"],folders:["큰 게임"],reads:[],copies:[],ask:false,joins:false,fresh:null};expect(await api("GET",list)).toEqual({revision:0,projects:[],serverWords:[],always:false});
    expect(await api("PUT",list,{revision:0,projects:[project],serverWords:["라이브 반영"]})).toMatchObject({revision:1,projects:[project]});await api("PUT",list,{revision:0,projects:[],serverWords:[]},409);await api("PUT",list,{revision:1,projects:[{...project,folders:["../x"]}],serverWords:[]},400);
    expect(await api("POST","/api/run-on-pc/suggest",{workspaceId,prompt:"용의 성 버그를 고쳐 줘"})).toMatchObject({folder:"큰 게임",project:"용의 성"});expect(await api("POST","/api/run-on-pc/suggest",{workspaceId,prompt:"용의 성 라이브 반영"})).toMatchObject({folder:null,server:true});
    expect(await api("POST","/api/run-on-pc/preview",{workspaceId,folder:"큰 게임"})).toMatchObject({files:4,held:{files:2,bytes:307*MB}});
    // The start itself asks when the folder is not clear, and leaves work for the server there.
    const count=async()=>(await api("GET","/api/run-on-pc")).runs.length,before=await count(),{folder:_,...plain}=body("","");
    expect(await api("POST","/api/run-on-pc/tasks",{...plain,prompt:"버그를 고쳐 줘",auto:true},409)).toMatchObject({code:"RUN_ON_PC_ASK"});expect(await api("POST","/api/run-on-pc/tasks",{...plain,prompt:"용의 성 라이브 반영",auto:true},409)).toMatchObject({code:"RUN_ON_PC_ASK"});
    expect((await api("PUT",`/api/run-on-pc/always/${workspaceId}`,{always:true})).always).toEqual([workspaceId]);expect((await api("GET",list)).always).toBe(true);
    expect(await api("POST","/api/run-on-pc/tasks",{...plain,prompt:"용의 성 라이브 반영",auto:true},409)).toMatchObject({code:"RUN_ON_PC_STAYS"});expect(await count()).toBe(before);
    expect((await api("PUT",`/api/run-on-pc/always/${workspaceId}`,{always:false})).always).toEqual([]);
    // Without a list of projects a folder has a workspace of its own, as before.
    await api("PUT",list,{revision:1,projects:[],serverWords:[]});
    const tools=[["pc_left_out_files_list",{}],["pc_left_out_files_fetch",{paths:["영상/짧은.mp4"]}],["pc_workspace_files_list",{folder:"공용"}],["pc_workspace_file_get",{path:"공용/규칙.md"}],["pc_workspace_file_get",{path:"공용/.env"}],["pc_workspace_file_get",{path:"../../etc/hostname"}]].map(([name,input])=>`TOOL ${name} ${JSON.stringify(input)} END`).join(" ");
    const{run}=await api("POST","/api/run-on-pc/tasks",{...body("큰 게임",`${tools} WRITE done.txt`),folderPicked:true}),done=await runEnds(run.id);await thread("claude",done.taskId);await returned("큰 게임");
    const prompt=calls(pcBin).at(-1).prompt;expect(prompt).toContain("Large files stayed on the server for now: 2 files, 307 MB");expect(prompt).toContain("pc_workspace_file_get");
    const answers=JSON.parse(fs.readFileSync(path.join(pcBin,"answers.json"),"utf8"));
    expect(answers[0]).toMatchObject({total:2});expect(answers[1]).toMatchObject({fetched:["영상/짧은.mp4"]});expect(answers[2]).toMatchObject({entries:[{name:"규칙.md"}],leftOut:1});expect(answers[3]).toMatchObject({path:".workhouse/reference/공용/규칙.md",readOnly:true});expect(answers[4].error).toContain("cannot be read");expect(answers[5].error).toContain("cannot be read");
    const device=(await link("큰 게임")).devicePath;expect(fs.statSync(path.join(device,"영상/짧은.mp4")).size).toBe(7*MB);expect(fs.existsSync(path.join(device,"영상/원본.mp4"))).toBe(false);expect(fs.readFileSync(path.join(device,".workhouse/reference/공용/규칙.md"),"utf8")).toBe("rules");
    expect(fs.existsSync(at("done.txt"))).toBe(true);expect(fs.statSync(at("영상/원본.mp4")).size).toBe(300*MB);expect((await link("큰 게임")).problem).toBeNull();
  },90_000);
  it("takes several folders at the places they have on the server, keeps to the newest server files, and moves both ways",async()=>{
    const list=`/api/run-on-pc/projects/${workspaceId}`,at=(name:string)=>path.join(nas,name),put=(name:string,text:string)=>{fs.mkdirSync(path.dirname(at(name)),{recursive:true});fs.writeFileSync(at(name),text);},revision=(await api("GET",list)).revision;
    put("봇/상점/a.txt","a");put("봇/상점ui/b.txt","b");put("표지/c.txt","c");put("AGENTS.md","rules");put("공용/규칙.md","rules");put("도구/pull.cjs","require('fs').writeFileSync('live.json',process.argv[2])");
    const row=(name:string,change:object)=>({id:crypto.randomUUID(),name,aliases:[],folders:[],reads:["공용"],copies:[],ask:false,joins:false,fresh:null,...change}),tale=row("달빛",{folders:["봇/상점"],ask:true,fresh:{label:"새로 받기",prefix:"봇/달빛",command:"도구/pull.cjs card-1"}});
    await api("PUT",list,{revision,serverWords:[],projects:[row("별빛상점",{folders:["봇/상점","봇/상점ui"]}),row("표지 그림",{aliases:["표지"],folders:["표지"],joins:true}),tale]});
    expect(await api("POST","/api/run-on-pc/preview",{workspaceId,folder:"봇/상점",prompt:"별빛상점 고쳐 줘"})).toMatchObject({files:2,together:["봇/상점","봇/상점ui"],reads:["공용"]});
    const begin=async(prompt:string,change:object={})=>{const{run}=await api("POST","/api/run-on-pc/tasks",{...body("봇/상점",prompt),...change}),done=await runEnds(run.id);await thread("claude",done.taskId);return done;};
    // Nobody chose a folder: the name in the request is enough.
    await begin("별빛상점 진열을 고쳐 줘",{folder:"",auto:true});expect(calls(pcBin).at(-1).prompt).toContain('Work only in: "봇/상점", "봇/상점ui"');for(const name of ["봇/상점","봇/상점ui"])await returned(name);
    const first=await begin("별빛상점 WRITE 봇/상점ui/new.txt"),call=calls(pcBin).at(-1),tree=call.cwd,pc=(name:string)=>path.join(tree,name);for(const name of ["봇/상점","봇/상점ui"])await returned(name);
    expect(path.dirname(tree)).toBe(space);expect(call.prompt).toContain('Work only in: "봇/상점", "봇/상점ui"');expect(call.prompt).toContain('For reading only: "공용"');expect(fs.readFileSync(at("봇/상점ui/new.txt"),"utf8")).toContain("wrote");for(const name of ["AGENTS.md","공용/규칙.md","봇/상점/a.txt"])expect(fs.existsSync(pc(name)),name).toBe(true);expect(fs.existsSync(pc("표지"))).toBe(false);
    // The next request: newest files of the server, and what was left on the PC is set aside.
    fs.writeFileSync(pc("봇/상점/a.txt"),"left on the pc");put("봇/상점ui/b.txt","newest");put("공용/규칙.md","newest rules");const url=`/api/tasks/claude/${encodeURIComponent(first.taskId)}`;await api("POST",`${url}/messages`,{prompt:"WRITE 봇/상점/second.txt"});await until(()=>fs.existsSync(at("봇/상점/second.txt")),"the second turn comes back");
    expect(fs.readFileSync(at("봇/상점/a.txt"),"utf8")).toBe("a");expect(fs.readFileSync(pc("봇/상점ui/b.txt"),"utf8")).toBe("newest");expect(fs.readFileSync(pc("공용/규칙.md"),"utf8")).toBe("newest rules");const shop=await returned("봇/상점");expect(shop.aside).toMatchObject([{count:1,files:["a.txt"]}]);expect(fs.readFileSync(path.join(shop.aside[0].place,"a.txt"),"utf8")).toBe("left on the pc");
    expect((await api("POST",`/api/run-on-pc/folders/${shop.id}/seen`,{})).folders.find((item:any)=>item.id===shop.id).aside).toEqual([]);expect(fs.existsSync(path.join(shop.aside[0].place,"a.txt"))).toBe(true);
    // Pictures for this project: their folder is worked in, the project goes along.
    await thread("claude",first.taskId);await begin("별빛상점 표지 WRITE 표지/cover.txt");await returned("표지");expect(calls(pcBin).at(-1)).toMatchObject({cwd:tree});expect(calls(pcBin).at(-1).prompt).toContain('Work only in: "표지"');expect(fs.existsSync(at("표지/cover.txt"))).toBe(true);
    // Back to the server and to the PC again.
    let taskId=first.taskId;for(const[onDevice,where]of [[false,serverBin],[true,pcBin]] as const){const task=`/api/tasks/claude/${encodeURIComponent(taskId)}`;expect(await api("PUT",`${task}/device`,{onDevice,folder:"봇/상점"})).toMatchObject({onDevice});const{run}=await api("POST",`${task}/messages`,{prompt:`WRITE 봇/상점/${onDevice}.txt`}),done=await runEnds(run.id);taskId=done.taskId;await thread("claude",taskId);expect(calls(where).at(-1).cwd).toBe(onDevice?tree:nas);if(onDevice)await returned("봇/상점");expect(fs.existsSync(at(`봇/상점/${onDevice}.txt`))).toBe(true);}
    // The newest version in a folder of its own.
    expect(await api("POST","/api/run-on-pc/suggest",{workspaceId,prompt:"달빛 새 장면"})).toMatchObject({folder:null,fresh:{project:tale.id,label:"새로 받기"}});await begin("달빛 새 장면",{folder:"",fresh:tale.id});
    const made=fs.readdirSync(at("봇")).find(name=>name.startsWith("달빛-"))!;expect(fs.readFileSync(at(`봇/${made}/live.json`),"utf8")).toBe("card-1");expect(fs.readFileSync(pc(`봇/${made}/live.json`),"utf8")).toBe("card-1");await returned(`봇/${made}`);
    await api("PUT",list,{revision:(await api("GET",list)).revision,projects:[],serverWords:[]});
  },150_000);
  it("runs in two folders at once while the server works in a third",async()=>{
    for(const name of ["둘-가","둘-나"]){fs.mkdirSync(path.join(nas,name));fs.writeFileSync(path.join(nas,name,"a.txt"),name);}
    const runs=await Promise.all(["둘-가","둘-나"].map(async name=>(await api("POST","/api/run-on-pc/tasks",body(name,"WAIT WRITE own.txt"))).run));const done=await Promise.all(runs.map(item=>runEnds(item.id)));
    expect((await Promise.all(["둘-가","둘-나"].map(link))).every(item=>item.onDevice)).toBe(true);
    const{task}=await api("POST","/api/tasks",{...body("","WRITE third.txt"),folder:undefined});await thread("claude",task.id);const notice=calls(serverBin).at(-1).prompt;expect(notice).toContain('"둘-가"');expect(notice).toContain('"둘-나"');
    fs.writeFileSync(path.join(pcBin,"go"),"");for(const item of done)await thread("claude",item.taskId);for(const name of ["둘-가","둘-나"]){await returned(name);expect(fs.existsSync(path.join(nas,name,"own.txt"))).toBe(true);}fs.rmSync(path.join(pcBin,"go"));
  },90_000);
});

describe("a folder that a container uses",()=>{
  const body=(folder:string)=>({provider:"claude",projectId:"p",workspaceId,folder,prompt:"WRITE x.txt",automationLevel:"full",dangerConfirmation:true,fullAccessAcknowledged:true,acknowledgementVersion:1});
  it("is refused with its name, also inside and above, and while Docker does not answer",async()=>{
    fs.mkdirSync(path.join(nas,"trial/data/app-save/1"),{recursive:true});fs.mkdirSync(path.join(nas,"plain"));mounts=[{Type:"bind",Source:path.join(nas,"trial/data/app-save"),RW:true}];
    for(const folder of ["","trial","trial/data/app-save","trial/data/app-save/1"])expect(await api("POST","/api/run-on-pc/preview",{workspaceId,folder},409)).toMatchObject({code:"FOLDER_CONTAINER",errorParams:{name:"game"}});
    expect(await api("POST","/api/run-on-pc/tasks",body("trial"),409)).toMatchObject({code:"FOLDER_CONTAINER"});expect(await api("POST","/api/run-on-pc/preview",{workspaceId,folder:"plain"})).toMatchObject({files:0});
    mounts=[{Type:"bind",Source:nas,RW:false}];expect(await api("POST","/api/run-on-pc/preview",{workspaceId,folder:"plain"})).toMatchObject({readBy:{names:["game"]}});
    fs.renameSync(dockerSocket,`${dockerSocket}.away`);try{expect(await api("POST","/api/run-on-pc/preview",{workspaceId,folder:"plain"},409)).toMatchObject({code:"FOLDER_DOCKER_UNKNOWN"});}finally{fs.renameSync(`${dockerSocket}.away`,dockerSocket);mounts=[];}
  },30_000);
});

describe("downloading a large file",()=>{
  it("sends it uncompressed with its size, resumes it, and stops the PC when the phone goes away",async()=>{
    const{workspace}=await api("POST","/api/run-on-pc/general",{name:"PC 작업"}),blob=crypto.randomBytes(5*1024*1024+3);
    fs.writeFileSync(path.join(nas,"a.apk"),blob);fs.writeFileSync(path.join(workspace.canonicalPath,"a.apk"),blob);fs.writeFileSync(path.join(workspace.canonicalPath,"huge.apk"),"");fs.truncateSync(path.join(workspace.canonicalPath,"huge.apk"),2*1024*1024*1024);
    const user={"x-claudex-workhouse-test-user":"admin@example.com"},get=(id:string,name="a.apk",init:RequestInit={})=>fetch(`${origin}/api/workspaces/${id}/files/download?path=${encodeURIComponent(name)}`,{...init,headers:{...user,"accept-encoding":"gzip, deflate, br",...init.headers}});
    for(const id of [workspaceId,workspace.id]){
      const whole=await get(id);expect(whole.headers.get("content-encoding")).toBeNull();expect(whole.headers.get("content-length")).toBe(String(blob.length));expect(Buffer.from(await whole.arrayBuffer()).equals(blob)).toBe(true);
      const etag=whole.headers.get("etag")!,rest=await get(id,"a.apk",{headers:{range:"bytes=3000000-","if-range":etag}});expect(rest.status).toBe(206);expect(rest.headers.get("etag")).toBe(etag);expect(Buffer.from(await rest.arrayBuffer()).equals(blob.subarray(3000000))).toBe(true);
      const head=await get(id,"a.apk",{method:"HEAD"});expect(head.status).toBe(200);expect(head.headers.get("content-length")).toBe(String(blob.length));
      for(const outside of ["../a.apk","/etc/hostname"])expect((await get(id,outside)).status).toBeGreaterThanOrEqual(400);
    }
    const opened=()=>fs.readdirSync(`/proc/${worker!.pid}/fd`).filter(item=>{try{return fs.readlinkSync(`/proc/${worker!.pid}/fd/${item}`).endsWith(".apk");}catch{return false;}}).length;
    if(process.platform==="linux"){
      expect(opened()).toBe(0);const phone=new AbortController(),partial=await get(workspace.id,"huge.apk",{signal:phone.signal});await partial.body!.getReader().read();expect(opened()).toBe(1);
      phone.abort();await until(()=>opened()===0,"the PC closes the file",10_000);
    }
  },60_000);
});

describe("a PC that goes away",()=>{
  it("leaves the folder closed until its files are back",async()=>{
    fs.mkdirSync(path.join(nas,"lost"));fs.writeFileSync(path.join(nas,"lost","a.txt"),"a");
    const{run}=await api("POST","/api/run-on-pc/tasks",{provider:"claude",projectId:"p",workspaceId,folder:"lost",prompt:"WAIT WRITE late.txt",automationLevel:"full",dangerConfirmation:true,fullAccessAcknowledged:true,acknowledgementVersion:1});const done=await runEnds(run.id);expect(done.state).toBe("done");
    await end(worker);await until(async()=>(await api("GET","/api/run-on-pc")).device.online===false,"the PC is gone");fs.writeFileSync(path.join(pcBin,"go"),"");
    await new Promise(resolve=>setTimeout(resolve,1_000));expect(await link("lost")).toMatchObject({onDevice:true});expect(fs.existsSync(path.join(nas,"lost","late.txt"))).toBe(false);
    await startWorker();await returned("lost");expect(fs.existsSync(path.join(nas,"lost","late.txt"))).toBe(true);
  },90_000);
  it("makes a general workspace that has no server folder",async()=>{
    const{workspace}=await api("POST","/api/run-on-pc/general",{name:"PC 작업"});expect(workspace).toMatchObject({hostId,canonicalPath:path.join(space,"PC 작업")});
    const{task}=await api("POST","/api/tasks",{provider:"antigravity",projectId:workspace.projectId,workspaceId:workspace.id,executionHostId:hostId,prompt:"WRITE here.txt",automationLevel:"full",dangerConfirmation:true,fullAccessAcknowledged:true,acknowledgementVersion:1});await thread("antigravity",task.id);expect(fs.existsSync(path.join(space,"PC 작업","here.txt"))).toBe(true);
    expect((await api("GET","/api/workspaces")).workspaces.map((item:any)=>item.id)).toContain(workspace.id);
  },60_000);
});
