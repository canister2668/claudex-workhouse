import fs from "node:fs";
import path from "node:path";
import { runCommand } from "./process.js";
import { GIT_UNTRUSTED_CONFIG_ENV } from "./git-core.js";

/**
 * "Is this task still doing something?" for every local provider.
 *
 * The answer combines three independent clocks so a quiet provider stream is
 * not mistaken for a stuck task:
 * - providerEventAt: the newest event in the task's stream spool;
 * - outputAt: the worker's state file, which every local worker rewrites on
 *   each stdout/stderr line (including output that produces no stream event);
 * - workspaceChangeAt: the newest modification among the workspace's changed
 *   files (Git) or a bounded scan of the tree (non-Git).
 * The worker process identity (pid + start time + command marker) decides
 * whether a still-"running" task has actually lost its process.
 */

export type TaskActivitySources={providerEventAt:string|null;outputAt:string|null;workspaceChangeAt:string|null};
export type TaskActivitySnapshot={
  taskId:string;
  status:string;
  active:boolean;
  processAlive:boolean|null;
  abnormalExit:boolean;
  lastActivityAt:string|null;
  sources:TaskActivitySources;
  checkedAt:string;
};

const ACTIVE=new Set(["pending","queued","running","waiting","unknown"]);
export const isActiveTaskStatus=(status:string)=>ACTIVE.has(status);

const toIso=(ms:number|null|undefined)=>typeof ms==="number"&&Number.isFinite(ms)&&ms>0?new Date(ms).toISOString():null;
const parseMs=(value:unknown)=>{if(typeof value!=="string"||!value)return null;const ms=Date.parse(value);return Number.isFinite(ms)?ms:null;};

export function latestActivityAt(sources:TaskActivitySources){
  const values=[sources.providerEventAt,sources.outputAt,sources.workspaceChangeAt].map(parseMs).filter((value):value is number=>value!==null);
  return values.length?toIso(Math.max(...values)):null;
}

/**
 * true when the recorded worker still runs, false when the identity proves it
 * is gone, null when this host cannot tell (no identity recorded, non-Linux, or
 * a task that runs elsewhere).
 */
export function workerProcessAlive(task:{pid?:number|null;processStart?:string|null;commandMarker?:string|null;executionHostId?:string|null},procRoot="/proc"):boolean|null{
  if(task.executionHostId&&task.executionHostId!=="local")return null;
  if(!task.pid||!task.processStart)return null;
  if(!fs.existsSync(procRoot))return null;
  try{
    const stat=fs.readFileSync(path.join(procRoot,String(task.pid),"stat"),"utf8");
    // The command name (field 2) may contain spaces; fields after it are stable.
    const fields=stat.slice(stat.lastIndexOf(")")+2).split(" ");
    if(fields[19]!==task.processStart)return false;
    if(task.commandMarker){
      const command=fs.readFileSync(path.join(procRoot,String(task.pid),"cmdline"),"utf8").replaceAll("\0"," ");
      if(!command.includes(task.commandMarker))return false;
    }
    return true;
  }catch(error){
    const code=(error as NodeJS.ErrnoException).code;
    return code==="ENOENT"||code==="ESRCH"?false:null;
  }
}

export function workerStateFileMtime(dataDir:string,provider:string,taskId:string){
  try{return toIso(fs.statSync(path.join(dataDir,`${provider}-jobs`,`${taskId.replaceAll(":","_")}.json`)).mtimeMs);}catch{return null;}
}

const SKIP_DIRECTORIES=new Set([".git","node_modules",".svelte-kit",".next",".cache","dist","build","target","__pycache__",".venv","venv"]);
const SCAN_ENTRY_LIMIT=3000,SCAN_DEPTH_LIMIT=4,GIT_PATH_LIMIT=2000,WORKSPACE_CACHE_MS=10_000;
const workspaceCache=new Map<string,{at:number;value:Promise<number|null>}>();

