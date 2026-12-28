import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FolderFiles, KEPT_MS, newRunId, type SyncFolder } from "../../src/server/folder-sync-files.js";
import { baseFromJson, baseToJson, SyncStop, syncFolders, type SyncBase, type SyncInput } from "../../src/server/folder-sync.js";
import { FolderSyncHost, workerFolder } from "../../src/server/folder-sync-worker.js";

// Two real folders stand for the server and the PC. The PC's folder is reached
// through the same messages the Worker gets.
let root:string,nas:string,pc:string,base:SyncBase,saved:string,sent:string[],fail:((command:string,payload:any)=>void)|null;
const LINK="11111111-1111-4111-8111-111111111111";
const put=(side:string,name:string,value:string|Buffer="x",mode?:number)=>{const file=path.join(side,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,value);if(mode)fs.chmodSync(file,mode);};
const text=(side:string,name:string)=>fs.readFileSync(path.join(side,name),"utf8"),has=(side:string,name:string)=>fs.existsSync(path.join(side,name));
const list=(side:string):string[]=>(fs.readdirSync(side,{recursive:true}) as string[]).filter(name=>!name.startsWith(".workhouse")&&fs.lstatSync(path.join(side,name)).isFile()).sort();
let server:FolderFiles,device:SyncFolder,host:FolderSyncHost;
const connect=()=>{
  server=new FolderFiles(nas,nas,"link");host=new FolderSyncHost(()=>pc);
  device=workerFolder("w",async(command,payload)=>{sent.push(command);const message=JSON.stringify(payload);expect(message.length).toBeLessThan(1024*1024);fail?.(command,payload);const answer=JSON.stringify(await host.command(command,JSON.parse(message)));expect(answer.length).toBeLessThan(1024*1024);return JSON.parse(answer);});
};
const sync=(patch:Partial<SyncInput>={})=>syncFolders({server,device,linkId:LINK,base,save:async value=>{saved=baseToJson(value);},...patch});
const stopped=async(promise:Promise<unknown>)=>{const error=await promise.then(()=>null,value=>value);expect(error).toBeInstanceOf(SyncStop);return error as SyncStop;};
beforeEach(()=>{root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),"folder-sync-")));nas=path.join(root,"nas");pc=path.join(root,"pc");fs.mkdirSync(nas);fs.mkdirSync(pc);base=new Map();saved="";sent=[];fail=null;connect();});
afterEach(()=>{vi.restoreAllMocks();fs.rmSync(root,{recursive:true,force:true});});

