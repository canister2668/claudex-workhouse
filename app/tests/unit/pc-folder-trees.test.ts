import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ContainerMount } from "../../src/server/container-mounts.js";
import { FolderSyncHost } from "../../src/server/folder-sync-worker.js";
import { prepareSpaceWorkspace } from "../../src/server/desktop-worker/space.js";
import { registerPcFileTools } from "../../src/server/pc-file-tools.js";
import { FOLDERS_SETTING_KEY, PcFolders, TREES_SETTING_KEY, type PcFoldersDependencies, type PcLink } from "../../src/server/pc-folders.js";

// The server's folder is the original, and several folders of one workspace lie
// on the PC at the same relative places. Real folders and the Worker's own code.
let root:string,nas:string,space:string,settings:Map<string,any>,workspaces:Map<string,any>,tasks:any[],online:boolean,config:any,sent:Array<{command:string;payload:any}>,hold:((command:string,payload:any)=>Promise<void>|void)|null;
let deps:PcFoldersDependencies,mounts:()=>ContainerMount[],newWorker:boolean;
const put=(file:string,value="x")=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);},text=(file:string)=>fs.readFileSync(file,"utf8"),has=(file:string)=>fs.existsSync(file);
const at=(file:string)=>path.join(nas,file),pc=(file:string)=>path.join(space,"bots",file),none=()=>false;
const onPc=(id:string,workspaceId:string,status="running")=>({id,status,executionHostId:"pc",workspaceId,cwd:null,permissionProfile:":workspace",metadata:{}});
const files=(folder:string)=>{const found:string[]=[];const walk=(from:string)=>{for(const item of fs.readdirSync(path.join(folder,from),{withFileTypes:true}))if(item.isDirectory())walk(path.join(from,item.name));else found.push(path.join(from,item.name));};if(has(folder))walk("");return found.sort();};
const setAside=(folder=space)=>files(folder).filter(file=>file.includes(".workhouse/set-aside/")).map(file=>file.split(/\.workhouse\/set-aside\/[^/]+\//)[1]);
beforeEach(()=>{
  root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),"pc-trees-")));nas=path.join(root,"nas","bots");space=path.join(root,"home","workhouse");fs.mkdirSync(nas,{recursive:true});fs.mkdirSync(path.dirname(space));vi.stubEnv("CLAUDEX_WORKHOUSE_SPACE",space);
  settings=new Map();workspaces=new Map([["bots",{id:"bots",projectId:"p",hostId:"local",rootId:"r",relativePath:"bots",canonicalPath:nas,displayName:"bots",archivedAt:null}]]);tasks=[];online=true;sent=[];hold=null;mounts=()=>[];newWorker=true;config={roots:[],workspaces:[]};
  const host=new FolderSyncHost(id=>config.workspaces.find((item:any)=>item.id===id).canonicalPath),offline=()=>Object.assign(new Error("offline"),{code:"HOST_OFFLINE"});
  deps={
    db:{getSystemSetting:async(key:string)=>settings.has(key)?{value:structuredClone(settings.get(key))}:null,putSystemSetting:async(key:string,value:any)=>{settings.set(key,structuredClone(value));},listActiveTasks:async()=>tasks,getTask:async(id:string)=>tasks.find(item=>item.id===id)??null,getWorkspace:async(id:string)=>workspaces.get(id)??null,upsertWorkspaceRoot:async()=>{},upsertWorkspace:async(value:any)=>{workspaces.set(value.id,value);return value;}} as any,
    workerHub:{isOnline:()=>online,request:async(_host:string,command:string,payload:any)=>{
      if(!online)throw offline();sent.push({command,payload});await hold?.(command,payload);if(!online)throw offline();
      if(!newWorker&&command==="workspace.sync.aside")throw new Error("Unsupported worker command.");
      return command==="workspace.sync.prepare"?prepareSpaceWorkspace(config,payload,"pc"):host.command(command,JSON.parse(JSON.stringify(payload)));
    }} as any,
    requireWorkspace:async(id,hostId)=>{const item=workspaces.get(id);if(!item||hostId&&item.hostId!==hostId)throw new Error("no workspace");return item;},
    refresh:async item=>item,deviceHostId:()=>"pc",live:[],mounts:async()=>mounts(),canSetAside:async()=>newWorker,directory:path.join(root,"state"),changed:()=>{},warn:error=>{throw error;}
  };
});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();fs.rmSync(root,{recursive:true,force:true});});
/** What a start does: takes the folders, sends the others along, and says whose they are. */
async function begin(folders:PcFolders,id:string,names:string[],reads:string[]=[]){
  const links:PcLink[]=[];for(const name of names)links.push(await folders.ensure("bots",name,true));
  await folders.take(links);const missing=await folders.sendAlong("bots",reads);await folders.hold(id,links,reads);
  await folders.deviceTurn(links[0]!.deviceWorkspaceId,async()=>{tasks.push(onPc(id,links[0]!.deviceWorkspaceId!));},true,id);return{links,missing,workspaceId:links[0]!.deviceWorkspaceId!};
}
const end=(id:string)=>{tasks=tasks.filter(item=>item.id!==id);};

