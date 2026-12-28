import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ContainerMount } from "../../src/server/container-mounts.js";
import { FolderSyncHost } from "../../src/server/folder-sync-worker.js";
import { prepareSpaceWorkspace } from "../../src/server/desktop-worker/space.js";
import { registerPcFileTools } from "../../src/server/pc-file-tools.js";
import { FOLDERS_SETTING_KEY, OLD_PAIRS_SETTING_KEY, PcFolders, type PcFoldersDependencies } from "../../src/server/pc-folders.js";

// The service that decides who may write, with a real folder on each side and
// the Worker's own code behind a hub that can be switched off.
let root:string,nas:string,space:string,settings:Map<string,any>,workspaces:Map<string,any>,tasks:any[],online:boolean,now:number,config:any,sent:string[],hold:((command:string)=>Promise<void>|void)|null,refresh:(task:any)=>any;
let deps:PcFoldersDependencies,mounts:()=>ContainerMount[];
const put=(file:string,value="x")=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);},text=(file:string)=>fs.readFileSync(file,"utf8");
const row=(id:string,canonicalPath:string,hostId="local")=>({id,projectId:"p",hostId,rootId:"r",relativePath:id,canonicalPath,displayName:id,archivedAt:null});
const task=(patch:object)=>({id:"t",status:"running",executionHostId:"local",workspaceId:"bots",cwd:null,permissionProfile:":workspace",metadata:{},...patch});
const none=()=>false;
beforeEach(()=>{
  root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),"pc-folders-")));nas=path.join(root,"nas","bots");space=path.join(root,"home","workhouse");fs.mkdirSync(nas,{recursive:true});fs.mkdirSync(path.dirname(space));vi.stubEnv("CLAUDEX_WORKHOUSE_SPACE",space);
  settings=new Map();workspaces=new Map([["bots",row("bots",nas)],["pc-old",row("pc-old",path.join(root,"home/me/project"),"pc")]]);tasks=[];online=true;now=Date.now();sent=[];hold=null;refresh=item=>item;mounts=()=>[];config={roots:[],workspaces:[]};
  const host=new FolderSyncHost(id=>config.workspaces.find((item:any)=>item.id===id).canonicalPath);
  deps={
    db:{getSystemSetting:async(key:string)=>settings.has(key)?{value:structuredClone(settings.get(key))}:null,putSystemSetting:async(key:string,value:any)=>{settings.set(key,structuredClone(value));},listActiveTasks:async()=>tasks,getWorkspace:async(id:string)=>workspaces.get(id)??null,upsertWorkspaceRoot:async()=>{},upsertWorkspace:async(value:any)=>{workspaces.set(value.id,value);return value;},listProjects:async()=>[],upsertProject:vi.fn(async()=>{})} as any,
    workerHub:{isOnline:()=>online,request:async(_host:string,command:string,payload:any)=>{
      if(!online)throw Object.assign(new Error("offline"),{code:"HOST_OFFLINE"});sent.push(command);await hold?.(command);if(!online)throw Object.assign(new Error("offline"),{code:"HOST_OFFLINE"});
      return command==="workspace.sync.prepare"?prepareSpaceWorkspace(config,payload,"pc"):host.command(command,JSON.parse(JSON.stringify(payload)));
    }} as any,
    requireWorkspace:async(id,hostId)=>{const item=workspaces.get(id);if(!item||hostId&&item.hostId!==hostId)throw new Error("no workspace");return item;},
    refresh:async item=>refresh(item),deviceHostId:()=>"pc",live:[path.join(root,"nas","workhouse","data")],mounts:async()=>mounts(),directory:path.join(root,"state"),changed:()=>{},warn:error=>{throw error;},now:()=>now,canSetAside:async()=>true
  };
});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();fs.rmSync(root,{recursive:true,force:true});});
const onPc=async(folders:PcFolders,folder="")=>{const link=await folders.ensure("bots",folder);await folders.toDevice(link);return link;};