describe("copying",()=>{
  it("copies everything once and only changes later, in both directions",async()=>{
    put(nas,"읽어 보세요.txt","안녕");put(nas,"앱/캐릭터 1/설명.md","one");put(nas,"run.sh","#!/bin/sh",0o755);put(nas,"empty","");
    expect((await sync()).toDevice).toMatchObject({copied:4});
    expect(list(pc)).toEqual(list(nas));expect(text(pc,"앱/캐릭터 1/설명.md")).toBe("one");expect(fs.statSync(path.join(pc,"run.sh")).mode&0o777).toBe(0o755);
    expect(Math.trunc(fs.statSync(path.join(pc,"run.sh")).mtimeMs)).toBe(Math.trunc(fs.statSync(path.join(nas,"run.sh")).mtimeMs));
    sent=[];expect(await sync()).toMatchObject({toServer:{copied:0},toDevice:{copied:0}});expect(new Set(sent)).toEqual(new Set(["workspace.sync.scan"]));
    put(pc,"앱/캐릭터 1/설명.md","two!");put(pc,"new.txt","new");put(nas,"server.txt","s");
    expect(await sync()).toMatchObject({toServer:{copied:2},toDevice:{copied:1}});expect(text(nas,"앱/캐릭터 1/설명.md")).toBe("two!");expect(text(pc,"server.txt")).toBe("s");
  });
  it("carries a new mode without copying, and does not copy a file that was only touched on the PC",async()=>{
    put(nas,"a.sh","echo");await sync();fs.chmodSync(path.join(pc,"a.sh"),0o755);await sync();expect(fs.statSync(path.join(nas,"a.sh")).mode&0o777).toBe(0o755);
    const later=new Date(Date.now()+5_000);fs.utimesSync(path.join(pc,"a.sh"),later,later);expect((await sync()).toServer.copied).toBe(0);expect((await sync()).toServer.copied).toBe(0);
  });
  it("leaves secrets, build results, databases and links behind and names them",async()=>{
    for(const name of [".env","app/my.jks","app/release.keystore","keystore.properties","secrets.properties","node_modules/a/index.js","dist/a.js",".git/config",".workhouse/work/x/y","store.sqlite","pg/PG_VERSION","pg/base/1"])put(nas,name);
    put(nas,"ok.txt");put(root,"outside.txt","secret");fs.symlinkSync(path.join(root,"outside.txt"),path.join(nas,"link.txt"));fs.symlinkSync(root,path.join(nas,"up"));
    const result=await sync();expect(list(pc)).toEqual(["ok.txt"]);
    expect([...result.server.skipped.secrets].sort()).toEqual([".env","app/my.jks","app/release.keystore","keystore.properties","secrets.properties"]);
    expect([...result.server.skipped.service].sort()).toEqual(["pg","store.sqlite"]);expect([...result.server.skipped.links].sort()).toEqual(["link.txt","up"]);
    // The same names are refused when the other side sends them.
    const item=(file:string)=>({path:file,stat:{size:1,mtimeMs:1,mode:0o644},expect:null,offset:0,data:Buffer.from("x")});
    for(const file of [".env","../x","a/../../x","/etc/x",".git/hooks/post-commit",".workhouse/x"]){const[answer]=await server.write(newRunId(),[item(file)]);expect(answer).toMatchObject({code:"NOT_ALLOWED"});}
  });
  it("never follows a link that appears on the way",async()=>{
    put(nas,"dir/a.txt","one");await sync();fs.rmSync(path.join(pc,"dir"),{recursive:true});const outside=path.join(root,"out");fs.mkdirSync(outside);
    const[answer]=await new FolderFiles(pc).write(newRunId(),[{path:"dir/b.txt",stat:{size:1,mtimeMs:1,mode:0o644},expect:null,offset:0,data:Buffer.from("x")}]);expect(answer).toHaveProperty("stat");
    fs.rmSync(path.join(pc,"dir"),{recursive:true});fs.symlinkSync(outside,path.join(pc,"dir"));put(nas,"dir/a.txt","longer");
    await sync().catch(()=>{});expect(fs.readdirSync(outside)).toEqual([]);expect(text(nas,"dir/a.txt")).toBe("longer");
  });
  it("copies more than ten thousand files, and a second time reads only the lists",async()=>{
    for(let folder=0;folder<105;folder++){fs.mkdirSync(path.join(nas,`에셋 ${folder}`));for(let index=0;index<100;index++)fs.writeFileSync(path.join(nas,`에셋 ${folder}`,`${index}.bin`),`${folder}/${index}`);}
    const seen:number[]=[];expect((await sync({progress:value=>{if(value.phase==="copying")seen.push(value.files);}})).toDevice.copied).toBe(10_500);
    expect(list(pc)).toHaveLength(10_500);expect(text(pc,"에셋 104/99.bin")).toBe("104/99");expect(seen.at(-1)).toBe(10_500);expect(seen.every((value,index)=>!index||value>=seen[index-1]!)).toBe(true);
    base=baseFromJson(saved);sent=[];expect((await sync()).toDevice.copied).toBe(0);expect(sent.every(command=>command==="workspace.sync.scan")).toBe(true);
  },120_000);
});