describe("the server's version counts at every start",()=>{
  it("sets aside what was left on the PC, sends none of it to the server and says so",async()=>{
    for(const name of ["same","edited","both","removed","deep/moved"])put(at(`a/${name}.txt`),"server");
    const folders=await PcFolders.open(deps),link=await folders.ensure("bots","a");await folders.toDevice(link);await folders.tick(none);expect(link.onDevice).toBe(false);const copy=(name:string)=>path.join(link.devicePath!,name);
    // Nobody works there now: all of this is left over.
    put(copy("edited.txt"),"left on the pc");put(copy("both.txt"),"pc version");put(copy("new/only.txt"),"only on the pc");fs.rmSync(copy("removed.txt"));put(at("a/both.txt"),"newest");put(at("a/fresh.txt"),"added on the server");fs.rmSync(at("a/deep/moved.txt"));
    const before=files(at("a")).filter(file=>!file.startsWith(".workhouse")).map(file=>[file,text(at(`a/${file}`))]);
    await folders.toDevice(link);
    expect(files(at("a")).map(file=>[file,text(at(`a/${file}`))])).toEqual(before);
    for(const[file,value]of before)expect(text(copy(file!)),file).toBe(value);expect(has(copy("new"))).toBe(false);expect(has(copy("deep/moved.txt"))).toBe(false);
    const[found]=folders.view()[0]!.aside!;expect(found).toMatchObject({count:3,files:expect.arrayContaining(["edited.txt","both.txt","new/only.txt"])});
    expect(found!.place.startsWith(`${link.devicePath}/.workhouse/set-aside/`)).toBe(true);expect(files(found!.place)).toEqual(["both.txt","edited.txt","new/only.txt"]);expect(text(path.join(found!.place,"both.txt"))).toBe("pc version");expect(text(path.join(found!.place,"edited.txt"))).toBe("left on the pc");
    // Known after a restart, gone from the screen once it was read, and still on the disk.
    const next=await PcFolders.open(deps);expect(next.view()[0]!.aside).toHaveLength(1);await next.asideSeen(link.id);expect(next.view()[0]!.aside).toEqual([]);expect(files(found!.place)).toHaveLength(3);
  });
  it("brings the work of a session back first, also when its return was missed",async()=>{
    put(at("a/x.txt"),"one");const folders=await PcFolders.open(deps),link=await folders.ensure("bots","a");await folders.toDevice(link);put(path.join(link.devicePath!,"x.txt"),"work of the session");put(path.join(link.devicePath!,"y.txt"),"more work");
    // The next request comes before the files were fetched.
    await folders.deviceTurn(link.deviceWorkspaceId,async()=>1);expect(text(at("a/x.txt"))).toBe("work of the session");expect(text(at("a/y.txt"))).toBe("more work");expect(folders.view()[0]!.aside).toEqual([]);
  });
  it("never cleans up what was set aside, and leaves equal files alone",async()=>{
    put(at("a/x.txt"),"one");const folders=await PcFolders.open(deps),link=await folders.ensure("bots","a");await folders.toDevice(link);await folders.tick(none);
    const same=path.join(link.devicePath!,"x.txt"),later=new Date(Date.now()+5_000);fs.utimesSync(same,later,later);await folders.toDevice(link);expect(folders.view()[0]!.aside).toEqual([]);await folders.tick(none);
    put(same,"left");await folders.toDevice(link);await folders.tick(none);const place=folders.view()[0]!.aside![0]!.place,old=new Date(Date.now()-90*24*60*60_000);for(const file of files(place))fs.utimesSync(path.join(place,file),old,old);
    const future=Date.now()+90*24*60*60_000;vi.spyOn(Date,"now").mockReturnValue(future);await folders.toDevice(link);expect(files(place)).toEqual(["x.txt"]);
  });
  it("counts in the same way when the owner compares by hand or wants everything there",async()=>{
    put(at("a/x.txt"),"one");const folders=await PcFolders.open(deps),link=await folders.ensure("bots","a");await folders.toDevice(link);await folders.tick(none);
    put(path.join(link.devicePath!,"x.txt"),"left");await folders.syncNow(link.id);await vi.waitFor(()=>expect(folders.view()[0]!.aside).toHaveLength(1));await vi.waitFor(()=>expect(folders.syncingCount()).toBe(0));expect(text(at("a/x.txt"))).toBe("one");
    put(path.join(link.devicePath!,"z.txt"),"left too");await folders.sendWhole(link.id);await vi.waitFor(()=>expect(folders.view()[0]!.aside).toHaveLength(2));expect(has(at("a/z.txt"))).toBe(false);
  });
  it("still asks when most of the server folder is gone",async()=>{
    for(let index=0;index<30;index++)put(at(`a/${index}.txt`));const folders=await PcFolders.open(deps),link=await folders.ensure("bots","a");await folders.toDevice(link);await folders.tick(none);for(let index=0;index<25;index++)fs.rmSync(at(`a/${index}.txt`));
    await expect(folders.toDevice(link)).rejects.toMatchObject({code:"MANY_DELETED",deleted:{side:"server",count:25}});expect(files(link.devicePath!).filter(file=>file.endsWith(".txt"))).toHaveLength(30);
    await folders.resolve(link.id,{choices:[],deleted:"restore"});await folders.toDevice(link);expect(files(at("a"))).toHaveLength(30);expect(folders.view()[0]!.aside).toEqual([]);
  });
  it("touches nothing when the Worker cannot set files aside, and works as before when nothing is left over",async()=>{
    put(at("a/x.txt"),"one");newWorker=false;const folders=await PcFolders.open(deps),link=await folders.ensure("bots","a");await folders.toDevice(link);put(path.join(link.devicePath!,"x.txt"),"work");await folders.tick(none);expect(text(at("a/x.txt"))).toBe("work");
    put(path.join(link.devicePath!,"x.txt"),"left");await expect(folders.toDevice(link)).rejects.toMatchObject({code:"WORKER_OUTDATED"});expect(folders.view()[0]).toMatchObject({onDevice:false,aside:[],problem:{code:"WORKER_OUTDATED"}});
    expect(text(at("a/x.txt"))).toBe("work");expect(text(path.join(link.devicePath!,"x.txt"))).toBe("left");
  });
  it("reports files whose move got no answer, and goes on from there",async()=>{
    put(at("a/x.txt"),"one");const folders=await PcFolders.open(deps),link=await folders.ensure("bots","a");await folders.toDevice(link);await folders.tick(none);put(path.join(link.devicePath!,"x.txt"),"left");
    hold=command=>{if(command==="workspace.sync.aside")online=false;};await expect(folders.toDevice(link)).rejects.toMatchObject({code:"HOST_OFFLINE"});expect(folders.view()[0]).toMatchObject({onDevice:false,aside:[{count:1,files:["x.txt"]}]});
    hold=null;online=true;await folders.toDevice(link);expect(text(path.join(link.devicePath!,"x.txt"))).toBe("one");expect(setAside()).toEqual(["x.txt"]);
  });
});