describe("the folder on the PC",()=>{
  it("is made under the space for one subfolder, and nothing else of the workspace is copied",async()=>{
    put(path.join(nas,"샘플 앱/설명.md"),"hi");put(path.join(nas,"샘플 앱/.env"),"TOKEN=1");put(path.join(nas,"다른 앱/x.md"));
    const folders=await PcFolders.open(deps);expect(await folders.preview("bots","샘플 앱")).toMatchObject({files:1,bytes:2,secrets:{count:1,names:[".env"]},lastSyncedAt:null});expect(sent).toEqual([]);expect(fs.existsSync(space)).toBe(false);
    const link=await onPc(folders,"샘플 앱");
    expect(link.devicePath).toBe(path.join(space,"bots - 샘플 앱"));expect(fs.readdirSync(link.devicePath!).sort()).toEqual([".workhouse","설명.md"]);
    expect(config.roots).toHaveLength(1);expect(config.roots[0]).toMatchObject({canonicalPath:space,allowDelete:false});expect(folders.view()[0]).toMatchObject({onDevice:true,secrets:[".env"],path:"샘플 앱"});
    // Kept over a restart.
    expect((await PcFolders.open(deps)).get(link.id)).toMatchObject({onDevice:true,deviceWorkspaceId:link.deviceWorkspaceId});
  });
  it("is refused for running services, links and paths outside",async()=>{
    fs.mkdirSync(path.join(root,"nas/workhouse/data"),{recursive:true});fs.mkdirSync(path.join(root,"nas/workhouse/project"),{recursive:true});workspaces.set("nas",row("nas",path.join(root,"nas")));fs.mkdirSync(path.join(root,"nas/docker/volumes/db"),{recursive:true});
    fs.symlinkSync(root,path.join(nas,"up"));fs.mkdirSync(path.join(nas,"pg"));put(path.join(nas,"pg/PG_VERSION"));const folders=await PcFolders.open(deps);
    for(const [id,folder,code] of [["nas","","FOLDER_LIVE"],["nas","workhouse","FOLDER_LIVE"],["nas","workhouse/data","FOLDER_LIVE"],["nas","docker/volumes/db","FOLDER_LIVE"],["bots","pg","FOLDER_LIVE"],["bots","up","FOLDER_NOT_ALLOWED"],["bots","../x","FOLDER_NOT_ALLOWED"],["bots",".git","FOLDER_NOT_ALLOWED"],["bots","none","FOLDER_GONE"]] as const)await expect(folders.preview(id,folder),`${id}/${folder}`).rejects.toMatchObject({code});
    expect(await folders.preview("nas","workhouse/project")).toMatchObject({files:0});
  });
  it("does not take over a folder of the owner",async()=>{
    put(path.join(space,"mine.txt"));const folders=await PcFolders.open(deps);await expect(onPc(folders)).rejects.toMatchObject({code:"SPACE_TAKEN"});expect(fs.readdirSync(space)).toEqual(["mine.txt"]);expect(config.roots).toEqual([]);
  });
  it("has a place for work without a server folder, made once",async()=>{
    const folders=await PcFolders.open(deps),made=await folders.general("PC 작업"),again=await folders.general("PC 작업");
    expect(again.id).toBe(made.id);expect(made.canonicalPath).toBe(path.join(space,"PC 작업"));expect(folders.onDevice(made.id)).toBeNull();const start=vi.fn(async()=>"started");expect(await folders.deviceTurn(made.id,start)).toBe("started");
  });
  it("takes over the pairs that were chosen before",async()=>{
    settings.set(OLD_PAIRS_SETTING_KEY,[{serverWorkspaceId:"bots",deviceWorkspaceId:"pc-old"},{serverWorkspaceId:"gone",deviceWorkspaceId:"pc-old"}]);
    const folders=await PcFolders.open(deps);expect(folders.links()).toHaveLength(1);expect(folders.onDevice("pc-old")).toMatchObject({serverWorkspaceId:"bots",onDevice:false});expect(settings.get(FOLDERS_SETTING_KEY).links).toHaveLength(1);
    // Work in that folder goes on as before; nothing is compared by itself.
    await folders.deviceTurn("pc-old",async()=>1);await folders.tick(none);expect(sent).toEqual([]);
  });
});