describe("a copy that breaks off",()=>{
  it("goes on where a large file stopped",async()=>{
    const value=crypto.randomBytes(40*1024*1024);put(nas,"큰 파일.bin",value);let pieces=0;
    fail=command=>{if(command==="workspace.sync.write"&&++pieces===75)throw Object.assign(new Error("offline"),{code:"HOST_OFFLINE"});};
    await expect(sync()).rejects.toMatchObject({code:"HOST_OFFLINE"});expect(has(pc,"큰 파일.bin")).toBe(false);
    // Both programs were restarted in between.
    connect();base=baseFromJson(saved);pieces=0;fail=null;const first=sent.length;let resumedAt=-1;
    await sync({progress:progress=>{if(progress.phase==="copying"&&resumedAt<0&&progress.bytes)resumedAt=progress.bytes;}});
    expect(resumedAt).toBeGreaterThanOrEqual(32*1024*1024);expect(sent.slice(first).filter(command=>command==="workspace.sync.write").length).toBeLessThan(20);
    expect(fs.readFileSync(path.join(pc,"큰 파일.bin")).equals(value)).toBe(true);
    // And back, with the content compared.
    const next=crypto.randomBytes(3*1024*1024);put(pc,"큰 파일.bin",next);await sync();expect(fs.readFileSync(path.join(nas,"큰 파일.bin")).equals(next)).toBe(true);
  },60_000);
  it("keeps what has arrived when it is cancelled",async()=>{
    for(let index=0;index<2_000;index++)put(nas,`f/${index}.txt`,"x".repeat(100));
    const stop=new AbortController();expect((await stopped(sync({signal:stop.signal,progress:value=>{if(value.files>=600)stop.abort();}}))).code).toBe("CANCELLED");
    const arrived=list(pc).length;expect(arrived).toBeGreaterThanOrEqual(600);expect(arrived).toBeLessThan(2_000);
    base=baseFromJson(saved);expect((await sync()).toDevice.copied).toBeLessThanOrEqual(2_000-arrived+1);expect(list(pc)).toHaveLength(2_000);
  });
  it("recognizes copies whose record was lost, and deletes nothing",async()=>{
    for(let index=0;index<50;index++)put(nas,`${index}.txt`,`v${index}`);await sync();
    base=new Map();expect(await sync()).toMatchObject({toServer:{copied:0,removed:0},toDevice:{copied:0,removed:0}});expect(base.size).toBe(50);
  });
  it("does not take an emptied PC folder for deletions",async()=>{
    for(let index=0;index<5;index++)put(nas,`${index}.txt`);await sync();fs.rmSync(pc,{recursive:true});fs.mkdirSync(pc);connect();
    expect((await sync()).toDevice.copied).toBe(5);expect(list(nas)).toHaveLength(5);
  });
});

describe("both sides changed",()=>{
  beforeEach(async()=>{put(nas,"a.txt","one");put(nas,"b.txt","one");put(nas,"c.txt","one");await sync();});
  it("stops before anything moves and then follows the choice for each file",async()=>{
    put(nas,"a.txt","server");put(pc,"a.txt","device!");put(nas,"b.txt","server");put(pc,"b.txt","device!");put(pc,"c.txt","only pc");
    const stop=await stopped(sync());expect(stop.code).toBe("CONFLICT");expect(stop.conflicts.map(item=>item.path).sort()).toEqual(["a.txt","b.txt"]);
    expect(text(nas,"a.txt")).toBe("server");expect(text(pc,"a.txt")).toBe("device!");expect(text(nas,"c.txt")).toBe("one");
    await sync({choices:stop.conflicts.map(item=>({...item,use:item.path==="a.txt"?"server":"device"}))});
    for(const side of [nas,pc]){expect(text(side,"a.txt")).toBe("server");expect(text(side,"b.txt")).toBe("device!");expect(text(side,"c.txt")).toBe("only pc");}
  });
  it("asks again when a file changed after the choice",async()=>{
    put(nas,"a.txt","server");put(pc,"a.txt","device!");const stop=await stopped(sync());put(pc,"a.txt","device, later");
    expect((await stopped(sync({choices:stop.conflicts.map(item=>({...item,use:"server"}))}))).code).toBe("CONFLICT");expect(text(pc,"a.txt")).toBe("device, later");
  });
  it("treats deleted here and changed there as a conflict, and the same change as none",async()=>{
    fs.rmSync(path.join(nas,"a.txt"));put(pc,"a.txt","changed");put(nas,"b.txt","same");put(pc,"b.txt","same");
    const stop=await stopped(sync());expect(stop.conflicts).toMatchObject([{path:"a.txt",server:null}]);
    await sync({choices:[{...stop.conflicts[0]!,use:"server"}]});expect(has(pc,"a.txt")).toBe(false);expect(text(pc,"b.txt")).toBe("same");
  });
  it("does not replace a file that changes during the copy",async()=>{
    put(pc,"a.txt","from pc");fail=command=>{if(command==="workspace.sync.read")put(nas,"a.txt","typed just now");};
    const stop=await stopped(sync());expect(stop).toMatchObject({code:"CHANGED_SINCE",files:["a.txt"]});expect(text(nas,"a.txt")).toBe("typed just now");
    fail=null;expect((await stopped(sync())).code).toBe("CONFLICT");
  });
});

