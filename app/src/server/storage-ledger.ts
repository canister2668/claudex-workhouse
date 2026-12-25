import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ARTIFACT_PROTECTION_MS, type ArtifactRegistry } from "./artifact-registry.js";
import type { DeckDatabase } from "./db/client.js";
import { MANAGED_SCHEDULE_SETTING_KEY } from "./managed-provider-schedule.js";
import { STORAGE_CLEANER_FLAG, type CleanerItem, type CleanerReport, type CleanerRequest } from "./storage-cleaner.js";
import type { DeckTask, Workspace } from "./types.js";

const BATCH=50;
const BUDGET_MS=4*60_000;
const KILL_AFTER_MS=BUDGET_MS+60_000;
const REPORT_MAX_BYTES=5*1024*1024;
const OUTPUT_MAX_BYTES=8*1024*1024;

type LedgerPaths={
  dataRoot:string;appRoot:string;tempDir:string;runDir:string;logDir:string;
  dataDir:string;snapshotDir:string;codexHome:string;
};

export function cleanerRequest(paths:LedgerPaths,workspaces:Array<Pick<Workspace,"canonicalPath"|"hostId">>,items:CleanerItem[],now=Date.now()):CleanerRequest{
  const storage=path.join(paths.dataRoot,"runtime","storage"),home=os.homedir();
  return{
    mode:"report",lockFile:path.join(paths.runDir,"storage-cleaner.lock"),now,protectionMs:ARTIFACT_PROTECTION_MS,uid:process.getuid?.()??-1,budgetMs:BUDGET_MS,
    roots:[
      {path:path.join(paths.tempDir,"workspaces"),depth:2,kinds:["task-temp","session-temp"]},
      {path:path.join(storage,"backups"),depth:2,kinds:["backup"]},
      {path:path.join(storage,"worktrees"),depth:2,kinds:["worktree"]}
    ],
    denied:[paths.dataDir,paths.snapshotDir,path.join(paths.dataRoot,"secrets"),path.join(paths.dataRoot,"config"),path.join(home,".claude"),paths.codexHome],
    protectedRoots:[paths.dataRoot,paths.appRoot,home,...workspaces.filter(item=>item.hostId==="local").map(item=>item.canonicalPath)],
    trashRoot:path.join(storage,"trash"),items
  };
}

/** The compiled cleaner sits next to this module. */
const cleanerScript=()=>fileURLToPath(new URL("./storage-cleaner.js",import.meta.url));

export function runCleanerProcess(request:CleanerRequest,options:{command?:string[];killAfterMs?:number}={}):Promise<CleanerReport>{
  const [command,...args]=options.command??[process.execPath,cleanerScript()];
  return new Promise((resolve,reject)=>{
    const child=spawn(command!,[...args,STORAGE_CLEANER_FLAG],{stdio:["pipe","pipe","ignore"],windowsHide:true,env:{PATH:process.env.PATH,HOME:process.env.HOME}});
    const output:Buffer[]=[];
    let size=0;
    const timer=setTimeout(()=>child.kill("SIGKILL"),options.killAfterMs??KILL_AFTER_MS);
    timer.unref?.();
    child.stdout.on("data",(chunk:Buffer)=>{size+=chunk.length;if(size>OUTPUT_MAX_BYTES)child.kill("SIGKILL");else output.push(chunk);});
    child.once("error",error=>{clearTimeout(timer);reject(error);});
    child.once("close",code=>{
      clearTimeout(timer);
      if(code!==0){reject(new Error(`Storage check exited with ${code??"a signal"}.`));return;}
      try{resolve(JSON.parse(Buffer.concat(output).toString("utf8")) as CleanerReport);}catch(error){reject(error);}
    });
    child.stdin.on("error",()=>{/* reported through close */});
    child.stdin.end(JSON.stringify(request));
  });
}

export class StorageLedger{
  private running=false;
  private cursor:{expiresAt:string;id:string}|null=null;
  constructor(private db:DeckDatabase,private registry:ArtifactRegistry,private paths:LedgerPaths,private run:(request:CleanerRequest)=>Promise<CleanerReport>=runCleanerProcess){}

  get reportFile(){return path.join(this.paths.logDir,"storage-cleaner-report.jsonl");}

  /** Checks at most one batch of expired rows and records what a cleanup would have done. */
  async cycle(tasks:DeckTask[],workspaces:Workspace[]){
    if(this.running)return null;
    this.running=true;
    try{
      const {closed}=await this.registry.reconcile(tasks,workspaces);
      const now=Date.now(),rows=await this.db.listExpiredManagedArtifacts(new Date(now).toISOString(),this.cursor,BATCH);
      const last=rows.at(-1);
      this.cursor=rows.length===BATCH&&last?{expiresAt:last.expiresAt,id:last.id}:null;
      if(!rows.length)return{closed,wouldTrash:0,wouldDelete:0,skipped:0,bytes:0};
      const usage=new Map((await this.db.managedArtifactUsage(rows.map(row=>row.id))).map(item=>[item.id,item]));
      const scheduled=await this.scheduledWorkspaces();
      const items:CleanerItem[]=rows.map(row=>{
        const found=usage.get(row.id);
        return{id:row.id,kind:row.kind,path:row.path,realPath:row.realPath,deviceId:row.deviceId,inodeId:row.inodeId,status:row.status,expiresAt:row.expiresAt,pinned:row.pinned,
          usage:found?{...found,reservations:found.reservations+(scheduled.has(row.workspaceId)?1:0)}:null};
      });
      const report=await this.run(cleanerRequest(this.paths,workspaces,items,now));
      await this.record(report);
      const planned=report.decisions.filter(item=>item.action!=="skip");
      return{closed,wouldTrash:planned.filter(item=>item.action==="trash").length,wouldDelete:planned.filter(item=>item.action==="delete").length,skipped:report.decisions.length-planned.length,bytes:planned.reduce((sum,item)=>sum+item.sizeBytes,0)};
    }finally{this.running=false;}
  }

  async scheduledWorkspaces(){
    const value=(await this.db.getSystemSetting(MANAGED_SCHEDULE_SETTING_KEY))?.value as {items?:Array<{status?:string;workspaceId?:string}>}|undefined;
    return new Set((Array.isArray(value?.items)?value.items:[]).filter(item=>item?.status==="scheduled"||item?.status==="starting").map(item=>item.workspaceId));
  }

  private async record(report:CleanerReport){
    const file=this.reportFile;
    await fs.promises.mkdir(path.dirname(file),{recursive:true});
    const size=await fs.promises.stat(file).then(stat=>stat.size,()=>0);
    if(size>REPORT_MAX_BYTES)await fs.promises.rename(file,`${file}.1`);
    await fs.promises.appendFile(file,`${JSON.stringify(report)}\n`,{mode:0o600});
  }
}