describe("who may write",()=>{
  it("closes the server folder and its subfolders until the work is back",async()=>{
    put(path.join(nas,"a/x.txt"),"one");put(path.join(nas,"b/y.txt"));const folders=await PcFolders.open(deps),link=await onPc(folders,"a"),start=vi.fn(async()=>1);
    for(const folder of [path.join(nas,"a"),path.join(nas,"a/deep")])await expect(folders.serverTurn(folder,false,start)).rejects.toMatchObject({code:"FOLDER_ON_PC",errorParams:{name:"bots - a"}});
    expect(start).not.toHaveBeenCalled();await folders.serverTurn(path.join(nas,"b"),false,start);await folders.serverTurn(path.join(nas,"a"),true,start);expect(start).toHaveBeenCalledTimes(2);
    tasks=[task({executionHostId:"pc",workspaceId:link.deviceWorkspaceId})];put(path.join(link.devicePath!,"x.txt"),"from pc");await folders.tick(none);expect(text(path.join(nas,"a/x.txt"))).toBe("one");
    tasks=[];await folders.tick(none);expect(text(path.join(nas,"a/x.txt"))).toBe("from pc");expect(folders.view()[0]).toMatchObject({onDevice:false,problem:null});expect(folders.view()[0]!.lastReturnedAt).toBeTruthy();
    await folders.serverTurn(path.join(nas,"a"),false,start);expect(start).toHaveBeenCalledTimes(3);
  });
  it("lets sessions of the whole workspace go on, and tells them which folders to leave alone",async()=>{
    put(path.join(nas,"a/x.txt"));put(path.join(nas,"b/y.txt"));const folders=await PcFolders.open(deps),start=vi.fn(async()=>1);expect(folders.notice(nas)).toBeNull();
    // Neither a running session nor one that is starting there keeps the folder from going.
    tasks=[task({cwd:nas})];let go=()=>{};const running=folders.serverTurn(nas,false,()=>new Promise<void>(resolve=>{go=resolve;}));await onPc(folders,"a");go();await running;await onPc(folders,"b");
    await folders.serverTurn(nas,false,start);expect(start).toHaveBeenCalledTimes(1);fs.symlinkSync(nas,path.join(root,"alias"));
    for(const folder of [nas,path.join(root,"alias")]){const notice=folders.notice(folder)!;expect(notice).toContain('- "a"\n- "b"\n');expect(notice).toContain("Do not create, change, move or delete");}
    expect(folders.notice(path.join(nas,"c"))).toBeNull();expect(folders.notice(null)).toBeNull();
    // The whole workspace on the PC still closes it.
    tasks=[];await folders.tick(none);await onPc(folders);await expect(folders.serverTurn(nas,false,start)).rejects.toMatchObject({code:"FOLDER_ON_PC"});
  });
  it("has folders beside each other on the PC at once, but never one inside another",async()=>{
    put(path.join(nas,"a/deep/x.txt"),"a");put(path.join(nas,"b/y.txt"),"b");const folders=await PcFolders.open(deps),[a,b]=await Promise.all([onPc(folders,"a"),onPc(folders,"b")]);
    for(const folder of ["","a/deep"])await expect(onPc(folders,folder),folder).rejects.toMatchObject({code:"FOLDER_ON_PC",errorParams:{name:"bots - a"}});
    put(path.join(a.devicePath!,"deep/x.txt"),"a from pc");put(path.join(b.devicePath!,"y.txt"),"b from pc");
    // One long copy does not keep the other folder waiting.
    let go=()=>{},first=true;hold=command=>command==="workspace.sync.read"&&first?(first=false,new Promise<void>(resolve=>{go=resolve;})):undefined;
    const ticking=folders.tick(none);await vi.waitFor(()=>expect([a,b].filter(link=>!link.onDevice)).toHaveLength(1));const waiting=[a,b].find(link=>link.onDevice)!;
    // While its files are still coming back, a folder around it stays here.
    await expect(onPc(folders,"")).rejects.toMatchObject({code:"FOLDER_ON_PC",errorParams:{name:waiting.name}});go();await ticking;
    expect(text(path.join(nas,"a/deep/x.txt"))).toBe("a from pc");expect(text(path.join(nas,"b/y.txt"))).toBe("b from pc");
  });
  it("keeps both versions when a session changed a folder that was away",async()=>{
    for(const name of ["both","gone-here","gone-there","mine","theirs"])put(path.join(nas,`a/${name}.txt`),"one");const folders=await PcFolders.open(deps),link=await onPc(folders,"a"),pc=(name:string)=>path.join(link.devicePath!,`${name}.txt`),server=(name:string)=>path.join(nas,`a/${name}.txt`);
    await folders.serverTurn(nas,false,async()=>{put(server("both"),"server text");put(server("theirs"),"server only");fs.rmSync(server("gone-here"));put(server("gone-there"),"kept on the server");put(server("new"),"server new");});
    put(pc("both"),"pc text");put(pc("mine"),"pc only");put(pc("gone-here"),"kept on the pc");fs.rmSync(pc("gone-there"));put(pc("new"),"pc new");await folders.tick(none);
    const problem=folders.view()[0]!.problem!;expect(problem.code).toBe("CONFLICT");expect(problem.conflicts.map(item=>item.path).sort()).toEqual(["both.txt","gone-here.txt","gone-there.txt","new.txt"]);
    // Nothing moved before the answer.
    expect([text(server("both")),text(pc("both")),text(server("gone-there")),text(pc("gone-here")),text(server("new")),text(pc("new"))]).toEqual(["server text","pc text","kept on the server","kept on the pc","server new","pc new"]);
    await folders.resolve(link.id,{choices:[{path:"both.txt",use:"server"}],rest:"device"});await folders.tick(none);
    expect([text(server("both")),text(pc("both")),text(server("gone-here")),text(server("mine")),text(pc("theirs")),text(server("new"))]).toEqual(["server text","server text","kept on the pc","pc only","server only","pc new"]);expect(fs.existsSync(server("gone-there"))).toBe(false);
    // What the choice replaced can be brought back.
    const run=folders.view()[0]!.history.find(item=>item.toServer.copied)!;await folders.undo(link.id,run.runId);expect(text(server("gone-there"))).toBe("kept on the server");expect(text(server("new"))).toBe("server new");
  });
  it("does not go to the PC while a session writes in the server folder, but may beside a reading one",async()=>{
    put(path.join(nas,"a/x.txt"));const folders=await PcFolders.open(deps),link=await folders.ensure("bots","a");
    tasks=[task({cwd:path.join(nas,"a")})];await expect(folders.toDevice(link)).rejects.toMatchObject({code:"FOLDER_SERVER_BUSY"});
    // The stored row was old: the provider says it has ended.
    refresh=item=>({...item,status:"completed"});await folders.toDevice(link);refresh=item=>item;link.onDevice=false;
    tasks=[task({cwd:path.join(nas,"a"),permissionProfile:":read-only"})];await folders.toDevice(link);link.onDevice=false;tasks=[];
    let go=()=>{};const running=folders.serverTurn(path.join(nas,"a"),false,()=>new Promise<void>(resolve=>{go=resolve;}));await expect(folders.toDevice(link)).rejects.toMatchObject({code:"FOLDER_SERVER_BUSY"});go();await running;await folders.toDevice(link);
  });
  it("brings the newest server files before the next request on the PC",async()=>{
    put(path.join(nas,"x.txt"),"one");const folders=await PcFolders.open(deps),link=await onPc(folders);await folders.tick(none);expect(link.onDevice).toBe(false);
    put(path.join(nas,"x.txt"),"changed on the server");expect(await folders.deviceTurn(link.deviceWorkspaceId,async()=>text(path.join(link.devicePath!,"x.txt")))).toBe("changed on the server");expect(link.onDevice).toBe(true);
  });
  it("leaves a run its files",async()=>{put(path.join(nas,"x.txt"));const folders=await PcFolders.open(deps),link=await onPc(folders);await folders.tick(id=>id===link.id);expect(link.onDevice).toBe(true);});
});

