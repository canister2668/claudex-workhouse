import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Runs as its own low-priority process so checking large folders never blocks
// the server. It only reports what a cleanup would do: this file contains no
// code that moves or deletes a ledger entry. The one file it writes and removes
// is its own lock.

export type CleanerItem={
  id:string;kind:string;path:string;realPath:string|null;deviceId:string|null;inodeId:string|null;
  status:string;expiresAt:string|null;pinned?:number|null;
  usage:{known:boolean;active:number;lastActivityAt:string|null;queuedMessages:number;reservations:number}|null;
};
export type CleanerRequest={
  mode:"report";lockFile:string;now:number;protectionMs:number;uid:number;budgetMs:number;
  /** Folders whose entries at exactly this depth may be cleaned. */
  roots:Array<{path:string;depth:number;kinds:string[]}>;
  /** Never touch these, anything inside them, or a folder that contains them. */
  denied:string[];
  /** Never touch these or a folder that contains them; storage folders may live inside. */
  protectedRoots:string[];
  trashRoot:string;
  /** Process list to check for open files; /proc unless a test supplies its own. */
  procRoot?:string;
  items:CleanerItem[];
};
export type CleanerDecision={
  id:string;kind:string;path:string;
  action:"trash"|"delete"|"skip";
  /** Why it was skipped, or null when the action would be carried out. */
  reason:string|null;
  sizeBytes:number;fileCount:number;trashPath:string|null;
  /** Rebuildable folders inside an entry that goes to the trash. */
  rebuildable:Array<{name:string;sizeBytes:number}>;
  /** Other users' processes whose open files cannot be read from this account. */
  uncheckedProcesses:number;
};
export type CleanerReport={mode:"report";startedAt:string;finishedAt:string;skipped:"locked"|null;decisions:CleanerDecision[]};

const MAX_ENTRIES=500_000;
const PAUSE_EVERY=200;
// Only names that a package manager or tool recreates by itself. Anything else goes to the trash.
const REBUILDABLE=new Set(["node_modules",".pnpm-store","__pycache__",".pytest_cache",".mypy_cache",".ruff_cache",".turbo",".parcel-cache",".vite"]);

const inside=(parent:string,target:string)=>{
  const relative=path.relative(parent,target);
  return relative===""||(relative!==".."&&!relative.startsWith(`..${path.sep}`)&&!path.isAbsolute(relative));
};
const allocatedBytes=(stat:fs.Stats)=>Number.isFinite(stat.blocks)?Number(stat.blocks)*512:Number(stat.size);
const pause=()=>{Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,2);};
class Skip extends Error{}

function existingReal(target:string){
  let current=path.resolve(target);
  for(;;){
    try{return path.join(fs.realpathSync(current),path.relative(current,path.resolve(target)));}
    catch{const parent=path.dirname(current);if(parent===current)return path.resolve(target);current=parent;}
  }
}

function checkLocation(item:CleanerItem,request:CleanerRequest){
  const target=item.path;
  if(!path.isAbsolute(target)||path.resolve(target)!==target)throw new Skip("path-invalid");
  const root=request.roots.find(entry=>entry.kinds.includes(item.kind)&&inside(entry.path,target)&&path.relative(entry.path,target).split(path.sep).filter(Boolean).length===entry.depth);
  if(!root)throw new Skip("outside-storage");
  let stat:fs.Stats,real:string;
  try{stat=fs.lstatSync(target);real=fs.realpathSync(target);}
  catch(error){throw new Skip((error as NodeJS.ErrnoException).code==="ENOENT"?"missing":"unreadable");}
  if(stat.isSymbolicLink()||real!==target)throw new Skip("symlink");
  if(!stat.isDirectory())throw new Skip("not-a-directory");
  for(const denied of request.denied.map(existingReal))if(inside(denied,real)||inside(real,denied))throw new Skip("denied-path");
  for(const kept of request.protectedRoots.map(existingReal))if(inside(real,kept))throw new Skip("denied-path");
  if(!item.realPath||!item.deviceId||!item.inodeId)throw new Skip("identity-unknown");
  if(item.status!=="present"||item.realPath!==real||item.deviceId!==String(stat.dev)||item.inodeId!==String(stat.ino))throw new Skip("identity-changed");
  return stat;
}