describe("deletions and undo",()=>{
  const all=(side:string)=>Array.from({length:40},(_,index)=>put(side,`${index}.txt`,`v${index}`));
  it("carries deletions over in both directions and brings them back",async()=>{
    all(nas);await sync();fs.rmSync(path.join(pc,"1.txt"));fs.rmSync(path.join(nas,"2.txt"));put(pc,"3.txt","changed on the PC");
    const runId=newRunId();expect(await sync({runId})).toMatchObject({toServer:{copied:1,removed:1},toDevice:{removed:1}});expect(has(nas,"1.txt")).toBe(false);expect(has(pc,"2.txt")).toBe(false);
    expect(await server.undo(runId,newRunId())).toEqual({restored:2,left:[]});expect(text(nas,"1.txt")).toBe("v1");expect(text(nas,"3.txt")).toBe("v3");
    expect(await device.undo(runId,newRunId())).toEqual({restored:1,left:[]});expect(text(pc,"2.txt")).toBe("v2");
  });
  it("does not undo over a file that changed again",async()=>{
    all(nas);await sync();put(pc,"3.txt","second");const runId=newRunId();await sync({runId});put(nas,"3.txt","third, newer");
    expect(await server.undo(runId,newRunId())).toEqual({restored:0,left:["3.txt"]});expect(text(nas,"3.txt")).toBe("third, newer");
  });
  it("asks before many deletions, and can bring the files back",async()=>{
    all(nas);await sync();for(let index=0;index<25;index++)fs.rmSync(path.join(pc,`${index}.txt`));
    const stop=await stopped(sync());expect(stop).toMatchObject({code:"MANY_DELETED",deleted:{side:"device",count:25}});expect(list(nas)).toHaveLength(40);
    await sync({deleted:"restore"});expect(list(pc)).toHaveLength(40);
    for(let index=0;index<25;index++)fs.rmSync(path.join(pc,`${index}.txt`));await sync({deleted:"apply"});expect(list(nas)).toHaveLength(15);
  });
  it("restores deleted files even when the surviving side changed mtime or mode with identical content",async()=>{
    // Populate base.hash by syncing from PC to NAS first.
    all(pc);await sync();expect(base.get("0.txt")?.hash).toBeTruthy();
    const later=new Date(Date.now()+10_000);
    for(let index=0;index<25;index++){
      fs.rmSync(path.join(pc,`${index}.txt`));
      fs.utimesSync(path.join(nas,`${index}.txt`),later,later);
      if(index%2===0)fs.chmodSync(path.join(nas,`${index}.txt`),0o640);
    }
    const stopPc=await stopped(sync());expect(stopPc).toMatchObject({code:"MANY_DELETED",deleted:{side:"device",count:25}});
    const restoredPc=await sync({deleted:"restore"});
    expect(restoredPc.toDevice.copied).toBe(25);expect(restoredPc.toServer.removed).toBe(0);
    expect(list(nas)).toHaveLength(40);expect(list(pc)).toHaveLength(40);
    // Reverse direction: deleted on NAS while PC changed mtime/mode with identical content.
    all(pc);await sync();expect(base.get("0.txt")?.hash).toBeTruthy();
    const evenLater=new Date(Date.now()+20_000);
    for(let index=0;index<25;index++){
      fs.rmSync(path.join(nas,`${index}.txt`));
      fs.utimesSync(path.join(pc,`${index}.txt`),evenLater,evenLater);
    }
    const stopNas=await stopped(sync());expect(stopNas).toMatchObject({code:"MANY_DELETED",deleted:{side:"server",count:25}});
    const restoredNas=await sync({deleted:"restore"});
    expect(restoredNas.toServer.copied).toBe(25);expect(restoredNas.toDevice.removed).toBe(0);
    expect(list(nas)).toHaveLength(40);expect(list(pc)).toHaveLength(40);
  },20_000);
  it("keeps replaced files for seven days",async()=>{
    all(nas);await sync();put(pc,"1.txt","new");const runId=newRunId();await sync({runId});const kept=path.join(nas,".workhouse/sync/link/kept",runId);
    server.purge(Date.now()+KEPT_MS-60_000);expect(fs.existsSync(kept)).toBe(true);server.purge(Date.now()+KEPT_MS+60_000);expect(fs.existsSync(kept)).toBe(false);
  });
  it("does not take a file that turned into a secret or a link for deleted",async()=>{
    put(nas,"dir/a.txt");put(nas,"b.txt");await sync();fs.renameSync(path.join(pc,"dir"),path.join(root,"moved"));fs.symlinkSync(path.join(root,"moved"),path.join(pc,"dir"));
    await sync();expect(has(nas,"dir/a.txt")).toBe(true);
  });
});