describe("several folders for one task",()=>{
  it("lie at the same places as on the server, come back each by itself, and nothing else is copied",async()=>{
    put(at("work/a/x.txt"),"a");put(at("work/b/deep/y.txt"),"b");put(at("work/other/z.txt"));put(at("docs/guide.md"),"guide");put(at("AGENTS.md"),"rules");put(at("notes.txt"));put(at("docs/.env"),"T=1");
    const folders=await PcFolders.open(deps),{links,workspaceId}=await begin(folders,"t1",["work/a","work/b"],["docs"]);
    expect(files(pc("")).filter(file=>!file.startsWith(".workhouse"))).toEqual(["AGENTS.md","docs/guide.md","work/a/x.txt","work/b/deep/y.txt"]);expect(new Set(links.map(item=>item.deviceWorkspaceId)).size).toBe(1);expect(folders.onDevice(workspaceId)).toBeNull();expect(folders.linksOf({id:"t1",workspaceId}).map(item=>item.path)).toEqual(["work/a","work/b"]);
    for(const folder of ["work/a","work/b/deep"])await expect(folders.serverTurn(at(folder),false,async()=>1)).rejects.toMatchObject({code:"FOLDER_ON_PC"});
    // A folder that went for reading is not closed.
    await folders.serverTurn(at("docs"),false,async()=>1);expect(folders.view().map(item=>item.path)).toEqual(["work/a","work/b"]);
    put(pc("work/a/x.txt"),"a from pc");put(pc("work/b/new.txt"),"new");put(pc("docs/guide.md"),"changed there");put(pc("work/other/stray.txt"),"stray");await folders.tick(none);expect(text(at("work/a/x.txt"))).toBe("a");
    end("t1");await folders.tick(none);expect(text(at("work/a/x.txt"))).toBe("a from pc");expect(text(at("work/b/new.txt"))).toBe("new");expect(text(at("docs/guide.md"))).toBe("guide");expect(has(at("work/other/stray.txt"))).toBe(false);expect(links.map(item=>item.onDevice)).toEqual([false,false]);
    // The next start has the newest guide again, and the change is kept beside.
    put(at("AGENTS.md"),"new rules");await begin(folders,"t2",["work/a"],["docs"]);expect(text(pc("docs/guide.md"))).toBe("guide");expect(text(pc("AGENTS.md"))).toBe("new rules");expect(setAside()).toEqual(["guide.md"]);expect(folders.view().find(item=>item.path==="docs")!.aside).toMatchObject([{count:1}]);
  });
  it("takes all of them or none",async()=>{
    put(at("a/x.txt"));put(at("b/y.txt"));put(at("c/z.txt"));const folders=await PcFolders.open(deps);const a=await folders.ensure("bots","a",true),b=await folders.ensure("bots","b",true),c=await folders.ensure("bots","c",true);
    tasks=[{id:"s",status:"running",executionHostId:"local",workspaceId:"bots",cwd:at("b"),permissionProfile:":workspace",metadata:{}}];await expect(folders.take([a,b])).rejects.toMatchObject({code:"FOLDER_SERVER_BUSY"});expect(sent).toEqual([]);expect([a.onDevice,b.onDevice]).toEqual([false,false]);await folders.serverTurn(at("a"),false,async()=>1);
    // The second one fails while its files travel.
    tasks=[];put(at("b/PG_VERSION"));await expect(folders.take([a,b])).rejects.toMatchObject({code:"FOLDER_LIVE"});expect([a.onDevice,b.onDevice]).toEqual([false,false]);await folders.serverTurn(at("a"),false,async()=>1);fs.rmSync(at("b/PG_VERSION"));
    // Closed from the first question on, although only one of them is being copied.
    sent=[];let go=()=>{};hold=(command,payload)=>command==="workspace.sync.scan"&&payload.folder==="b"&&!payload.scanId?new Promise<void>(resolve=>{go=resolve;}):undefined;
    const taking=folders.take([a,b]);await vi.waitFor(()=>expect(sent.some(item=>item.payload.folder==="b")).toBe(true));await expect(folders.serverTurn(at("a"),false,async()=>1)).rejects.toMatchObject({code:"FOLDER_SYNCING"});hold=null;go();await taking;
    await folders.hold("one",[a,b]);tasks=[onPc("one",a.deviceWorkspaceId!)];
    // Another task shares no folder with it, or does not start.
    const old=await folders.ensure("bots","b");await expect(folders.toDevice(old)).rejects.toMatchObject({code:"FOLDER_ON_PC"});await folders.take([c]);await folders.hold("two",[c]);expect(await folders.deviceBusy(a)).toBe(true);expect(await folders.deviceBusy(c)).toBe(false);
  });
  it("lets two tasks that want the same folders in another order wait instead of blocking each other",async()=>{
    put(at("a/x.txt"));put(at("b/y.txt"));const folders=await PcFolders.open(deps),a=await folders.ensure("bots","a",true),b=await folders.ensure("bots","b",true);
    await Promise.all([folders.take([a,b]),folders.take([b,a]),folders.sendAlong("bots",["a","b"])]);expect([a.onDevice,b.onDevice]).toEqual([true,true]);expect(config.workspaces).toHaveLength(1);
  });
  it("keeps the folders of a session through its next requests, a restart and a branch",async()=>{
    put(at("a/x.txt"),"one");put(at("b/y.txt"),"b");let folders=await PcFolders.open(deps);const{workspaceId}=await begin(folders,"t1",["a","b"]);end("t1");await folders.tick(none);
    folders=await PcFolders.open(deps);put(at("b/y.txt"),"newer");expect(await folders.deviceTurn(workspaceId,async()=>text(pc("b/y.txt")),false,"t1")).toBe("newer");expect(folders.view().every(item=>item.onDevice)).toBe(true);await folders.tick(none);
    await folders.deviceTurn(workspaceId,async()=>({id:"branch"}),false,"t1");expect(folders.linksOf({id:"branch",workspaceId}).map(item=>item.path)).toEqual(["a","b"]);await folders.tick(none);
    // Another session is at work in one of them.
    tasks=[onPc("branch",workspaceId)];await expect(folders.deviceTurn(workspaceId,async()=>1,false,"t1")).rejects.toMatchObject({code:"FOLDER_BUSY"});expect(await folders.deviceTurn(workspaceId,async()=>"told",false,"branch")).toBe("told");
    // Nobody knows where a session without folders would write.
    for(const id of [null,"stranger"])await expect(folders.deviceTurn(workspaceId,async()=>1,false,id)).rejects.toMatchObject({code:"RUN_ON_PC_ONDEVICE"});
  });
  it("renews what goes along for reading at every request, also after a restart and in a branch",async()=>{
    put(at("a/x.txt"),"a");put(at("docs/g.md"),"one");put(at("AGENTS.md"),"rules one");let folders=await PcFolders.open(deps);const{workspaceId}=await begin(folders,"t1",["a"],["docs"]);end("t1");await folders.tick(none);
    folders=await PcFolders.open(deps);put(at("docs/g.md"),"two");put(at("AGENTS.md"),"rules two");put(pc("docs/own.md"),"written for reading only");
    expect(await folders.deviceTurn(workspaceId,async()=>[text(pc("docs/g.md")),text(pc("AGENTS.md"))],false,"t1")).toEqual(["two","rules two"]);expect(has(at("docs/own.md"))).toBe(false);expect(setAside()).toEqual(["own.md"]);
    await folders.tick(none);await folders.deviceTurn(workspaceId,async()=>({id:"branch"}),false,"t1");await folders.tick(none);await folders.follow({id:"t1"},{id:"fork"});
    for(const id of ["branch","fork"]){put(at("docs/g.md"),id);expect(await folders.deviceTurn(workspaceId,async()=>text(pc("docs/g.md")),false,id)).toBe(id);await folders.tick(none);}
    // A folder for reading that is gone stops nothing.
    fs.rmSync(at("docs"),{recursive:true});expect(await folders.deviceTurn(workspaceId,async()=>"goes on",false,"t1")).toBe("goes on");
  },30_000);
  it("does not lose a folder over one for reading, and never compares a folder that is worked on",async()=>{
    put(at("work/a/x.txt"),"a");put(at("docs/part/p.md"),"p");put(at("docs/g.md"),"g");put(at("play/save/1.sav"));mounts=()=>[{path:at("play/save"),name:"game",writable:true}];
    const folders=await PcFolders.open(deps),{missing}=await begin(folders,"t1",["work/a"],["docs","play","gone"]);expect(missing).toEqual(["play","gone"]);expect(has(pc("play"))).toBe(false);
    end("t1");await folders.tick(none);await begin(folders,"t2",["docs/part"]);put(pc("docs/part/p.md"),"in work");
    expect((await begin(folders,"t3",["work/a"],["docs","docs/part"])).missing).toEqual(["docs"]);expect(text(pc("docs/part/p.md"))).toBe("in work");expect(setAside()).toEqual([]);
    end("t2");await folders.tick(none);expect(text(at("docs/part/p.md"))).toBe("in work");end("t3");await folders.tick(none);expect((await begin(folders,"t4",["work/a"],["docs"])).missing).toEqual([]);expect(setAside()).toEqual([]);
  });
  it("restores folders that were removed on the PC by hand",async()=>{
    put(at("a/x.txt"),"one");put(at("AGENTS.md"),"rules");const folders=await PcFolders.open(deps);await begin(folders,"t1",["a"]);end("t1");await folders.tick(none);
    fs.rmSync(pc("a"),{recursive:true});await begin(folders,"t2",["a"]);expect(text(pc("a/x.txt"))).toBe("one");end("t2");await folders.tick(none);
    fs.rmSync(pc(""),{recursive:true});await begin(folders,"t3",["a"]);expect(text(pc("a/x.txt"))).toBe("one");expect(text(pc("AGENTS.md"))).toBe("rules");expect(text(at("a/x.txt"))).toBe("one");
  });
  it("is written down where an older server does not look, and needs a Worker that knows it",async()=>{
    put(at("a/x.txt"));const folders=await PcFolders.open(deps);await begin(folders,"t1",["a"]);expect(settings.get(FOLDERS_SETTING_KEY).links).toEqual([]);expect(settings.get(TREES_SETTING_KEY)).toMatchObject({links:[{path:"a",tree:true}],tasks:{t1:[expect.any(String)]}});
    end("t1");await folders.tick(none);newWorker=false;sent=[];await expect(folders.take([folders.find("bots","a",true)!])).rejects.toMatchObject({code:"WORKER_OUTDATED"});expect(sent).toEqual([]);
    settings.set(TREES_SETTING_KEY,{version:9});await expect(PcFolders.open(deps)).rejects.toThrow();
  });
  it("keeps the Worker inside its workspace",async()=>{
    put(at("a/x.txt"));const folders=await PcFolders.open(deps),{links}=await begin(folders,"t1",["a"]),id=links[0]!.deviceWorkspaceId!,host=new FolderSyncHost(()=>pc("")),area=links[0]!.id;fs.symlinkSync(root,pc("up"));
    for(const folder of ["..","../x","a/../..","/etc","up","up/nas",".git",".workhouse",".ssh","a//b"])await expect(host.command("workspace.sync.scan",{workspaceId:id,folder,area}),folder).rejects.toThrow();
    await expect(host.command("workspace.sync.scan",{workspaceId:id,folder:"a",area:"../x"})).rejects.toThrow();
    expect(await host.command("workspace.sync.aside",{workspaceId:id,folder:"a",area,runId:"1234567890123-0123abcd",items:[{path:"../b",expect:{size:1,mtimeMs:1,mode:1}},{path:"x.txt",expect:{size:9,mtimeMs:1,mode:1}}]})).toEqual({items:[{code:"NOT_ALLOWED"},{code:"CHANGED"}]});expect(has(pc("a/x.txt"))).toBe(true);
  });
  it("gives the task its files under the paths of the workspace",async()=>{
    deps.canFetch=async()=>true;const MB=1024*1024;for(const name of ["a","b"]){put(at(`work/${name}/x.txt`));put(at(`work/${name}/film.mp4`),"film");fs.truncateSync(at(`work/${name}/film.mp4`),210*MB);}put(at("work/c/other.md"),"other");
    const folders=await PcFolders.open(deps),{workspaceId}=await begin(folders,"t1",["work/a","work/b"]),tools=new Map<string,(input:any)=>Promise<any>>();
    registerPcFileTools({tool:(name:string,...rest:any[])=>{tools.set(name,rest.at(-1));}} as any,folders,{id:"t1",executionHostId:"pc",workspaceId} as any);const call=async(name:string,input:any)=>JSON.parse((await tools.get(name)!(input)).content[0].text);
    expect((await call("pc_left_out_files_list",{})).files.map((item:any)=>item.path)).toEqual(["work/a/film.mp4","work/b/film.mp4"]);
    fs.truncateSync(at("work/b/film.mp4"),1000);expect(await call("pc_left_out_files_fetch",{paths:["work/b/film.mp4","work/c/other.md","film.mp4"]})).toMatchObject({fetched:["work/b/film.mp4"],unknown:["work/c/other.md","film.mp4"]});expect(has(pc("work/b/film.mp4"))).toBe(true);expect(has(pc("work/a/film.mp4"))).toBe(false);
    const place=(await call("pc_workspace_file_get",{path:"work/c/other.md"})).path;expect(text(pc(place))).toBe("other");
    const stranger:string[]=[];registerPcFileTools({tool:(name:string)=>{stranger.push(name);}} as any,folders,{id:"none",executionHostId:"pc",workspaceId} as any);expect(stranger).toEqual([]);
  },30_000);
});