function checkUsage(item:CleanerItem,request:CleanerRequest){
  if(item.pinned)throw new Skip("pinned");
  const expiry=Date.parse(item.expiresAt??"");
  if(!Number.isFinite(expiry)||expiry>request.now)throw new Skip("not-expired");
  const usage=item.usage,last=Date.parse(usage?.lastActivityAt??"");
  if(!usage||!usage.known||!Number.isFinite(last))throw new Skip("usage-unknown");
  if(usage.active)throw new Skip("session-active");
  if(usage.queuedMessages)throw new Skip("message-queued");
  if(usage.reservations)throw new Skip("reservation-pending");
  if(request.now-last<request.protectionMs)throw new Skip("protected-period");
}

function inspectTree(target:string,rootStat:fs.Stats,request:CleanerRequest,deadline:number){
  const top=new Map<string,number>(),repositories:string[]=[];
  let sizeBytes=0,fileCount=0,newest=0,plainTop=false;
  const visit=(current:string,topName:string|null)=>{
    let stat:fs.Stats;
    try{stat=fs.lstatSync(current);}catch{throw new Skip("changed-while-checking");}
    fileCount+=1;
    if(fileCount>MAX_ENTRIES)throw new Skip("too-many-files");
    if(fileCount%PAUSE_EVERY===0){pause();if(Date.now()>deadline)throw new Skip("time-limit");}
    if(stat.uid!==request.uid)throw new Skip("different-owner");
    if(stat.dev!==rootStat.dev)throw new Skip("cross-device");
    const bytes=allocatedBytes(stat);
    sizeBytes+=bytes;
    newest=Math.max(newest,stat.mtimeMs,stat.ctimeMs);
    if(topName!==null)top.set(topName,(top.get(topName)??0)+bytes);
    if(!stat.isDirectory()){
      if(topName!==null&&path.dirname(current)===target)plainTop=true;
      return;
    }
    let names:string[];
    try{names=fs.readdirSync(current);}catch{throw new Skip("unreadable");}
    // A bare repository has no .git entry but can hold commits that exist nowhere else.
    if(names.includes(".git"))repositories.push(current);
    else if(names.includes("HEAD")&&names.includes("objects")&&names.includes("refs")&&path.basename(current)!==".git")throw new Skip("git-bare-repository");
    for(const name of names)visit(path.join(current,name),topName??name);
  };
  visit(target,null);
  if(request.now-newest<request.protectionMs)throw new Skip("recently-changed");
  const rebuildable=[...top].filter(([name])=>REBUILDABLE.has(name)&&fs.lstatSync(path.join(target,name)).isDirectory()).map(([name,bytes])=>({name,sizeBytes:bytes}));
  return{sizeBytes,fileCount,repositories,rebuildable,onlyRebuildable:top.size>0&&!plainTop&&rebuildable.length===top.size};
}

function git(directory:string,args:string[],deadline:number){
  const result=spawnSync("git",["-c","core.fsmonitor=false","-c","core.hooksPath=/dev/null",...args],{
    cwd:directory,encoding:"utf8",windowsHide:true,maxBuffer:32*1024*1024,timeout:Math.max(1_000,Math.min(60_000,deadline-Date.now())),
    env:{PATH:process.env.PATH,HOME:process.env.HOME,LC_ALL:"C",GIT_OPTIONAL_LOCKS:"0",GIT_TERMINAL_PROMPT:"0"}
  });
  if(result.error||result.status!==0)throw new Skip("git-unverified");
  return result.stdout;
}