describe("a lost connection",()=>{
  it("keeps the folder closed, says when it last came back, and goes on by itself",async()=>{
    for(let index=0;index<400;index++)put(path.join(nas,`${index}.txt`),"a");const folders=await PcFolders.open(deps),link=await onPc(folders);
    for(let index=0;index<400;index++)put(path.join(link.devicePath!,`${index}.txt`),"changed");let reads=0;hold=command=>{if(command==="workspace.sync.read"&&++reads===2)online=false;};
    await folders.tick(none);expect(link).toMatchObject({onDevice:true,problem:null});expect(folders.view()[0]!.left!.files).toBeGreaterThan(0);await expect(folders.serverTurn(nas,false,async()=>1)).rejects.toMatchObject({code:"FOLDER_ON_PC"});
    await folders.tick(none);expect(link.onDevice).toBe(true);
    // The service was restarted before the PC came back.
    hold=null;online=true;const next=await PcFolders.open(deps);await next.tick(none);expect(next.view()[0]).toMatchObject({onDevice:false,left:null});for(const index of [0,399])expect(text(path.join(nas,`${index}.txt`))).toBe("changed");
  });
  it("can be opened by the owner, and later changes on both sides are asked, not lost",async()=>{
    put(path.join(nas,"x.txt"),"one");const folders=await PcFolders.open(deps),link=await onPc(folders);put(path.join(link.devicePath!,"x.txt"),"from the pc");online=false;
    await folders.release(link.id);await folders.serverTurn(nas,false,async()=>put(path.join(nas,"x.txt"),"from server"));online=true;await folders.tick(none);
    expect(folders.view()[0]).toMatchObject({problem:{code:"CONFLICT",conflictCount:1,conflicts:[{path:"x.txt"}]}});expect(text(path.join(nas,"x.txt"))).toBe("from server");expect(text(path.join(link.devicePath!,"x.txt"))).toBe("from the pc");
    await expect(folders.deviceTurn(link.deviceWorkspaceId,async()=>1)).rejects.toMatchObject({code:"FOLDER_QUESTION"});
    await expect(folders.resolve(link.id,{choices:[]})).rejects.toMatchObject({code:"FOLDER_CHOICE_MISSING"});await folders.resolve(link.id,{choices:[{path:"x.txt",use:"device"}]});await folders.tick(none);
    expect(text(path.join(nas,"x.txt"))).toBe("from the pc");expect(link).toMatchObject({onDevice:false,problem:null});
  });
  it("asks once about many deletions and does not ask the PC again until it is answered",async()=>{
    for(let index=0;index<30;index++)put(path.join(nas,`${index}.txt`));const folders=await PcFolders.open(deps),link=await onPc(folders);for(let index=0;index<25;index++)fs.rmSync(path.join(link.devicePath!,`${index}.txt`));
    await folders.tick(none);expect(folders.view()[0]).toMatchObject({problem:{code:"MANY_DELETED",deleted:{side:"device",count:25}}});sent=[];await folders.tick(none);expect(sent).toEqual([]);
    await folders.resolve(link.id,{choices:[],deleted:"restore"});await folders.tick(none);expect(fs.readdirSync(link.devicePath!)).toHaveLength(31);expect(fs.existsSync(path.join(nas,"0.txt"))).toBe(true);
  });
});

describe("undo and leaving",()=>{
  it("brings back what a return replaced, also as an undo of the undo",async()=>{
    put(path.join(nas,"x.txt"),"one");put(path.join(nas,"y.txt"),"y");const folders=await PcFolders.open(deps),link=await onPc(folders);put(path.join(link.devicePath!,"x.txt"),"two!");fs.rmSync(path.join(link.devicePath!,"y.txt"));
    const run=()=>folders.view()[0]!.history.find(item=>item.toServer.copied&&!item.undone)!;await expect(folders.undo(link.id,"none")).rejects.toMatchObject({code:"FOLDER_UNDO_GONE"});
    await folders.tick(none);expect(run().toServer).toEqual({copied:1,removed:1});expect(await folders.undo(link.id,run().runId)).toEqual({restored:2,left:[]});
    expect(text(path.join(nas,"x.txt"))).toBe("one");expect(text(path.join(nas,"y.txt"))).toBe("y");
    // The PC follows with the next comparison, instead of sending its version again.
    await folders.deviceTurn(link.deviceWorkspaceId,async()=>1);expect(text(path.join(link.devicePath!,"x.txt"))).toBe("one");
  });
  it("ends a link without touching files, but not while work is on the PC",async()=>{
    put(path.join(nas,"x.txt"));const folders=await PcFolders.open(deps),link=await onPc(folders);await expect(folders.forget(link.id)).rejects.toMatchObject({code:"FOLDER_ON_PC"});await folders.tick(none);await folders.forget(link.id);
    expect(folders.links()).toEqual([]);expect(fs.existsSync(path.join(link.devicePath!,"x.txt"))).toBe(true);expect(fs.existsSync(path.join(nas,"x.txt"))).toBe(true);
  });
});