describe("what cannot be read is not deleted",()=>{
  const FEW=[3,8,15,22,39].map(index=>`${index}.txt`),all=()=>{for(let index=0;index<40;index++)put(nas,`${index}.txt`,`v${index}`);};
  const failing=(code:string)=>Object.assign(new Error(code),{code});
  /** The disk of one side refuses to describe some files; they are still there. */
  const unreadable=(side:string,names:string[],code="EIO",times=Infinity)=>{const real=fs.promises.lstat,left=new Map(names.map(name=>[path.join(side,name),times]));return vi.spyOn(fs.promises,"lstat").mockImplementation((async(file:any,...rest:any[])=>{const count=left.get(String(file))??0;if(count>0){left.set(String(file),count-1);throw failing(code);}return(real as any)(file,...rest);}) as any);};
  it.each(["EIO","EACCES","ETIMEDOUT","ESTALE"])("keeps the files of the server when the PC answers %s for five of forty, and names them",async code=>{
    all();await sync();const spy=unreadable(pc,FEW,code),result=await sync();
    expect(list(nas)).toHaveLength(40);expect(result.toServer).toMatchObject({copied:0,removed:0});expect([...result.unread.device].sort()).toEqual([...FEW].sort());expect(result.unread.server).toEqual([]);
    // The record stays, so a change made there is still carried over once it can be read.
    spy.mockRestore();put(pc,"3.txt","changed on the PC");fs.rmSync(path.join(pc,"8.txt"));expect(await sync()).toMatchObject({toServer:{copied:1,removed:1},unread:{device:[],server:[]}});expect(text(nas,"3.txt")).toBe("changed on the PC");expect(has(nas,"8.txt")).toBe(false);
  });
  it("keeps the files of the PC when the server cannot be read",async()=>{
    all();await sync();unreadable(nas,FEW);const result=await sync();expect(list(pc)).toHaveLength(40);expect([...result.unread.server].sort()).toEqual([...FEW].sort());expect(result.toDevice.removed).toBe(0);
  });
  it.each([["the PC","pc"],["the server","nas"]] as const)("keeps everything under a folder of %s that cannot be listed",async(_name,which)=>{
    put(nas,"앱/깊은/a.txt");put(nas,"앱/b.txt");put(nas,"c.txt");await sync();const side=which==="pc"?pc:nas,real=fs.promises.readdir;
    vi.spyOn(fs.promises,"readdir").mockImplementation((async(folder:any,...rest:any[])=>{if(String(folder)===path.join(side,"앱"))throw failing("EIO");return(real as any)(folder,...rest);}) as any);
    const result=await sync();expect(list(nas)).toHaveLength(3);expect(list(pc)).toHaveLength(3);expect(result.unread[which==="pc"?"device":"server"]).toEqual(["앱"]);
  });
  it("stops when the folder itself cannot be listed, or its list arrives incomplete",async()=>{
    all();await sync();const real=fs.promises.readdir,spy=vi.spyOn(fs.promises,"readdir").mockImplementation((async(folder:any,...rest:any[])=>{if(String(folder)===pc)throw failing("EIO");return(real as any)(folder,...rest);}) as any);
    await expect(sync()).rejects.toThrow();spy.mockRestore();
    // A list with fewer files than were counted, in a form that can still be read.
    const command=host.command.bind(host),{gunzipSync,gzipSync}=await import("node:zlib");
    host.command=async(name,payload)=>{const answer=await command(name,payload) as any;if(name==="workspace.sync.scan"&&answer.ready){const value=JSON.parse(gunzipSync(Buffer.from(answer.data,"base64")).toString());value.files.length=30;return{...answer,data:gzipSync(JSON.stringify(value)).toString("base64")};}return answer;};
    await expect(sync()).rejects.toThrow();expect(list(nas)).toHaveLength(40);
  });
  it.each([["the PC","pc"],["the server","nas"]] as const)("looks again on %s right before a deletion is carried over",async(_name,which)=>{
    all();await sync();const side=which==="pc"?pc:nas;
    // Said to be missing once, although it is there.
    unreadable(side,FEW.slice(0,2),"ENOENT",1);const stop=await stopped(sync());expect(stop.code).toBe("CHANGED_SINCE");expect(list(nas)).toHaveLength(40);expect(list(pc)).toHaveLength(40);
    expect(await sync()).toMatchObject({toServer:{removed:0},toDevice:{removed:0}});
  });
  it("does not delete when the second look fails, or finds another folder in its place",async()=>{
    all();await sync();fs.rmSync(path.join(pc,"3.txt"));const files=new FolderFiles(pc);expect(await files.gone(LINK,["3.txt","4.txt"])).toEqual(["missing","there"]);
    const real=fs.lstatSync;vi.spyOn(fs,"lstatSync").mockImplementation(((file:any,...rest:any[])=>{if(String(file)===path.join(pc,"3.txt"))throw failing("EIO");return(real as any)(file,...rest);}) as any);
    const result=await sync();expect(has(nas,"3.txt")).toBe(true);expect(result.unread.device).toEqual(["3.txt"]);vi.restoreAllMocks();
    fs.renameSync(pc,path.join(root,"away"));fs.mkdirSync(pc);expect(await new FolderFiles(pc).gone(LINK,["3.txt","4.txt"])).toEqual(["unknown","unknown"]);
  });
  it("does not take an emptied server folder for deletions",async()=>{
    all();await sync();fs.rmSync(nas,{recursive:true});fs.mkdirSync(nas);connect();await sync();expect(list(pc)).toHaveLength(40);expect(list(nas)).toHaveLength(40);
  });
});

