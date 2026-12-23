import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { gitStatus } from "../../src/server/git-core.js";
import { isCodeChange, leftoverInPlainFolder } from "../../src/server/leftover-names.js";
import type { CleanerItem, CleanerRequest } from "../../src/server/storage-cleaner.js";
import { checkWorkItems, removeWorkItem, workFoldersCommand, workRequest, type WorkListing } from "../../src/server/work-cleanup.js";
import { ensureWorkContainer, keptVersions, listWorkEntries, releaseRoot, scanExistingFiles, SOURCE_FILE, taskIdFromFolder, WORK_FOLDER_GUIDE, workFolderEnvironment, workFolderName, workRoot } from "../../src/server/work-folders.js";
import { promptWithWorkspaceInstructions } from "../../src/server/workspace-instructions.js";
import { writtenRequest } from "../../src/server/moved-prompt.js";

const DAY=24*60*60_000,roots:string[]=[],TASK="claude:11111111-2222-3333-4444-555555555555";
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
function workspace(){
  const root=fs.realpathSync(fs.mkdtempSync(path.join(process.cwd(),".work-folders-test-")));roots.push(root);
  const target=path.join(root,"workspace");fs.mkdirSync(target);fs.mkdirSync(path.join(root,"proc"));fs.writeFileSync(path.join(root,"mounts"),"");
  fs.writeFileSync(path.join(target,"main.ts"),"code");
  return{root,target,outside:path.join(root,"outside")};
}
const git=(cwd:string,...args:string[])=>execFileSync("git",["-c","user.name=t","-c","user.email=t@example.invalid","-c","init.defaultBranch=main",...args],{cwd,encoding:"utf8",stdio:["ignore","pipe","ignore"]});

function fixture(kind:"work"|"release"="work"){
  const base=workspace();ensureWorkContainer(base.target);
  const folder=kind==="work"?path.join(workRoot(base.target),workFolderName(TASK)!):path.join(releaseRoot(base.target),"app","1.0");
  fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,"note.txt"),"old");
  // A file's change time cannot be set to the past, so the clock moves forward.
  const now=Date.now()+20*DAY,stat=fs.lstatSync(folder);
  const item:CleanerItem={id:"b".repeat(64),kind,path:folder,realPath:folder,deviceId:String(stat.dev),inodeId:String(stat.ino),status:"present",expiresAt:new Date(now-DAY).toISOString(),pinned:null,
    usage:{known:true,active:0,lastActivityAt:new Date(now-8*DAY).toISOString(),queuedMessages:0,reservations:0}};
  const request:CleanerRequest={...workRequest(base.target,[item],now),procRoot:path.join(base.root,"proc")},mounts=path.join(base.root,"mounts");
  const run=(change:Partial<CleanerItem>={},mode:"report"|"clean"="clean")=>checkWorkItems({...request,items:[{...item,...change}]},mode,mounts)[0]!;
  return{...base,folder,item,request,now,mounts,run};
}