const gitEnv=()=>({...process.env,...GIT_UNTRUSTED_CONFIG_ENV,GIT_OPTIONAL_LOCKS:"0",GIT_TERMINAL_PROMPT:"0"});
/**
 * Newest mtime among the changed files Git reports under `root`. Porcelain
 * paths are relative to the repository top level, not to `root`. undefined
 * means "Git cannot answer" (not a repository, an ignored directory, or no
 * changes), so the caller falls back to a bounded scan.
 */
async function gitChangedMtime(root:string){
  const top=await runCommand("git",["rev-parse","--show-toplevel"],{cwd:root,timeoutMs:3_000,outputLimit:64*1024,env:gitEnv()}).catch(()=>null);
  if(!top||top.exitCode!==0||!top.stdout.trim())return undefined;
  const repository=top.stdout.trim();
  const result=await runCommand("git",["-c","core.quotepath=off","status","--porcelain=v1","-z","--untracked-files=normal","--","."],{cwd:root,timeoutMs:5_000,outputLimit:2*1024*1024,env:gitEnv()}).catch(()=>null);
  if(!result||result.exitCode!==0)return undefined;
  const entries=result.stdout.split("\0");let latest:number|null=null,count=0;
  for(let index=0;index<entries.length&&count<GIT_PATH_LIMIT;index++){
    const entry=entries[index]!;if(entry.length<4)continue;
    const status=entry.slice(0,2),file=entry.slice(3);
    // Renames and copies are followed by their source path.
    if(status.includes("R")||status.includes("C"))index++;
    count++;
    try{const mtime=fs.statSync(path.join(repository,file)).mtimeMs;if(latest===null||mtime>latest)latest=mtime;}catch{/* deleted */}
  }
  return count?latest:undefined;
}

function scannedMtime(root:string){
  let latest:number|null=null,seen=0;
  const queue:Array<{dir:string;depth:number}>=[{dir:root,depth:0}];
  while(queue.length&&seen<SCAN_ENTRY_LIMIT){
    const {dir,depth}=queue.shift()!;
    let entries:fs.Dirent[];try{entries=fs.readdirSync(dir,{withFileTypes:true});}catch{continue;}
    for(const entry of entries){
      if(++seen>SCAN_ENTRY_LIMIT)break;
      const full=path.join(dir,entry.name);
      if(entry.isDirectory()){if(depth<SCAN_DEPTH_LIMIT&&!SKIP_DIRECTORIES.has(entry.name)&&!entry.name.startsWith("."))queue.push({dir:full,depth:depth+1});continue;}
      if(!entry.isFile())continue;
      try{const mtime=fs.statSync(full).mtimeMs;if(latest===null||mtime>latest)latest=mtime;}catch{}
    }
  }
  return latest;
}

/** Newest modification among files a task could have changed. Cached briefly per directory. */
export function workspaceChangeAt(root:string|null|undefined,now=Date.now()):Promise<string|null>{
  if(!root)return Promise.resolve(null);
  let resolved:string;try{resolved=fs.realpathSync(root);if(!fs.statSync(resolved).isDirectory())return Promise.resolve(null);}catch{return Promise.resolve(null);}
  const cached=workspaceCache.get(resolved);
  if(cached&&now-cached.at<WORKSPACE_CACHE_MS)return cached.value.then(toIso);
  const value=(async()=>{const fromGit=await gitChangedMtime(resolved);return fromGit===undefined?scannedMtime(resolved):fromGit;})().catch(()=>null);
  workspaceCache.set(resolved,{at:now,value});
  if(workspaceCache.size>64)workspaceCache.delete(workspaceCache.keys().next().value!);
  return value.then(toIso);
}

/**
 * An abnormal exit is a worker process that disappeared before it wrote a
 * terminal status. Providers mark that case with interruptionCause
 * "worker-process-lost" when they refresh; until a refresh has run, a task that
 * is still recorded as active while its process is gone is the same case. A
 * worker that ended on its own (completed or failed) writes its status first,
 * so refreshing settles it without a false alarm.
 */
export function abnormalWorkerExit(input:{processAlive:boolean|null;refreshedStatus:string;interruptionCause?:unknown}){
  if(input.interruptionCause==="worker-process-lost")return true;
  return input.processAlive===false&&isActiveTaskStatus(input.refreshedStatus);
}
