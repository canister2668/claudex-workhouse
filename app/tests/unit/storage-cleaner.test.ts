import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { inspectItem, runCleaner, type CleanerItem, type CleanerRequest } from "../../src/server/storage-cleaner.js";
import { cleanerRequest, runCleanerProcess, StorageLedger } from "../../src/server/storage-ledger.js";
import { RuntimeTempStorageManager } from "../../src/server/runtime-temp-storage.js";
import { sessionTempDirectory, taskTempDirectory } from "../../src/server/workspace-temp.js";

const DAY=24*60*60_000,roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});

function fixture(kind="session-temp"){
  const root=fs.realpathSync(fs.mkdtempSync(path.join(process.cwd(),".storage-cleaner-test-")));roots.push(root);
  const parent=kind==="session-temp"?"runtime/tmp/workspaces/ws":kind==="worktree"?"runtime/storage/worktrees/repo":"runtime/storage/backups/project";
  const target=path.join(root,parent,"entry");
  fs.mkdirSync(target,{recursive:true});fs.mkdirSync(path.join(root,"run"));fs.mkdirSync(path.join(root,"proc"));
  fs.writeFileSync(path.join(target,"note.txt"),"keep me");
  // The clock is moved forward because a file's change time cannot be set to the past.
  const now=Date.now()+10*DAY,stat=fs.lstatSync(target);
  const item:CleanerItem={id:"a".repeat(64),kind,path:target,realPath:target,deviceId:String(stat.dev),inodeId:String(stat.ino),status:"present",expiresAt:new Date(now-DAY).toISOString(),pinned:null,
    usage:{known:true,active:0,lastActivityAt:new Date(now-5*DAY).toISOString(),queuedMessages:0,reservations:0}};
  // Hosts differ in which processes can be inspected, so tests list only their own.
  const base:CleanerRequest={procRoot:path.join(root,"proc"),...cleanerRequest({dataRoot:root,appRoot:path.join(root,"app"),tempDir:path.join(root,"runtime/tmp"),runDir:path.join(root,"run"),logDir:path.join(root,"logs"),dataDir:path.join(root,"data"),snapshotDir:path.join(root,"snapshots"),codexHome:path.join(root,"codex")},[],[item],now)};
  const check=(change:Partial<CleanerItem>={},request:Partial<CleanerRequest>={})=>{const result=inspectItem({...item,...change},{...base,...request});return result.reason??result.action;};
  return{root,target,item,request:base,now,check};
}
const git=(cwd:string,...args:string[])=>execFileSync("git",["-c","user.name=t","-c","user.email=t@example.invalid","-c","init.defaultBranch=main",...args],{cwd,encoding:"utf8",stdio:["ignore","pipe","ignore"]});