describe("a session of the server that writes with commands",()=>{
  it("is told apart from files that came back from the PC, and its deletions count",async()=>{
    put(at("work/a/x.txt"),"a");put(at("work/a/y.txt"),"y");const folders=await PcFolders.open(deps),{links}=await begin(folders,"t1",["work/a"]),link=links[0]!;tasks.push({id:"s1",status:"running",executionHostId:"local",workspaceId:"bots",cwd:null,permissionProfile:":workspace",metadata:{},createdAt:new Date(Date.now()-60_000).toISOString()});deps.steps=()=>["grep -r x work/a"];
    put(pc("work/a/x.txt"),"from the pc");end("t1");await folders.tick(none);expect(text(at("work/a/x.txt"))).toBe("from the pc");const old=new Date(Date.now()-120_000);fs.utimesSync(at("work/a"),old,old);expect(await folders.serverBusy(link)).toBe(false);
    fs.rmSync(at("work/a/y.txt"));expect(await folders.serverBusy(link)).toBe(true);put(at("work/a/y.txt"),"again");expect(await folders.serverBusy(link)).toBe(true);deps.steps=()=>["ls work/ab"];expect(await folders.serverBusy(link)).toBe(false);
  });
});

describe("one more folder while the task is at work",()=>{
  const server=(id:string,changed:string[],change:object={})=>({id,status:"running",executionHostId:"local",workspaceId:"bots",cwd:null,permissionProfile:":workspace",metadata:{},changed,...change});
  const callOf=(folders:PcFolders,task:any,wait?:number)=>{const tools=new Map<string,(input:any)=>Promise<any>>();registerPcFileTools({tool:(name:string,...rest:any[])=>{tools.set(name,rest.at(-1));}} as any,folders,task,wait);return async(name:string,input:any)=>JSON.parse((await tools.get(name)!({create:false,...input})).content[0].text);};
  beforeEach(()=>{deps.changedFiles=task=>(task as any).changed??[];});
  it("brings the newest files, gives the changes back and keeps the folder for the next requests",async()=>{
    put(at("work/a/x.txt"),"a");put(at("work/b/y.txt"),"old");let folders=await PcFolders.open(deps);const{workspaceId}=await begin(folders,"t1",["work/a"],["work/b"]),task=tasks[0],add=callOf(folders,task);
    // It was here for reading; the task changed it before it asked.
    put(at("work/b/y.txt"),"newest");put(pc("work/b/y.txt"),"too early");const answer=await add("pc_workspace_folder_add",{folder:"work/b"});
    expect(answer).toMatchObject({folder:"work/b",ready:true,setAside:[{files:["y.txt"]}]});expect(text(path.join(answer.setAside[0].place,"y.txt"))).toBe("too early");expect(text(pc("work/b/y.txt"))).toBe("newest");expect(text(at("work/b/y.txt"))).toBe("newest");
    expect(folders.linksOf(task).map(item=>item.path)).toEqual(["work/a","work/b"]);expect(await add("pc_workspace_folder_add",{folder:"work/b/deep"})).toMatchObject({folder:"work/b",note:expect.any(String)});
    // Nothing else may work there now, and nothing comes back while the task runs.
    await expect(folders.serverTurn(at("work/b"),false,async()=>1)).rejects.toMatchObject({code:"FOLDER_ON_PC"});put(pc("work/b/y.txt"),"changed there");await folders.tick(none);expect(text(at("work/b/y.txt"))).toBe("newest");
    end("t1");await folders.tick(none);expect(text(at("work/b/y.txt"))).toBe("changed there");expect(await folders.serverTurn(at("work/b"),false,async()=>1)).toBe(1);
    folders=await PcFolders.open(deps);put(at("work/b/y.txt"),"later");expect(await folders.deviceTurn(workspaceId,async()=>text(pc("work/b/y.txt")),false,"t1")).toBe("later");expect(folders.view().filter(item=>item.onDevice).map(item=>item.path).sort()).toEqual(["work/a","work/b"]);
  },30_000);
  it("does not take a folder another session works in, on either side, and leaves the task as it is",async()=>{
    for(const name of ["a","b","c"])put(at(`work/${name}/x.txt`),name);const folders=await PcFolders.open(deps);await begin(folders,"t1",["work/a"]);await begin(folders,"t2",["work/c"]);const task=tasks[0],add=callOf(folders,task),ask=(folder:string)=>add("pc_workspace_folder_add",{folder});
    await expect(ask("work/c")).rejects.toMatchObject({code:"FOLDER_ON_PC"});
    // Asked for at the same moment, only one gets it.
    put(at("work/f/x.txt"));const race=await Promise.allSettled([folders.addFolder(task,"work/f"),folders.addFolder(tasks[1],"work/f")]);expect(race.map(item=>item.status).sort()).toEqual(["fulfilled","rejected"]);
    await expect(folders.take([folders.find("bots","work/c",true)!])).rejects.toMatchObject({code:"FOLDER_ON_PC"});const mine=()=>folders.linksOf(task).map(item=>item.path).filter(item=>item!=="work/f");
    // A session of the whole workspace is in the way only where it has changed something, wherever it works.
    tasks.push(server("s1",["work/b/x.txt"]));await expect(ask("work/b")).rejects.toMatchObject({code:"FOLDER_SERVER_BUSY"});tasks[2].changed=[at("work/b/x.txt")];await expect(ask("work/b")).rejects.toMatchObject({code:"FOLDER_SERVER_BUSY"});
    expect(mine()).toEqual(["work/a"]);expect(has(pc("work/b"))).toBe(false);
    tasks[2].permissionProfile=":read-only";expect(await ask("work/b")).toMatchObject({ready:true});
    tasks=tasks.slice(0,2);put(at("work/d/x.txt"));tasks.push(server("s2",["work/a/other.txt","elsewhere.md"]));expect(await ask("work/d")).toMatchObject({ready:true});
    // A command does not tell what it wrote: the folder is named and its files are new.
    deps.steps=task=>(task as any).ran??[];for(const name of ["g","h"]){put(at(`work/${name}/x.txt`),"old");fs.utimesSync(at(`work/${name}/x.txt`),new Date(Date.now()-60_000),new Date(Date.now()-60_000));}
    tasks.push(server("s3",[],{createdAt:new Date(Date.now()-30_000).toISOString(),ran:["cd work && echo 1 >> g/x.txt","cat work/h/x.txt","ls work/hh"]}));put(at("work/g/x.txt"),"by a command");
    await expect(ask("work/g")).rejects.toMatchObject({code:"FOLDER_SERVER_BUSY"});expect(await ask("work/h")).toMatchObject({ready:true});tasks=tasks.slice(0,3);
    // The same holds for a start.
    put(at("work/e/x.txt"));tasks[2].changed=["work/e/x.txt"];await expect(folders.take([await folders.ensure("bots","work/e",true)])).rejects.toMatchObject({code:"FOLDER_SERVER_BUSY"});
  },30_000);
  it("refuses what may not travel, what is too wide and tasks that only read",async()=>{
    for(const file of ["work/a/x.txt","work/b/x.txt","play/save/1.sav",".ssh/id","loose.txt"])put(at(file));mounts=()=>[{path:at("play/save"),name:"game",writable:true}];fs.symlinkSync(at("work/b"),at("link"));
    const folders=await PcFolders.open(deps);await begin(folders,"t1",["work/a"]);const task=tasks[0],ask=(folder:string,create=false)=>folders.addFolder(task,folder,create);
    for(const folder of ["",".","work","..","../x","/etc",".ssh",".git","play","play/save","link","gone","loose.txt","work/node_modules"])await expect(ask(folder),folder).rejects.toMatchObject({code:expect.stringMatching(/^FOLDER_/)});
    for(const folder of ["no/where",".ssh/x","play/save/x","work/.env","link/x"])await expect(ask(folder,true),folder).rejects.toMatchObject({code:expect.stringMatching(/^FOLDER_/)});for(const folder of ["no","play/save/x","work/b/x"])expect(has(at(folder))).toBe(false);
    // The folder of a service, also when it only reads there.
    put(at("web/src/x.js"));put(at("stack/compose.prod.yaml"));put(at("stack/part/x.js"));mounts=()=>[{path:at("web"),name:"site",writable:false}];for(const folder of ["web","web/src","stack","stack/part"])await expect(ask(folder),folder).rejects.toMatchObject({code:"FOLDER_NOT_ALLOWED",message:expect.stringContaining("service")});
    await expect(folders.addFolder({...task,permissionProfile:":read-only"},"work/b")).rejects.toMatchObject({statusCode:403});
    expect(folders.linksOf(task).map(item=>item.path)).toEqual(["work/a"]);
    expect(await ask("work/new",true)).toMatchObject({folder:"work/new",already:false});put(pc("work/new/made.txt"),"new");end("t1");await folders.tick(none);expect(text(at("work/new/made.txt"))).toBe("new");
  },30_000);
  it("joins a copy that is under way, and adds two folders at once without losing one",async()=>{
    for(const name of ["a","b","c"])put(at(`${name}/x.txt`),name);const folders=await PcFolders.open(deps);await begin(folders,"t1",["a"]);const task=tasks[0];let go=()=>{};const gate=new Promise<void>(resolve=>{go=resolve;});hold=command=>command==="workspace.sync.scan"?gate:undefined;
    const add=callOf(folders,task,50);expect(await add("pc_workspace_folder_add",{folder:"b"})).toMatchObject({stillCopying:true});expect(await add("pc_workspace_folder_add",{folder:"c"})).toMatchObject({stillCopying:true});
    await folders.tick(none);const both=[folders.addFolder(task,"b"),folders.addFolder(task,"c")];go();await Promise.all(both);expect(folders.linksOf(task).map(item=>item.path)).toEqual(["a","b","c"]);
    hold=()=>{online=false;};put(at("d/x.txt"));await expect(folders.addFolder(task,"d")).rejects.toMatchObject({code:"HOST_OFFLINE"});online=true;hold=null;expect(folders.linksOf(task)).toHaveLength(3);expect(await folders.addFolder(task,"d")).toMatchObject({folder:"d"});
  },30_000);
});