describe("folders that containers use",()=>{
  const at=(folder:string)=>path.join(root,"nas/project-a",folder),mount=(folder:string,writable=true,name="game"):ContainerMount=>({path:folder,name,writable});
  beforeEach(()=>{for(const folder of ["앱/샘플","build/trial/data/app-save","app-data","web/src"])fs.mkdirSync(at(folder),{recursive:true});put(at("앱/샘플/a.md"));put(at("build/trial/data/app-save/1.sav"),"save");workspaces.set("project-a",row("project-a",at("")));mounts=()=>[mount(at("build/trial/data/app-save")),mount(at("app-data"),true,"app"),mount(at("web"),false,"site"),mount("/",false,"monitor")];});
  it("refuses the folder, everything in it and everything that holds it, but not a folder beside it",async()=>{
    fs.mkdirSync(at("build/trial/data/app-save/deep"));const folders=await PcFolders.open(deps);
    for(const folder of ["","build","build/trial","build/trial/data","build/trial/data/app-save","build/trial/data/app-save/deep"])for(const ask of [()=>folders.preview("project-a",folder),()=>folders.ensure("project-a",folder)])await expect(ask(),folder).rejects.toMatchObject({code:"FOLDER_CONTAINER",errorParams:{name:"game",path:at("build/trial/data/app-save")}});
    await expect(folders.preview("project-a","app-data")).rejects.toMatchObject({errorParams:{name:"app"}});
    expect(await folders.preview("project-a","앱")).toMatchObject({files:1,readBy:{count:0}});expect(await folders.preview("project-a","앱/샘플")).toMatchObject({files:1});
  });
  it("lets sources travel that a container only reads, and names the container",async()=>{
    const folders=await PcFolders.open(deps);expect((await folders.preview("project-a","web/src")).readBy).toEqual({count:1,names:["site"]});
    mounts=()=>[mount(at("web"),false,"site"),mount(at("web/src"),true,"builder")];await expect(folders.preview("project-a","web/src")).rejects.toMatchObject({errorParams:{name:"builder"}});
  });
  it("compares real places, also when the container or the service was set up through a link",async()=>{
    fs.symlinkSync(at(""),path.join(root,"short"));fs.symlinkSync(at("앱"),path.join(root,"bots"));const folders=await PcFolders.open(deps);
    mounts=()=>[mount(path.join(root,"short/app-data"))];await expect(folders.preview("project-a","app-data")).rejects.toMatchObject({code:"FOLDER_CONTAINER"});
    // Not made yet; Docker makes it with the next start.
    mounts=()=>[mount(path.join(root,"short/앱/샘플/data"))];await expect(folders.preview("project-a","앱")).rejects.toMatchObject({code:"FOLDER_CONTAINER"});
    mounts=()=>[];deps.live=[path.join(root,"bots")];await expect(folders.preview("project-a","앱/샘플")).rejects.toMatchObject({code:"FOLDER_LIVE"});
  });
  it("moves nothing while the containers are not known, and says why",async()=>{
    for(const code of ["FOLDER_DOCKER_DENIED","FOLDER_DOCKER_UNKNOWN"]){mounts=()=>{throw Object.assign(new Error("?"),{code});};const folders=await PcFolders.open(deps);await expect(folders.preview("project-a","앱")).rejects.toMatchObject({code});await expect(folders.ensure("project-a","앱")).rejects.toMatchObject({code});}
    expect(sent).toEqual([]);
  });
  it("asks again when the copy begins",async()=>{
    const folders=await PcFolders.open(deps),link=await folders.ensure("project-a","앱");mounts=()=>[mount(at("앱"))];await expect(folders.toDevice(link)).rejects.toMatchObject({code:"FOLDER_CONTAINER"});expect(sent).toEqual([]);expect(link.onDevice).toBe(false);
  });
  it("asks again before files return, keeps them on the PC meanwhile, and brings them back later",async()=>{
    for(const name of ["b","c","d"])put(at(`앱/${name}.md`));const folders=await PcFolders.open(deps),link=await folders.ensure("project-a","앱");await folders.toDevice(link);fs.rmSync(path.join(link.devicePath!,"샘플"),{recursive:true});put(path.join(link.devicePath!,"new.md"),"new");
    const before=mounts;mounts=()=>[mount(at("앱/샘플"),true,"late")];await folders.tick(none);
    expect(folders.view()[0]).toMatchObject({onDevice:true,problem:{code:"FOLDER_CONTAINER",files:[`late: ${at("앱/샘플")}`]}});expect(fs.readdirSync(at("앱"))).toEqual(["b.md","c.md","d.md","샘플"]);expect(text(at("앱/샘플/a.md"))).toBe("x");
    mounts=()=>{throw Object.assign(new Error("?"),{code:"FOLDER_DOCKER_UNKNOWN"});};now+=61_000;await folders.tick(none);expect(folders.view()[0]!.problem!.code).toBe("FOLDER_DOCKER_UNKNOWN");
    // The container starts between the comparison and the first change.
    let asked=0;mounts=()=>++asked>1?[mount(at("앱"))]:[];now+=61_000;await folders.tick(none);expect(asked).toBe(2);expect(fs.existsSync(at("앱/new.md"))).toBe(false);expect(fs.existsSync(at("앱/샘플/a.md"))).toBe(true);
    mounts=before;now+=61_000;await folders.tick(none);expect(folders.view()[0]).toMatchObject({onDevice:false,problem:null});expect(text(at("앱/new.md"))).toBe("new");expect(fs.existsSync(at("앱/샘플"))).toBe(false);
    const run=folders.view()[0]!.history[0]!;mounts=()=>[mount(at("앱"))];await expect(folders.undo(link.id,run.runId)).rejects.toMatchObject({code:"FOLDER_CONTAINER"});
  });
});