describe("work folders",()=>{
  it("stay out of Git without changing a tracked file or anything in .git",async()=>{
    const{target}=workspace();git(target,"init");git(target,"add",".");git(target,"commit","-m","one");
    const exclude=fs.readFileSync(path.join(target,".git/info/exclude"),"utf8");
    const env=workFolderEnvironment({workspace:target,taskId:TASK,permissionProfile:":workspace"});
    fs.mkdirSync(env.CLAUDEX_WORKHOUSE_WORK_DIR!,{recursive:true});fs.writeFileSync(path.join(env.CLAUDEX_WORKHOUSE_WORK_DIR!,"dump.bak"),"x");
    expect(git(target,"status","--porcelain","--untracked-files=all")).toBe("");
    expect(await gitStatus(target)).toMatchObject({dirty:false,changedTotal:0});
    expect(fs.readFileSync(path.join(target,".git/info/exclude"),"utf8")).toBe(exclude);
    // A linked worktree gets its own folders and ignores them too.
    const linked=path.join(path.dirname(target),"linked");git(target,"worktree","add",linked);ensureWorkContainer(linked);
    expect(git(linked,"status","--porcelain","--untracked-files=all")).toBe("");
  });

  it("work in a plain folder and stay ignored when it becomes a repository",()=>{
    const{target}=workspace();
    expect(ensureWorkContainer(target)).toBe(path.join(target,".workhouse"));
    expect(ensureWorkContainer(target)).toBe(path.join(target,".workhouse"));
    git(target,"init");
    expect(git(target,"status","--porcelain","--untracked-files=all").trim()).toBe("?? main.ts");
  });

  it("are not made for reading tasks, empty workspaces, links or a folder that belongs to someone else",()=>{
    const{target,outside,root}=workspace(),base={workspace:target,taskId:TASK};
    for(const input of[{permissionProfile:":read-only"},{permissionProfile:null},{permissionProfile:":workspace",workMode:"plan"},{permissionProfile:":workspace",runtimeProfile:"conversation"},{permissionProfile:":workspace",taskId:"claude:../x"}])expect(workFolderEnvironment({...base,...input})).toEqual({});
    expect(fs.existsSync(path.join(target,".workhouse"))).toBe(false);
    const empty=path.join(root,"empty");fs.mkdirSync(empty);expect(ensureWorkContainer(empty)).toBeNull();expect(fs.readdirSync(empty)).toEqual([]);
    fs.mkdirSync(outside);fs.symlinkSync(outside,path.join(target,".workhouse"));
    expect(ensureWorkContainer(target)).toBeNull();expect(fs.readdirSync(outside)).toEqual([]);
    fs.unlinkSync(path.join(target,".workhouse"));fs.mkdirSync(path.join(target,".workhouse"));fs.writeFileSync(path.join(target,".workhouse/own.txt"),"");
    expect(ensureWorkContainer(target)).toBeNull();
  });

  it("name the task in a way that can be looked up again",()=>{
    for(const id of[TASK,"codex:deck:11111111-2222-3333-4444-555555555555","claude:remote:11111111-2222-3333-4444-555555555555"])expect(taskIdFromFolder(workFolderName(id)!)).toBe(id);
    expect(workFolderName("claude:a_b")).toBeNull();expect(taskIdFromFolder("../x")).toBeNull();
  });

  it("are explained once, in front of the request the screen shows",()=>{
    const wrapped=promptWithWorkspaceInstructions("fix it",null,{workFolders:true});
    expect(wrapped).toContain(WORK_FOLDER_GUIDE);expect(writtenRequest(wrapped)).toBe("fix it");
    expect(writtenRequest(promptWithWorkspaceInstructions("fix it",null,{workFolders:true,characterDirective:"calm"}))).toBe("fix it");
    expect(promptWithWorkspaceInstructions("fix it",null,{workFolders:true,referenceOnly:true})).toBe("fix it");
  });

  it("tell code from archives, backups and logs by the file, not by the folder",()=>{
    expect(["src/backup/index.ts","logs/view.ts","a.apk","b.bak","c.log.1","d.tar.gz",".workhouse/work/x.ts"].map(isCodeChange)).toEqual([true,true,false,false,false,false,false]);
    expect(leftoverInPlainFolder("backup/save.ts")).toBe("backup");
  });
});