/** Keeps any checkout holding work that exists nowhere else. */
export function checkRepository(directory:string,deadline=Date.now()+60_000){
  if(fs.realpathSync(git(directory,["rev-parse","--show-toplevel"],deadline).trim())!==fs.realpathSync(directory))throw new Skip("git-unverified");
  const gitDir=git(directory,["rev-parse","--absolute-git-dir"],deadline).trim();
  const linked=fs.lstatSync(path.join(directory,".git")).isFile();
  if(fs.existsSync(path.join(gitDir,"locked")))throw new Skip("git-locked");
  for(const name of["MERGE_HEAD","CHERRY_PICK_HEAD","REVERT_HEAD","BISECT_LOG","rebase-merge","rebase-apply"])if(fs.existsSync(path.join(gitDir,name)))throw new Skip("git-operation-in-progress");
  if(!linked&&fs.existsSync(path.join(gitDir,"worktrees"))&&fs.readdirSync(path.join(gitDir,"worktrees")).length)throw new Skip("git-has-worktrees");
  for(const entry of git(directory,["status","--porcelain=v1","-z","--untracked-files=normal","--ignored=traditional"],deadline).split("\0").filter(Boolean)){
    if(!entry.startsWith("!! "))throw new Skip("git-uncommitted");
    if(!REBUILDABLE.has(path.basename(entry.slice(3).replace(/\/$/,""))))throw new Skip("git-ignored-files");
  }
  // A linked worktree leaves its branches and stash in the main repository; a clone takes them along.
  if(!linked&&git(directory,["for-each-ref","refs/stash"],deadline).trim())throw new Skip("git-stash");
  if(git(directory,["rev-list","--max-count=1",...(linked?["HEAD"]:["HEAD","--branches","--tags"]),"--not","--remotes"],deadline).trim())throw new Skip("git-unpushed");
}

/** Counts other users' processes it cannot look into, so the report does not overstate the check. */
export function checkOpenFiles(target:string,uid:number,procRoot="/proc"){
  if(process.platform!=="linux")throw new Skip("open-files-unverified");
  let names:string[];
  try{names=fs.readdirSync(procRoot).filter(name=>/^\d+$/.test(name));}catch{throw new Skip("open-files-unverified");}
  let unchecked=0;
  for(const name of names){
    if(Number(name)===process.pid)continue;
    const base=path.join(procRoot,name);
    let owner:number;
    try{owner=fs.statSync(base).uid;}catch{continue;}
    const links:string[]=[];
    try{
      for(const descriptor of fs.readdirSync(path.join(base,"fd")))try{links.push(fs.readlinkSync(path.join(base,"fd",descriptor)));}catch{/* closed meanwhile */}
      for(const link of["cwd","exe"])try{links.push(fs.readlinkSync(path.join(base,link)));}catch{/* no such link */}
      for(const line of fs.readFileSync(path.join(base,"maps"),"utf8").split("\n")){const start=line.indexOf("/");if(start>=0)links.push(line.slice(start));}
    }catch(error){
      if((error as NodeJS.ErrnoException).code==="ENOENT"||(error as NodeJS.ErrnoException).code==="ESRCH")continue;
      if(owner===uid)throw new Skip("open-files-unverified");
      // Kernel threads have no command line and hold no files.
      try{if(fs.readFileSync(path.join(base,"cmdline")).length)unchecked+=1;}catch{/* exited */}
      continue;
    }
    if(links.some(link=>path.isAbsolute(link)&&inside(target,link.replace(/ \(deleted\)$/,""))))throw new Skip("open");
  }
  return unchecked;
}

function trashDestination(item:CleanerItem,rootStat:fs.Stats,trashRoot:string){
  let current=path.resolve(trashRoot);
  for(;;){
    try{
      const stat=fs.lstatSync(current);
      if(!stat.isDirectory()||fs.realpathSync(current)!==current)throw new Skip("trash-unsafe");
      // Renaming across devices fails, so each device needs its own trash.
      if(stat.dev!==rootStat.dev)throw new Skip("no-trash-on-device");
      return path.join(trashRoot,item.id);
    }catch(error){
      if(error instanceof Skip||(error as NodeJS.ErrnoException).code!=="ENOENT")throw error instanceof Skip?error:new Skip("trash-unsafe");
      current=path.dirname(current);
    }
  }
}