describe("no copy for seven days, no change",()=>{
  const kept=(side:string,runId:string,...rest:string[])=>path.join(side,".workhouse/sync",...(side===nas?["link"]:[]),"kept",runId,...rest);
  beforeEach(async()=>{put(nas,"a/one.txt","one");put(nas,"two.txt","two");put(nas,"three.txt","three");await sync();fs.rmSync(path.join(pc,"a/one.txt"));put(pc,"two.txt","from the PC");});
  const untouched=()=>{expect(text(nas,"a/one.txt")).toBe("one");expect(text(nas,"two.txt")).toBe("two");};
  it("leaves the originals when the list of kept files cannot be written",async()=>{
    const runId=newRunId();fs.mkdirSync(kept(nas,runId,"log.jsonl"),{recursive:true});await stopped(sync({runId}));untouched();
  });
  it("leaves the originals when the place for them is taken",async()=>{
    const runId=newRunId();fs.mkdirSync(kept(nas,runId),{recursive:true});fs.writeFileSync(kept(nas,runId,"files"),"x");await stopped(sync({runId}));untouched();
    fs.rmSync(path.join(nas,".workhouse/sync/link/kept"),{recursive:true});fs.writeFileSync(path.join(nas,".workhouse/sync/link/kept"),"x");await stopped(sync());untouched();
  });
  it("leaves the originals when the disk is full, and does it all once there is room",async()=>{
    const full=()=>{throw Object.assign(new Error("full"),{code:"ENOSPC"});},copyFile=fs.copyFileSync,rename=fs.renameSync,into=(target:any)=>String(target).includes(`${path.sep}kept${path.sep}`);
    // Another disk, so neither a second name nor a move is possible; the copy breaks off half way.
    vi.spyOn(fs,"linkSync").mockImplementation((()=>{throw Object.assign(new Error("other disk"),{code:"EXDEV"});}) as any);
    vi.spyOn(fs,"renameSync").mockImplementation(((from:any,to:any)=>{if(into(to))throw Object.assign(new Error("other disk"),{code:"EXDEV"});return rename(from,to);}) as any);
    vi.spyOn(fs,"copyFileSync").mockImplementation(((from:any,to:any,mode:any)=>{if(into(to)){fs.writeFileSync(to,"o");full();}return copyFile(from,to,mode);}) as any);
    const runId=newRunId();expect((await stopped(sync({runId}))).code).toBe("NO_SPACE");untouched();vi.restoreAllMocks();
    await sync({runId});expect(has(nas,"a/one.txt")).toBe(false);expect(text(nas,"two.txt")).toBe("from the PC");expect((await server.undo(runId,newRunId())).left).toEqual([]);untouched();
  });
  it("keeps the copies when the list of them is damaged",async()=>{
    const runId=newRunId();await sync({runId});fs.appendFileSync(kept(nas,runId,"log.jsonl"),'{"path":"thr');await server.undo(runId,newRunId());expect(fs.existsSync(kept(nas,runId))).toBe(true);untouched();
  });
});