describe("work folder cleanup",()=>{
  it("only reports unless it was turned on",()=>{
    const{folder,run}=fixture();
    expect(run({},"report")).toMatchObject({action:"trash",removed:false,fileCount:2});
    expect(fs.readFileSync(path.join(folder,"note.txt"),"utf8")).toBe("old");
    expect(run()).toMatchObject({removed:true});
    expect(fs.existsSync(folder)).toBe(false);
  });

  it("keeps folders of running, waiting, recent and unknown tasks",()=>{
    const{folder,run,item,now}=fixture(),usage=item.usage!;
    const cases:Array<[Partial<CleanerItem>,string]>=[
      [{usage:{...usage,active:1}},"session-active"],[{usage:{...usage,queuedMessages:1}},"message-queued"],[{usage:{...usage,reservations:1}},"reservation-pending"],
      [{usage:null},"usage-unknown"],[{usage:{...usage,known:false}},"usage-unknown"],[{pinned:1},"pinned"],[{expiresAt:null},"not-expired"],[{expiresAt:new Date(now+1).toISOString()},"not-expired"],
      [{usage:{...usage,lastActivityAt:new Date(now-7*DAY+60_000).toISOString()}},"protected-period"]
    ];
    for(const[change,reason]of cases)expect(run(change)).toMatchObject({action:"skip",reason,removed:false});
    expect(fs.existsSync(folder)).toBe(true);
  });

  it("keeps a folder with a file changed in the last seven days or still open",()=>{
    const recent=fixture(),request={...recent.request,now:Date.now()+6*DAY};
    expect(checkWorkItems({...request,items:[{...recent.item,expiresAt:new Date(0).toISOString(),usage:{...recent.item.usage!,lastActivityAt:new Date(0).toISOString()}}]},"clean",recent.mounts)[0]).toMatchObject({reason:"recently-changed",removed:false});
    const{root,folder,run}=fixture(),proc=path.join(root,"proc/4242");
    fs.mkdirSync(path.join(proc,"fd"),{recursive:true});fs.writeFileSync(path.join(proc,"maps"),"");fs.symlinkSync(path.join(folder,"note.txt"),path.join(proc,"fd/3"));
    expect(run()).toMatchObject({reason:"open",removed:false});
  });

  it("never touches files outside its two folders",()=>{
    const{target,root,run}=fixture(),stat=fs.lstatSync(target);
    fs.mkdirSync(path.join(target,"src"));
    for(const other of[target,path.join(target,"src"),path.join(target,".workhouse"),workRoot(target),releaseRoot(target),root,path.join(workRoot(target),"..","..","src"),`${workRoot(target)}/${workFolderName(TASK)}/note.txt`])
      expect(run({path:other,realPath:other,deviceId:String(stat.dev),inodeId:String(stat.ino)})).toMatchObject({action:"skip",removed:false});
    expect(fs.existsSync(path.join(target,"main.ts"))).toBe(true);
  });

  it("does not follow a link that replaced a folder, at any level",()=>{
    const entry=fixture();fs.mkdirSync(entry.outside);fs.writeFileSync(path.join(entry.outside,"keep.txt"),"keep");
    fs.rmSync(entry.folder,{recursive:true});fs.symlinkSync(entry.outside,entry.folder);
    expect(entry.run()).toMatchObject({reason:"symlink",removed:false});
    const parent=fixture(),real=path.join(parent.root,"moved");
    fs.renameSync(workRoot(parent.target),real);fs.symlinkSync(real,workRoot(parent.target));
    expect(parent.run()).toMatchObject({reason:"symlink",removed:false});
    expect(fs.readdirSync(real)).toHaveLength(1);
    expect(listWorkEntries(parent.target)).toEqual({available:false,entries:[]});
    expect(fs.readFileSync(path.join(entry.outside,"keep.txt"),"utf8")).toBe("keep");
  });

  it("removes links inside a folder but not what they point to",()=>{
    const{folder,outside,run,target}=fixture();
    fs.mkdirSync(outside);fs.writeFileSync(path.join(outside,"keep.txt"),"keep");
    fs.symlinkSync(outside,path.join(folder,"link"));fs.symlinkSync(path.join(target,"main.ts"),path.join(folder,"code"));
    expect(run()).toMatchObject({removed:true});
    expect(fs.readFileSync(path.join(outside,"keep.txt"),"utf8")).toBe("keep");expect(fs.readFileSync(path.join(target,"main.ts"),"utf8")).toBe("code");
  });

  it("keeps a replaced folder, a mounted folder and a repository with unsaved work",()=>{
    const replaced=fixture();fs.renameSync(replaced.folder,`${replaced.folder}-old`);fs.mkdirSync(replaced.folder);
    expect(replaced.run()).toMatchObject({reason:"identity-changed",removed:false});
    if(process.platform==="linux"){
      const mounted=fixture();fs.mkdirSync(path.join(mounted.folder,"disk"));fs.writeFileSync(mounted.mounts,`1 2 0:1 / ${path.join(mounted.folder,"disk")} rw - ext4 /dev/x rw\n`);
      expect(mounted.run()).toMatchObject({reason:"mounted-inside",removed:false});
    }
    const repository=fixture(),clone=path.join(repository.folder,"repo");fs.mkdirSync(clone);git(clone,"init");fs.writeFileSync(path.join(clone,"a"),"");
    expect(repository.run()).toMatchObject({reason:"git-uncommitted",removed:false});
  });

  it("puts a folder back when it changed between the check and the removal",()=>{
    const{folder,item,request,target}=fixture();
    expect(removeWorkItem({...item,inodeId:"1"},request)).toBe("identity-changed");
    expect(fs.readFileSync(path.join(folder,"note.txt"),"utf8")).toBe("old");
    const outside=path.join(path.dirname(target),"trash");fs.mkdirSync(outside);
    fs.rmSync(request.trashRoot,{recursive:true,force:true});fs.symlinkSync(outside,request.trashRoot);
    expect(removeWorkItem(item,request)).toBe("trash-unsafe");
    expect(fs.existsSync(folder)).toBe(true);
  });

  it("always keeps the current and the previous version",async()=>{
    const{target,folder,run}=fixture("release"),product=path.dirname(folder),later=()=>new Promise(resolve=>setTimeout(resolve,25));
    expect(run()).toMatchObject({reason:"kept-version"});
    // A failed build is not a version, so it does not push a real one out.
    for(const name of["1.1","1.2"]){await later();fs.mkdirSync(path.join(product,name));fs.writeFileSync(path.join(product,name,SOURCE_FILE),"x");}
    expect(run()).toMatchObject({reason:"kept-version"});
    fs.writeFileSync(path.join(product,"1.1/app.apk"),"1");expect(run()).toMatchObject({reason:"kept-version"});
    await later();fs.writeFileSync(path.join(product,"1.2/app.apk"),"2");
    const past=new Date(Date.now()-60_000);fs.utimesSync(folder,past,past);
    expect(keptVersions(product)).toEqual(new Set(["1.1","1.2"]));
    // An old version that was touched again stays, and so do the two newest ones.
    const future=new Date(Date.now()+60_000);fs.utimesSync(folder,future,future);
    expect(keptVersions(product)).toEqual(new Set(["1.0","1.1","1.2"]));
    fs.utimesSync(folder,past,past);
    expect(run()).toMatchObject({removed:true});
    expect(fs.readdirSync(path.join(releaseRoot(target),"app")).sort()).toEqual(["1.1","1.2"]);
  });

  it("runs as its own process and ignores an unknown mode",async()=>{
    const{target,item}=fixture(),command=[process.execPath,"--import","tsx",path.resolve("src/server/work-cleanup.ts")];
    const result=await workFoldersCommand(target,{operation:"check",mode:"force",items:[item]},command) as any;
    expect(result.decisions).toMatchObject([{id:item.id,action:"skip",removed:false}]);
    await expect(workFoldersCommand(target,{operation:"delete"})).rejects.toThrow("Unsupported");
  },20_000);
});