describe("storage cleaner report",()=>{
  it("lists an expired folder without moving or deleting it",()=>{
    const{target,request,root,item}=fixture(),report=runCleaner(request);
    expect(report.decisions[0]).toMatchObject({action:"trash",reason:null,fileCount:2,trashPath:path.join(root,"runtime/storage/trash",item.id)});
    expect(fs.readFileSync(path.join(target,"note.txt"),"utf8")).toBe("keep me");
    expect(fs.existsSync(path.join(root,"runtime/storage"))).toBe(false);
    expect(fs.existsSync(request.lockFile)).toBe(false);
  });

  it("contains no call that moves or deletes a ledger entry",()=>{
    const source=fs.readFileSync("src/server/storage-cleaner.ts","utf8");
    expect(source).not.toMatch(/\brename(?:Sync)?\(|\brm(?:Sync|dir|dirSync)?\(|cpSync|worktree","(?:move|remove)/);
    expect([...source.matchAll(/unlinkSync\(([^)]*)\)/g)].map(match=>match[1])).toEqual(["lockFile","lockFile"]);
    expect(()=>runCleaner({...fixture().request,mode:"apply" as any})).toThrow("Only report mode");
  });

  it("deletes without trash only when everything inside can be rebuilt",()=>{
    const{target,item,request}=fixture();
    fs.mkdirSync(path.join(target,"node_modules/pkg"),{recursive:true});
    expect(inspectItem(item,request)).toMatchObject({action:"trash",rebuildable:[{name:"node_modules"}]});
    fs.rmSync(path.join(target,"note.txt"));
    expect(inspectItem(item,request)).toMatchObject({action:"delete",trashPath:null});
    fs.mkdirSync(path.join(target,"dist"));
    expect(inspectItem(item,request).action).toBe("trash");
  });

  it("skips paths outside storage, symbolic links and replaced folders",()=>{
    const{root,target,item,check}=fixture();
    expect(check({path:path.dirname(target)})).toBe("outside-storage");
    expect(check({path:path.join(target,"deeper")})).toBe("outside-storage");
    expect(check({kind:"backup"})).toBe("outside-storage");
    expect(check({path:`${target}/../entry`})).toBe("path-invalid");
    expect(check({inodeId:"1"})).toBe("identity-changed");
    expect(check({realPath:"/elsewhere"})).toBe("identity-changed");
    expect(check({status:"identity-changed"})).toBe("identity-changed");
    expect(check({realPath:null})).toBe("identity-unknown");
    const link=path.join(path.dirname(target),"link");fs.symlinkSync(target,link);
    expect(check({path:link})).toBe("symlink");
    const linkedParent=path.join(root,"runtime/tmp/workspaces/linked");fs.symlinkSync(path.dirname(target),linkedParent);
    expect(check({path:path.join(linkedParent,"entry")})).toBe("symlink");
    fs.renameSync(target,`${target}-old`);
    expect(check()).toBe("missing");
    expect(item.path).toBe(target);
  });

  it("skips denied folders and any folder that contains a workspace",()=>{
    const{target,root,request,check}=fixture();
    expect(check({}, {denied:[target]})).toBe("denied-path");
    expect(check({}, {denied:[path.join(target,"inner")]})).toBe("denied-path");
    expect(check({}, {denied:[path.dirname(target)]})).toBe("denied-path");
    expect(check({}, {protectedRoots:[path.join(target,"project")]})).toBe("denied-path");
    const alias=path.join(root,"alias");fs.symlinkSync(target,alias);
    expect(check({}, {denied:[alias]})).toBe("denied-path");
    expect(request.protectedRoots).toContain(root);
  });

  it("skips sessions in use, unknown sessions and the protection period",()=>{
    const{item,now,check}=fixture(),usage=item.usage!;
    expect(check({usage:null})).toBe("usage-unknown");
    expect(check({usage:{...usage,known:false}})).toBe("usage-unknown");
    expect(check({usage:{...usage,active:1}})).toBe("session-active");
    expect(check({usage:{...usage,queuedMessages:1}})).toBe("message-queued");
    expect(check({usage:{...usage,reservations:1}})).toBe("reservation-pending");
    expect(check({usage:{...usage,lastActivityAt:new Date(now-3*DAY+1000).toISOString()}})).toBe("protected-period");
    expect(check({expiresAt:null})).toBe("not-expired");
    expect(check({expiresAt:new Date(now+1).toISOString()})).toBe("not-expired");
    expect(check({pinned:1})).toBe("pinned");
    expect(check({}, {now:Date.now(),items:[]})).toBe("not-expired");
    expect(check({expiresAt:new Date(0).toISOString(),usage:{...usage,lastActivityAt:new Date(0).toISOString()}},{now:Date.now()})).toBe("recently-changed");
  });

  it("skips files of another owner and folders without a usable trash",()=>{
    const{root,check}=fixture();
    expect(check({}, {uid:(process.getuid?.()??0)+1})).toBe("different-owner");
    fs.mkdirSync(path.join(root,"real"));fs.symlinkSync(path.join(root,"real"),path.join(root,"trash-link"));
    expect(check({}, {trashRoot:path.join(root,"trash-link")})).toBe("trash-unsafe");
    expect(check({}, {trashRoot:"/proc/trash"})).toMatch(/no-trash-on-device/);
    expect(check({}, {budgetMs:-1})).toBe("time-limit");
  });

  it.skipIf(process.platform!=="linux")("skips a folder with an open file or a process working in it",async()=>{
    const{root,target,check}=fixture();
    for(const options of[{cwd:target,script:"process.stdout.write('ready');setTimeout(()=>{},20000)"},{cwd:"/",script:`require('fs').openSync(${JSON.stringify(path.join(target,"note.txt"))});process.stdout.write('ready');setTimeout(()=>{},20000)`}]){
      const child=spawn(process.execPath,["-e",options.script],{cwd:options.cwd,stdio:["ignore","pipe","ignore"]});
      try{await new Promise(resolve=>child.stdout.once("data",resolve));fs.symlinkSync(`/proc/${child.pid}`,path.join(root,"proc",String(child.pid)));expect(check()).toBe("open");}
      finally{const gone=new Promise(resolve=>child.once("close",resolve));child.kill("SIGKILL");await gone;}
    }
    expect(check()).toBe("trash");
  });

  it.skipIf(process.platform!=="linux"||process.getuid?.()===0)("skips everything when one of our own processes cannot be inspected",()=>{
    const{root,check}=fixture(),hidden=path.join(root,"proc/1/fd");
    fs.mkdirSync(hidden,{recursive:true});fs.chmodSync(hidden,0);
    try{expect(check()).toBe("open-files-unverified");}finally{fs.chmodSync(hidden,0o700);}
  });

  it("runs one check at a time and takes over the lock of a dead process",()=>{
    const{request}=fixture();
    fs.writeFileSync(request.lockFile,JSON.stringify({pid:process.pid}));
    expect(runCleaner(request)).toMatchObject({skipped:"locked",decisions:[]});
    fs.writeFileSync(request.lockFile,JSON.stringify({pid:2**30}));
    expect(runCleaner(request)).toMatchObject({skipped:null});
  });

  it("keeps worktrees with any work that is not on a remote",()=>{
    const{root,target,request,item}=fixture("worktree"),main=path.join(root,"main"),remote=path.join(root,"remote.git");
    fs.rmSync(target,{recursive:true});fs.mkdirSync(main);git(root,"init","--bare",remote);git(main,"init");
    fs.writeFileSync(path.join(main,".gitignore"),"node_modules/\nsecret.env\n");git(main,"add",".");git(main,"commit","-m","first");
    git(main,"worktree","add","-b","side",target);
    const stat=fs.lstatSync(target),entry={...item,inodeId:String(stat.ino),deviceId:String(stat.dev)};
    const check=()=>{const result=inspectItem(entry,request);return result.reason??result.action;};
    expect(check()).toBe("git-unpushed");
    git(main,"remote","add","origin",remote);git(main,"push","origin","side");
    expect(check()).toBe("trash");
    fs.mkdirSync(path.join(target,"node_modules"));fs.writeFileSync(path.join(target,"node_modules/a.js"),"");
    expect(check()).toBe("trash");
    fs.writeFileSync(path.join(target,"secret.env"),"x");expect(check()).toBe("git-ignored-files");fs.rmSync(path.join(target,"secret.env"));
    fs.writeFileSync(path.join(target,"new.txt"),"x");expect(check()).toBe("git-uncommitted");
    git(target,"add","new.txt");expect(check()).toBe("git-uncommitted");
    git(target,"commit","-m","second");expect(check()).toBe("git-unpushed");
    git(target,"push","origin","side");expect(check()).toBe("trash");
    git(main,"worktree","lock",target);expect(check()).toBe("git-locked");git(main,"worktree","unlock",target);
    const gitDir=git(target,"rev-parse","--absolute-git-dir").trim();
    fs.writeFileSync(path.join(gitDir,"MERGE_HEAD"),"");expect(check()).toBe("git-operation-in-progress");fs.rmSync(path.join(gitDir,"MERGE_HEAD"));
    fs.rmSync(main,{recursive:true});expect(check()).toBe("git-unverified");
    expect(fs.existsSync(path.join(target,"new.txt"))).toBe(true);
  },60_000);

  it("applies the same git rules to clones inside a session folder",()=>{
    const{target,check}=fixture(),clone=path.join(target,"clone");
    fs.mkdirSync(clone);git(clone,"init");expect(check()).toBe("git-unverified");
    fs.writeFileSync(path.join(clone,"a"),"");expect(check()).toBe("git-uncommitted");
    git(clone,"add",".");git(clone,"commit","-m","local");expect(check()).toBe("git-unpushed");
    fs.rmSync(clone,{recursive:true});git(target,"init","--bare","bare");expect(check()).toBe("git-bare-repository");
  });

  it("runs as a separate process and appends the result to the report file",async()=>{
    const{root,item,target}=fixture(),command=[process.execPath,"--import","tsx",path.resolve("src/server/storage-cleaner.ts")];
    const expired={...item,expiresAt:new Date(Date.now()-DAY).toISOString(),workspaceId:"ws"},{usage,...row}=expired;
    const paths={dataRoot:root,appRoot:path.join(root,"app"),tempDir:path.join(root,"runtime/tmp"),runDir:path.join(root,"run"),logDir:path.join(root,"logs"),dataDir:path.join(root,"data"),snapshotDir:path.join(root,"snapshots"),codexHome:path.join(root,"codex")};
    const db={listExpiredManagedArtifacts:async()=>[row],managedArtifactUsage:async()=>[{id:row.id,...usage,lastActivityAt:new Date(Date.now()-5*DAY).toISOString()}],getSystemSetting:async()=>({value:{items:[]}})} as any;
    const ledger=new StorageLedger(db,{reconcile:async()=>({closed:2})} as any,paths,request=>runCleanerProcess({...request,procRoot:path.join(root,"proc"),now:Date.now()+10*DAY},{command}));
    expect(await ledger.cycle([],[])).toMatchObject({closed:2,wouldTrash:1,wouldDelete:0,skipped:0});
    const lines=fs.readFileSync(ledger.reportFile,"utf8").trim().split("\n").map(line=>JSON.parse(line));
    expect(lines).toHaveLength(1);
    expect(lines[0].decisions[0]).toMatchObject({path:target,action:"trash"});
    expect(fs.existsSync(target)).toBe(true);
    await expect(runCleanerProcess({mode:"apply"} as any,{command})).rejects.toThrow("exited");
  },60_000);
});

describe("existing temporary cleanup",()=>{
  it("still deletes old task folders but leaves new session folders alone",async()=>{
    const root=fs.realpathSync(fs.mkdtempSync(path.join(process.cwd(),".storage-cleaner-test-")));roots.push(root);
    const project=path.join(root,"project"),temp=path.join(root,"tmp");fs.mkdirSync(project);
    const session=sessionTempDirectory(temp,"ws","claude","thread"),task=taskTempDirectory(temp,"ws","claude","task");
    const old=new Date(Date.now()-10*DAY);
    for(const folder of[session,task]){fs.mkdirSync(folder,{recursive:true});fs.utimesSync(folder,old,old);}
    const manager=new RuntimeTempStorageManager({primaryRoot:temp,workhouseRoot:root});
    await manager.sweep([],[{id:"ws",displayName:"ws",canonicalPath:project,hostId:"local"}]);
    expect(fs.existsSync(task)).toBe(false);
    expect(fs.existsSync(session)).toBe(true);
  });
});
