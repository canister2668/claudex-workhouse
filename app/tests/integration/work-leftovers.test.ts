import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DeckDatabase } from "../../src/server/db/client.js";
import type { CleanerItem } from "../../src/server/storage-cleaner.js";
import { workFoldersCommand } from "../../src/server/work-cleanup.js";
import { ensureWorkContainer, releaseRoot, SOURCE_FILE, workFolderName, workRoot } from "../../src/server/work-folders.js";
import { WorkLeftovers } from "../../src/server/work-leftovers.js";

const DAY=24*60*60_000,target={id:"ws",hostId:"local",displayName:"Game"},script=[process.execPath,"--import","tsx",path.resolve("src/server/work-cleanup.ts")];
let root:string,workspace:string,db:DeckDatabase,sent:any[],availability:"ready"|"offline"|"unsupported",decide:((item:CleanerItem)=>object)|null,cleaned:string[];
const make=(options:{scheduled?:string[]}={})=>new WorkLeftovers(db,{
  available:async()=>availability,
  run:async(_workspace,payload:any)=>{sent.push(payload);return payload.operation==="check"&&decide?{decisions:payload.items.map((item:CleanerItem)=>({id:item.id,action:"skip",reason:null,sizeBytes:0,fileCount:0,removed:false,...decide!(item)}))}:workFoldersCommand(workspace,payload,script);}
},async()=>new Set(options.scheduled??[]),(_workspace,items)=>{cleaned.push(...items.map(item=>item.name));});
const task=(id:string,extra:Record<string,unknown>={})=>{const at=new Date(Date.now()-30*DAY).toISOString();return db.upsertTask({id,provider:"claude",nativeId:id,threadId:`thread-${id}`,projectId:"ws",title:`title ${id}`,prompt:"",status:"completed",createdAt:at,updatedAt:at,result:null,error:null,log:"",owned:true,pid:null,pgid:null,processStart:null,commandMarker:null,ownership:"claudex-workhouse",executionHostId:"local",workspaceId:"ws",metadata:{},...extra} as any);};
const work=(id:string)=>{const folder=path.join(workRoot(workspace),workFolderName(id)??id);fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,"a.bak"),"x");return folder;};
const checks=()=>sent.filter(item=>item.operation==="check");

beforeEach(async()=>{
  root=fs.realpathSync(fs.mkdtempSync(path.join(process.cwd(),".work-leftovers-test-")));workspace=path.join(root,"game");fs.mkdirSync(workspace);fs.writeFileSync(path.join(workspace,"old.apk"),"x");ensureWorkContainer(workspace);
  db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),path.join(root,"deck.sqlite"));await db.ping(60_000);
  const at=new Date().toISOString();
  await db.upsertHost({id:"local",type:"local",name:"local",displayName:"NAS",platform:"linux",architecture:"x64",status:"online",createdAt:at,updatedAt:at,capabilities:{}} as any).catch(()=>{});
  sent=[];availability="ready";decide=null;cleaned=[];
});
afterEach(async()=>{await db.close();fs.rmSync(root,{recursive:true,force:true});});

describe("work leftovers of a workspace",()=>{
  it("judges only folders of tasks that ran here and lists the rest as unknown",async()=>{
    await task("claude:a");await task("claude:b",{workspaceId:"other"});await task("claude:c",{owned:false,ownership:"external"});
    for(const id of["claude:a","claude:b","claude:c","claude:none","my notes"])work(id);
    const service=make(),report=await service.report(target);
    expect(checks()[0].items.map((item:CleanerItem)=>path.basename(item.path))).toEqual(["claude_a"]);
    expect(Object.fromEntries(report.items.map(item=>[item.name,item.reason]))).toEqual({"work/claude_a":"recently-changed","work/claude_b":"unknown-source","work/claude_c":"unknown-source","work/claude_none":"unknown-source","work/my notes":"unknown-source"});
    expect(report).toMatchObject({state:"ready",reclaimableBytes:0,keptCount:5,existing:{basis:"names",files:1}});
    expect(fs.existsSync(path.join(workspace,"old.apk"))).toBe(true);
    expect(service.summaries()[0]).not.toHaveProperty("items");
  },30_000);

  it("takes the origin of a version from its source file",async()=>{
    await task("claude:a");
    for(const[version,source]of[["1","claude_a"],["2",null],["3","claude_none"]]as const){const folder=path.join(releaseRoot(workspace),"app",version);fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,"a.apk"),"x");if(source)fs.writeFileSync(path.join(folder,SOURCE_FILE),`${source}\n`);}
    decide=()=>({action:"trash",sizeBytes:4096,fileCount:3});
    const report=await make().report(target);
    expect(report.items.map(item=>[item.name,item.action])).toEqual([["releases/app/1","clean"],["releases/app/2","keep"],["releases/app/3","keep"]]);
    expect(report.reclaimableBytes).toBe(4096);
  });

  it("sends activity, waiting work and the identity seen first",async()=>{
    await task("claude:a");await task("claude:later",{threadId:"thread-claude:a",status:"running"});
    const folder=work("claude:a"),inode=String(fs.lstatSync(folder).ino);
    decide=()=>({});
    const service=make({scheduled:["ws"]});
    await service.report(target);
    expect(checks()[0]).toMatchObject({mode:"report",items:[{inodeId:inode,usage:{known:true,active:1,reservations:1}}]});
    fs.renameSync(folder,path.join(root,"away"));fs.mkdirSync(folder);
    await service.report(target);
    expect(String(fs.lstatSync(folder).ino)).not.toBe(inode);
    expect(checks()[1].items[0].inodeId).toBe(inode);
  });

  it("removes only in the hourly run and only while it is turned on",async()=>{
    await task("claude:a");work("claude:a");
    decide=()=>({action:"trash",sizeBytes:10,removed:false});
    const service=make();
    expect(await service.autoClean()).toBe(false);
    await service.cycle([target]);
    await service.setAutoClean(true);
    await service.report(target);
    decide=()=>({action:"trash",sizeBytes:10,removed:true});
    await service.cycle([target]);
    expect(checks().map(item=>item.mode)).toEqual(["report","report","clean"]);
    expect(cleaned).toEqual(["work/claude_a"]);
    expect(await db.listManagedArtifacts()).toEqual([]);
    expect(service.summaries()[0]).toMatchObject({reclaimableBytes:0,reclaimableCount:0});
    await service.setAutoClean(false);await service.cycle([target]);
    expect(checks().at(-1)!.mode).toBe("report");
  });

  it("asks nothing of a PC that is off or too old, and forgets removed workspaces",async()=>{
    const service=make();
    for(const state of["offline","unsupported"]as const){availability=state;expect(await service.report(target)).toMatchObject({state,items:[],reclaimableBytes:0});}
    expect(sent).toEqual([]);
    await service.cycle([]);expect(service.summaries()).toEqual([]);
  });
});