describe("files that were already there",()=>{
  it("lists uncommitted files with sizes and changes nothing",async()=>{
    const{target}=workspace();git(target,"init");git(target,"add",".");git(target,"commit","-m","one");ensureWorkContainer(target);
    fs.mkdirSync(path.join(target,"dist/old"),{recursive:true});fs.writeFileSync(path.join(target,"dist/old/a.apk"),"x".repeat(9000));fs.writeFileSync(path.join(target,"dist/old/b.apk"),"x");fs.writeFileSync(path.join(target,"notes.txt"),"x");
    const found=await scanExistingFiles(target);
    expect(found).toMatchObject({basis:"git",files:3,partial:false});
    expect(found.groups.map(group=>[group.path,group.files])).toEqual([["dist/old/",2],["notes.txt",1]]);
    expect(fs.readdirSync(path.join(target,"dist/old"))).toEqual(["a.apk","b.apk"]);
    expect(await scanExistingFiles(target,{files:0})).toMatchObject({partial:true,files:0});
  });

  it("finds leftovers by name in a plain folder and does not follow links",async()=>{
    const{target,outside}=workspace();
    fs.mkdirSync(outside);fs.writeFileSync(path.join(outside,"far.apk"),"x");fs.symlinkSync(outside,path.join(target,"link"));
    fs.mkdirSync(path.join(target,"backup"));fs.writeFileSync(path.join(target,"backup/plan.txt"),"x");fs.writeFileSync(path.join(target,"build.log"),"x");
    const listing=await workFoldersCommand(target,{operation:"list",existing:true}) as WorkListing;
    expect(listing.existing).toMatchObject({basis:"names",files:2});
    expect(listing.available).toBe(false);
  });
});