describe("what is not known is not allowed",()=>{
  it("shows files of the PC that could not be read, and leaves them",async()=>{
    for(let index=0;index<40;index++)put(path.join(nas,`${index}.txt`));const folders=await PcFolders.open(deps),link=await onPc(folders),real=fs.promises.lstat;
    vi.spyOn(fs.promises,"lstat").mockImplementation((async(file:any,...rest:any[])=>{if(/[/]workhouse[/].*[/][0-4]\.txt$/.test(String(file)))throw Object.assign(new Error("EIO"),{code:"EIO"});return(real as any)(file,...rest);}) as any);
    await folders.tick(none);expect(fs.readdirSync(nas).filter(name=>name.endsWith(".txt"))).toHaveLength(40);expect([...folders.view()[0]!.unread.device].sort()).toEqual([0,1,2,3,4].map(index=>`${index}.txt`));expect(link.onDevice).toBe(false);
  });
  it("recognizes the locked folder through a link, and does not start without a known folder",async()=>{
    put(path.join(nas,"x.txt"));fs.symlinkSync(nas,path.join(root,"alias"));const folders=await PcFolders.open(deps);await onPc(folders);const start=vi.fn(async()=>1);
    await expect(folders.serverTurn(path.join(root,"alias"),false,start)).rejects.toMatchObject({code:"FOLDER_ON_PC"});await expect(folders.serverTurn(null,false,start)).rejects.toMatchObject({code:"FOLDER_ON_PC"});expect(start).not.toHaveBeenCalled();await folders.serverTurn(null,true,start);
  });
  it("counts a session as busy until its computer says that it has ended or never was",async()=>{
    put(path.join(nas,"x.txt"));const folders=await PcFolders.open(deps),link=await folders.ensure("bots","");
    tasks=[task({status:"unknown"})];expect(await folders.serverBusy(link)).toBe(true);
    refresh=()=>{throw new Error("The database is locked.");};expect(await folders.serverBusy(link)).toBe(true);
    refresh=()=>{throw new Error("Remote task not found.");};expect(await folders.serverBusy(link)).toBe(false);
    refresh=item=>item;tasks=[task({workspaceId:null,cwd:null})];expect(await folders.serverBusy(link)).toBe(true);
    fs.symlinkSync(nas,path.join(root,"alias"));tasks=[task({cwd:path.join(root,"alias")})];expect(await folders.serverBusy(link)).toBe(true);
  });
  it("does not start empty when its saved list cannot be understood",async()=>{settings.set(FOLDERS_SETTING_KEY,{version:9,links:[]});await expect(PcFolders.open(deps)).rejects.toThrow();});
  it("closes the server folder before it looks for running sessions",async()=>{
    put(path.join(nas,"x.txt"));const folders=await PcFolders.open(deps),link=await folders.ensure("bots","");let go=()=>{};refresh=item=>new Promise(resolve=>{go=()=>resolve({...item,status:"completed"});});tasks=[task({})];
    const moving=folders.toDevice(link);await vi.waitFor(async()=>expect(folders.syncingCount()).toBe(1));await expect(folders.serverTurn(nas,false,async()=>1)).rejects.toMatchObject({code:"FOLDER_SYNCING"});await new Promise(resolve=>setTimeout(resolve,20));go();await moving;
  });
});