export function inspectItem(item:CleanerItem,request:CleanerRequest,deadline=Date.now()+request.budgetMs):CleanerDecision{
  const decision:CleanerDecision={id:item.id,kind:item.kind,path:item.path,action:"skip",reason:null,sizeBytes:0,fileCount:0,trashPath:null,rebuildable:[],uncheckedProcesses:0};
  try{
    if(Date.now()>deadline)throw new Skip("time-limit");
    const stat=checkLocation(item,request);
    checkUsage(item,request);
    const tree=inspectTree(item.path,stat,request,deadline);
    decision.sizeBytes=tree.sizeBytes;decision.fileCount=tree.fileCount;
    if(item.kind==="worktree"&&!tree.repositories.includes(item.path))throw new Skip("git-unverified");
    for(const repository of tree.repositories)checkRepository(repository,deadline);
    decision.uncheckedProcesses=checkOpenFiles(item.path,request.uid,request.procRoot);
    if(tree.onlyRebuildable)decision.action="delete";
    else{
      decision.trashPath=trashDestination(item,stat,request.trashRoot);
      decision.rebuildable=tree.rebuildable;
      decision.action="trash";
    }
  }catch(error){
    decision.action="skip";
    decision.reason=error instanceof Skip?error.message:"check-failed";
  }
  return decision;
}

function processAlive(pid:unknown){
  if(!Number.isSafeInteger(pid)||Number(pid)<=0)return false;
  try{process.kill(Number(pid),0);return true;}catch(error){return(error as NodeJS.ErrnoException).code==="EPERM";}
}

function acquireLock(lockFile:string){
  for(let attempt=0;attempt<2;attempt++){
    try{
      fs.writeFileSync(lockFile,JSON.stringify({pid:process.pid,createdAt:new Date().toISOString()}),{flag:"wx",mode:0o600});
      return()=>{try{fs.unlinkSync(lockFile);}catch{/* already gone */}};
    }catch(error){
      if((error as NodeJS.ErrnoException).code!=="EEXIST")throw error;
      let pid:unknown=null;
      try{pid=JSON.parse(fs.readFileSync(lockFile,"utf8")).pid;}catch{/* unreadable lock belongs to a crashed run */}
      if(attempt||processAlive(pid)||!fs.lstatSync(lockFile).isFile())return null;
      fs.unlinkSync(lockFile);
    }
  }
  return null;
}

export function runCleaner(request:CleanerRequest):CleanerReport{
  if(request.mode!=="report")throw new Error("Only report mode is implemented.");
  const startedAt=new Date().toISOString(),release=acquireLock(request.lockFile);
  if(!release)return{mode:"report",startedAt,finishedAt:new Date().toISOString(),skipped:"locked",decisions:[]};
  try{
    const deadline=Date.now()+request.budgetMs;
    const decisions=request.items.slice(0,50).map(item=>inspectItem(item,request,deadline));
    return{mode:"report",startedAt,finishedAt:new Date().toISOString(),skipped:null,decisions};
  }finally{release();}
}

/**
 * True when this file was started as its own child process. A packaged Worker is
 * bundled into one file, where every module sees the path of the bundle as its
 * own, so the path alone would also match an ordinary Worker command.
 */
export function startedAsChild(moduleUrl:string,flag:string):boolean{
  return process.argv[2]===flag&&Boolean(process.argv[1])&&fs.existsSync(process.argv[1]!)&&fs.realpathSync(process.argv[1]!)===fs.realpathSync(fileURLToPath(moduleUrl));
}

export const STORAGE_CLEANER_FLAG="--storage-cleaner-child";
if(startedAsChild(import.meta.url,STORAGE_CLEANER_FLAG)){
  try{os.setPriority(0,19);}catch{/* keep the normal priority */}
  process.stdout.write(JSON.stringify(runCleaner(JSON.parse(fs.readFileSync(0,"utf8")) as CleanerRequest)));
}
