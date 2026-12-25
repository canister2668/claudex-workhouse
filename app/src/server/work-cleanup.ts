import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WORK_CONTAINER } from "./leftover-names.js";
import { checkOpenFiles, inspectItem, startedAsChild, type CleanerDecision, type CleanerItem, type CleanerRequest } from "./storage-cleaner.js";
import { keptVersions, listWorkEntries, releaseRoot, scanExistingFiles, workRoot, type ExistingFiles, type WorkEntry } from "./work-folders.js";

// Checks the work and release folders of one workspace on the machine that has
// them. Every judgement comes from the storage ledger's checker; this file adds
// the rule for versions and the only code that removes a folder. Removal needs
// mode "clean", which the server sends only after the owner turned it on.

export const WORK_RETENTION_MS=7*24*60*60_000;
const BATCH=50;
const BUDGET_MS=60_000;
export type WorkCheckMode="report"|"clean";
export type WorkDecision=CleanerDecision&{removed:boolean};
export type WorkListing={available:boolean;entries:WorkEntry[];existing:ExistingFiles|null};

export function workRequest(workspace:string,items:CleanerItem[],now=Date.now()):CleanerRequest{
  return{
    mode:"report",lockFile:"",now,protectionMs:WORK_RETENTION_MS,uid:process.getuid?.()??-1,budgetMs:BUDGET_MS,
    roots:[{path:workRoot(workspace),depth:1,kinds:["work"]},{path:releaseRoot(workspace),depth:2,kinds:["release"]}],
    denied:[path.join(workspace,".git")],protectedRoots:[workspace,os.homedir()],trashRoot:path.join(workspace,WORK_CONTAINER,"trash"),items
  };
}

/** A folder mounted inside would be emptied along with the entry, wherever it really lives. */
function mountInside(target:string,mountInfo:string){
  if(process.platform!=="linux")return false;
  const decode=(value:string)=>value.replace(/\\([0-7]{3})/g,(_match,code:string)=>String.fromCharCode(parseInt(code,8)));
  return fs.readFileSync(mountInfo,"utf8").split("\n").some(line=>{const point=line.split(" ")[4];return Boolean(point)&&(decode(point!)===target||decode(point!).startsWith(`${target}${path.sep}`));});
}

export function inspectWorkItem(item:CleanerItem,request:CleanerRequest,deadline=Date.now()+request.budgetMs,mountInfo="/proc/self/mountinfo"):CleanerDecision{
  const decision=inspectItem(item,request,deadline);
  if(decision.action==="skip")return decision;
  const skip=(reason:string):CleanerDecision=>({...decision,action:"skip",reason,trashPath:null});
  try{
    if(mountInside(item.path,mountInfo))return skip("mounted-inside");
    if(item.kind==="release"&&keptVersions(path.dirname(item.path)).has(path.basename(item.path)))return skip("kept-version");
  }catch{return skip("check-failed");}
  return decision;
}

/** Moves the folder aside first and looks at it again, so a late change or a swapped path is put back. */
export function removeWorkItem(item:CleanerItem,request:CleanerRequest):string|null{
  const trash=path.join(request.trashRoot,item.id);
  let moved=false;
  try{
    fs.mkdirSync(request.trashRoot,{recursive:true,mode:0o700});
    if(fs.realpathSync(request.trashRoot)!==request.trashRoot||fs.lstatSync(trash,{throwIfNoEntry:false}))return"trash-unsafe";
    fs.renameSync(item.path,trash);moved=true;
    const stat=fs.lstatSync(trash);
    if(!stat.isDirectory()||String(stat.dev)!==item.deviceId||String(stat.ino)!==item.inodeId)throw new Error("identity-changed");
    checkOpenFiles(trash,request.uid,request.procRoot);
    moved=false;
    // Removes links themselves and never what they point to.
    fs.rmSync(trash,{recursive:true});
    return null;
  }catch(error){
    if(moved&&!fs.lstatSync(item.path,{throwIfNoEntry:false}))try{fs.renameSync(trash,item.path);}catch{return"restore-failed";}
    return error instanceof Error&&/^[a-z-]+$/.test(error.message)?error.message:"remove-failed";
  }
}

export function checkWorkItems(request:CleanerRequest,mode:WorkCheckMode,mountInfo?:string):WorkDecision[]{
  const deadline=Date.now()+request.budgetMs;
  return request.items.slice(0,BATCH).map(item=>{
    const decision=inspectWorkItem(item,request,deadline,mountInfo);
    if(mode!=="clean"||decision.action==="skip")return{...decision,removed:false};
    const failed=removeWorkItem(item,request);
    return failed?{...decision,action:"skip" as const,reason:failed,removed:false}:{...decision,removed:true};
  });
}

const WORK_CHECK_FLAG="--work-folder-check-child";
type ChildInput={workspace:string;items:CleanerItem[];mode:WorkCheckMode};
/** The compiled file runs itself as a low-priority process, so a large folder never blocks the server. */
function runCheck(input:ChildInput,command=[process.execPath,fileURLToPath(import.meta.url)]):Promise<WorkDecision[]>{
  return new Promise((resolve,reject)=>{
    const child=spawn(command[0]!,[...command.slice(1),WORK_CHECK_FLAG],{stdio:["pipe","pipe","ignore"],windowsHide:true,env:{PATH:process.env.PATH,HOME:process.env.HOME}}),output:Buffer[]=[];
    const timer=setTimeout(()=>child.kill("SIGKILL"),BUDGET_MS+30_000);timer.unref?.();
    child.stdout.on("data",(chunk:Buffer)=>output.push(chunk));
    child.once("error",error=>{clearTimeout(timer);reject(error);});
    child.once("close",code=>{clearTimeout(timer);if(code!==0){reject(new Error(`Work folder check exited with ${code??"a signal"}.`));return;}try{resolve(JSON.parse(Buffer.concat(output).toString("utf8")));}catch(error){reject(error);}});
    child.stdin.on("error",()=>{/* reported through close */});
    child.stdin.end(JSON.stringify(input));
  });
}

/** The one entry point for the server and for a Worker; the caller resolves the workspace path itself. */
export async function workFoldersCommand(workspace:string,payload:any,command?:string[]):Promise<WorkListing|{decisions:WorkDecision[]}>{
  const real=fs.realpathSync(workspace);
  if(payload?.operation==="list")return{...listWorkEntries(real),existing:payload.existing===true?await scanExistingFiles(real):null};
  if(payload?.operation!=="check"||!Array.isArray(payload.items))throw new Error("Unsupported work folder operation.");
  const items=payload.items.slice(0,BATCH) as CleanerItem[];
  return{decisions:items.length?await runCheck({workspace:real,items,mode:payload.mode==="clean"?"clean":"report"},command):[]};
}

if(startedAsChild(import.meta.url,WORK_CHECK_FLAG)){
  try{os.setPriority(0,19);}catch{/* keep the normal priority */}
  const input=JSON.parse(fs.readFileSync(0,"utf8")) as ChildInput;
  // Inside a bundled Worker the command line or window would start next, so end here.
  process.stdout.write(JSON.stringify(checkWorkItems(workRequest(input.workspace,input.items),input.mode)),()=>process.exit(0));
  await new Promise(()=>{/* until the answer is written */});
}