describe("a large folder",()=>{
  const MB=1024*1024,big=(file:string,bytes:number,mark="")=>{put(file,mark);fs.truncateSync(file,bytes);};
  const fill=()=>{put(path.join(nas,"a/src/main.ts"),"code");put(path.join(nas,"a/그림/작은.png"),"png");big(path.join(nas,"a/영상/원본.mp4"),150*MB,"video");big(path.join(nas,"a/영상/짧은.mp4"),6*MB,"short");big(path.join(nas,"a/backup/old.zip"),60*MB,"zip");};
  const pc=(link:{devicePath:string|null},name:string)=>path.join(link.devicePath!,name);
  beforeEach(()=>{deps.canFetch=async()=>true;});
  it("starts with its sources, and what stayed on the server never counts as deleted",async()=>{
    fill();const folders=await PcFolders.open(deps);expect(await folders.preview("bots","a")).toMatchObject({files:5,held:{files:3,bytes:216*MB,names:["영상/원본.mp4","backup/old.zip","영상/짧은.mp4"]}});
    const link=await onPc(folders,"a");expect(fs.existsSync(pc(link,"src/main.ts"))).toBe(true);expect(fs.existsSync(pc(link,"그림/작은.png"))).toBe(true);for(const name of ["영상/원본.mp4","backup/old.zip"])expect(fs.existsSync(pc(link,name))).toBe(false);
    expect(folders.view()[0]!.held).toEqual({files:3,bytes:216*MB});put(pc(link,"src/main.ts"),"changed");await folders.tick(none);
    expect(folders.view()[0]).toMatchObject({onDevice:false,problem:null});expect(text(path.join(nas,"a/src/main.ts"))).toBe("changed");expect(fs.statSync(path.join(nas,"a/영상/원본.mp4")).size).toBe(150*MB);
    // The same after a restart.
    const next=await PcFolders.open(deps);expect(next.held(next.get(link.id))).toHaveLength(3);
  });
  it("brings a file when the task asks for it, and its change goes back like any other",async()=>{
    fill();const folders=await PcFolders.open(deps),link=await onPc(folders,"a");
    expect(await folders.fetchHeld(link,["영상/짧은.mp4","src/main.ts","../b"])).toEqual({fetched:["영상/짧은.mp4"],notFetched:[],unknown:["src/main.ts","../b"],stillWaiting:0});expect(fs.statSync(pc(link,"영상/짧은.mp4")).size).toBe(6*MB);expect(folders.view()[0]!.held).toEqual({files:2,bytes:210*MB});expect(folders.syncingCount()).toBe(0);
    put(pc(link,"영상/짧은.mp4"),"new cut");await folders.tick(none);expect(text(path.join(nas,"a/영상/짧은.mp4"))).toBe("new cut");expect(folders.view()[0]!.history.at(0)!.toServer).toEqual({copied:1,removed:0});
    // Fetched once, a deletion on the PC is a real one; the rest of the folder stays.
    await folders.toDevice(link);fs.rmSync(pc(link,"영상/짧은.mp4"));await folders.tick(none);expect(fs.existsSync(path.join(nas,"a/영상/짧은.mp4"))).toBe(false);expect(fs.existsSync(path.join(nas,"a/영상/원본.mp4"))).toBe(true);
  },30_000);
  it("asks when the PC made a file of the same name, instead of replacing either",async()=>{
    fill();const folders=await PcFolders.open(deps),link=await onPc(folders,"a");put(pc(link,"영상/짧은.mp4"),"made on the pc");expect(await folders.fetchHeld(link,["영상/짧은.mp4"])).toMatchObject({fetched:[],notFetched:["영상/짧은.mp4"]});
    await folders.tick(none);expect(folders.view()[0]!.problem).toMatchObject({code:"CONFLICT",conflicts:[{path:"영상/짧은.mp4"}]});expect(fs.statSync(path.join(nas,"a/영상/짧은.mp4")).size).toBe(6*MB);expect(text(pc(link,"영상/짧은.mp4"))).toBe("made on the pc");
  });
  it("goes on with a file whose connection broke off",async()=>{
    fill();const folders=await PcFolders.open(deps),link=await onPc(folders,"a");let writes=0;hold=command=>{if(command==="workspace.sync.write"&&++writes===5)online=false;};
    await expect(folders.fetchHeld(link,["영상"])).rejects.toMatchObject({code:"HOST_OFFLINE"});expect(fs.existsSync(pc(link,"영상/원본.mp4"))).toBe(false);expect(folders.syncingCount()).toBe(0);
    hold=null;online=true;const left=folders.held(link).map(item=>item.path);expect(left).toContain("영상/원본.mp4");await folders.fetchHeld(link,["영상"]);expect(fs.statSync(pc(link,"영상/원본.mp4")).size).toBe(150*MB);expect(text(pc(link,"영상/원본.mp4")).startsWith("video")).toBe(true);
  },30_000);
  it("is sent whole when the owner wants it, and to a Worker that cannot fetch",async()=>{
    fill();const folders=await PcFolders.open(deps),link=await onPc(folders,"a");await folders.tick(none);await folders.sendWhole(link.id);await vi.waitFor(()=>expect(folders.view()[0]!.held).toBeNull(),{timeout:15_000});expect(fs.existsSync(pc(link,"backup/old.zip"))).toBe(true);
    deps.canFetch=async()=>false;put(path.join(nas,"b/x.ts"));big(path.join(nas,"b/x.mp4"),201*MB);expect((await folders.preview("bots","b")).held.files).toBe(0);const other=await onPc(folders,"b");expect(fs.existsSync(pc(other,"x.mp4"))).toBe(true);
  },30_000);
});

describe("files elsewhere in the workspace",()=>{
  it("can be read by the task, in a place that never goes back",async()=>{
    put(path.join(nas,"a/x.txt"));put(path.join(nas,"공용/규칙.md"),"rules");put(path.join(nas,"공용/.env"),"TOKEN=1");put(path.join(nas,"공용/store.sqlite"));const large=Buffer.alloc(1_200_000,"z");put(path.join(nas,"공용/큰.txt"),large as any);
    const folders=await PcFolders.open(deps),link=await onPc(folders,"a");
    expect(await folders.listWorkspace(link,"공용")).toEqual({folder:"공용",entries:[{name:"규칙.md",type:"file",bytes:5},{name:"큰.txt",type:"file",bytes:1_200_000}],more:0,leftOut:2});expect((await folders.listWorkspace(link,"")).entries.map(item=>item.name)).toEqual(["a","공용"]);
    for(const name of ["공용/규칙.md","공용/큰.txt"])expect((await folders.sendReference(link,name)).place).toBe(`.workhouse/reference/${name}`);
    const copy=path.join(link.devicePath!,".workhouse/reference/공용/규칙.md");expect(text(copy)).toBe("rules");expect(fs.statSync(copy).mode&0o222).toBe(0);expect(fs.readFileSync(path.join(link.devicePath!,".workhouse/reference/공용/큰.txt")).equals(large)).toBe(true);
    // Asked again after a change on the server it is the new one.
    put(path.join(nas,"공용/규칙.md"),"new rules");await folders.sendReference(link,"공용/규칙.md");expect(text(copy)).toBe("new rules");
    fs.chmodSync(copy,0o644);fs.writeFileSync(copy,"changed on the pc");await folders.tick(none);expect(link.onDevice).toBe(false);expect(text(path.join(nas,"공용/규칙.md"))).toBe("new rules");expect(fs.readdirSync(path.join(nas,"a"))).toEqual(["x.txt"]);
  });
  it("are refused when they are secret, outside, linked, or belong to a service",async()=>{
    for(const name of ["a/x.txt","b/.env","b/id_rsa","b/app.jks","b/x.db","b/.git/config","b/node_modules/m/i.js",".ssh/config","pg/PG_VERSION","pg/base/1","game/save/1.sav"])put(path.join(nas,name));put(path.join(root,"nas/outside.txt"),"no");fs.symlinkSync(path.join(root,"nas/outside.txt"),path.join(nas,"b/link.txt"));fs.symlinkSync(root,path.join(nas,"up"));
    mounts=()=>[{path:path.join(nas,"game/save"),name:"game",writable:true}];const folders=await PcFolders.open(deps),link=await onPc(folders,"a");sent=[];
    for(const name of ["b/.env","b/id_rsa","b/app.jks","b/x.db","b/.git/config","b/node_modules/m/i.js",".ssh/config","pg/PG_VERSION","pg/base/1","game/save/1.sav","../outside.txt","b/../../outside.txt","/etc/hostname","b/link.txt","up/nas/outside.txt","a/x.txt"])await expect(folders.sendReference(link,name),name).rejects.toMatchObject({code:"FOLDER_NOT_ALLOWED"});
    for(const name of ["..","/etc",".ssh","b/.git","pg","up","game/save"])await expect(folders.listWorkspace(link,name),name).rejects.toMatchObject({code:"FOLDER_NOT_ALLOWED"});
    await expect(folders.sendReference(link,"b")).rejects.toMatchObject({code:"FOLDER_GONE"});expect(sent).toEqual([]);
    mounts=()=>{throw Object.assign(new Error("?"),{code:"FOLDER_DOCKER_UNKNOWN"});};put(path.join(nas,"b/ok.txt"));await expect(folders.sendReference(link,"b/ok.txt")).rejects.toMatchObject({code:"FOLDER_DOCKER_UNKNOWN"});
    // The PC checks the place once more by itself.
    const host=new FolderSyncHost(()=>link.devicePath!),item={workspaceId:"x",size:1,mtimeMs:1,offset:0,data:"eA==",hash:null};for(const name of ["../x","b/.env","/x",".git/config"])expect(await host.command("workspace.sync.reference",{...item,path:name})).toEqual({code:"NOT_ALLOWED"});
    expect(await host.command("workspace.sync.reference",{...item,path:"b/ok.txt",hash:"wrong"})).toEqual({code:"CHANGED"});expect(fs.existsSync(path.join(link.devicePath!,".workhouse/reference/b/ok.txt"))).toBe(false);
  });
  it("belong to the task's own folder only: another computer or workspace gets no tools",async()=>{
    put(path.join(nas,"a/x.txt"));const folders=await PcFolders.open(deps),link=await onPc(folders,"a"),names=(patch:object)=>{const found:string[]=[];registerPcFileTools({tool:(name:string)=>{found.push(name);}} as any,folders,{executionHostId:"pc",workspaceId:link.deviceWorkspaceId,...patch} as any);return found;};
    expect(names({})).toEqual(["pc_left_out_files_list","pc_left_out_files_fetch","pc_workspace_files_list","pc_workspace_file_get"]);expect(names({executionHostId:"local"})).toEqual([]);expect(names({workspaceId:"bots"})).toEqual([]);expect(names({workspaceId:"pc-old"})).toEqual([]);
  });
});
