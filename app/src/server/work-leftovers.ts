import { artifactId, type ManagedArtifactRow } from "./artifact-registry.js";
import type { DeckDatabase } from "./db/client.js";
import type { CleanerItem } from "./storage-cleaner.js";
import type { DeckTask, Workspace } from "./types.js";
import { WORK_RETENTION_MS, type WorkCheckMode, type WorkDecision, type WorkListing } from "./work-cleanup.js";
import { taskIdFromFolder, type ExistingFiles } from "./work-folders.js";

export const LEFTOVER_SETTING_KEY="storage.work-leftovers";
const BATCH=50;
const KINDS=new Set(["work","release"]);

export type LeftoverItem={kind:"work"|"release";name:string;provider:string|null;taskTitle:string|null;action:"clean"|"keep";reason:string|null;sizeBytes:number;fileCount:number;removed:boolean};
export type LeftoverReport={
  workspaceId:string;workspaceName:string;hostId:string;checkedAt:string;
  /** "unsupported" is a Worker that has not been updated yet. */
  state:"ready"|"offline"|"unsupported"|"failed";
  reclaimableBytes:number;reclaimableCount:number;keptCount:number;
  items:LeftoverItem[];existing:ExistingFiles|null;
};
type Target=Pick<Workspace,"id"|"hostId"|"displayName">;
export type WorkHost={available(hostId:string):Promise<"ready"|"offline"|"unsupported">;run(workspace:Target,payload:Record<string,unknown>):Promise<unknown>};

export const autoCleanEnabled=(value:unknown)=>Boolean(value&&typeof value==="object"&&(value as Record<string,unknown>).autoClean===true);

/** Owner lookup, activity and the ledger live here; the folders are judged where they are. */
export class WorkLeftovers{
  private reports=new Map<string,LeftoverReport>();
  private queue:Promise<unknown>=Promise.resolve();
  constructor(private db:DeckDatabase,private host:WorkHost,private scheduled:()=>Promise<Set<string|undefined>>,private onRemoved:(workspace:Target,items:LeftoverItem[])=>void=()=>{}){}

  /** The last result of each workspace, without the lists. */
  summaries(){return[...this.reports.values()].map(({items:_items,existing,...report})=>({...report,existing:existing?{...existing,groups:[]}:null}));}
  async autoClean(){return autoCleanEnabled((await this.db.getSystemSetting(LEFTOVER_SETTING_KEY))?.value);}
  async setAutoClean(autoClean:boolean){await this.db.putSystemSetting(LEFTOVER_SETTING_KEY,{version:1,autoClean},new Date().toISOString());return{autoClean};}

  /** Opening the list only ever reports. */
  report(workspace:Target){return this.serial(()=>this.check(workspace,"report",true));}

  async cycle(workspaces:Target[]){
    const known=new Set(workspaces.map(item=>item.id));
    for(const id of this.reports.keys())if(!known.has(id))this.reports.delete(id);
    for(const workspace of workspaces)await this.serial(async()=>this.check(workspace,await this.autoClean()?"clean":"report",false));
  }

  private serial<T>(operation:()=>Promise<T>):Promise<T>{const next=this.queue.then(operation,operation);this.queue=next.catch(()=>{});return next;}

  private async check(workspace:Target,mode:WorkCheckMode,withExisting:boolean):Promise<LeftoverReport>{
    const previous=this.reports.get(workspace.id),report:LeftoverReport={workspaceId:workspace.id,workspaceName:workspace.displayName,hostId:workspace.hostId,checkedAt:new Date().toISOString(),state:"ready",reclaimableBytes:0,reclaimableCount:0,keptCount:0,items:[],existing:null};
    try{
      report.state=await this.host.available(workspace.hostId);
      if(report.state==="ready"){
        const listing=await this.host.run(workspace,{operation:"list",existing:withExisting}) as WorkListing;
        report.existing=listing.existing??previous?.existing??null;
        report.items=await this.judge(workspace,listing,mode);
        const planned=report.items.filter(item=>item.action==="clean"&&!item.removed);
        report.reclaimableBytes=planned.reduce((sum,item)=>sum+item.sizeBytes,0);
        report.reclaimableCount=planned.length;
        report.keptCount=report.items.filter(item=>item.action==="keep").length;
        const removed=report.items.filter(item=>item.removed);
        if(removed.length)this.onRemoved(workspace,removed);
      }
    }catch{report.state="failed";}
    this.reports.set(workspace.id,report);
    return report;
  }

  private async judge(workspace:Target,listing:WorkListing,mode:WorkCheckMode){
    const now=new Date().toISOString(),rows=(await this.db.listManagedArtifacts(10_000) as ManagedArtifactRow[]).filter(row=>row.workspaceId===workspace.id&&row.hostId===workspace.hostId&&KINDS.has(row.kind)),known=new Map(rows.map(row=>[row.id,row]));
    const updates:Array<Record<string,unknown>>=[],owned:Array<{entry:WorkListing["entries"][number];row:ManagedArtifactRow;task:DeckTask}>=[],items:LeftoverItem[]=[],tasks=new Map<string,DeckTask|null>();
    for(const entry of listing.entries){
      const taskId=entry.source?taskIdFromFolder(entry.source):null;
      if(taskId&&!tasks.has(taskId))tasks.set(taskId,await this.owner(workspace,taskId));
      const task=taskId?tasks.get(taskId):null;
      if(!task){items.push({kind:entry.kind,name:entry.name,provider:null,taskTitle:null,action:"keep",reason:"unknown-source",sizeBytes:0,fileCount:0,removed:false});continue;}
      const id=artifactId(workspace.hostId,workspace.id,task.id,entry.kind,entry.path);
      let row=known.get(id);
      if(!row){
        // The device and inode seen first are the ones that count from now on.
        row={id,hostId:workspace.hostId,workspaceId:workspace.id,taskId:task.id,provider:task.provider,kind:entry.kind,path:entry.path,deviceId:entry.deviceId,inodeId:entry.inodeId,sizeBytes:0,status:"present",createdAt:now,verifiedAt:now,removedAt:null,realPath:entry.realPath};
        updates.push(row);
      }
      owned.push({entry,row,task});
    }
    if(listing.available){
      const present=new Set(owned.map(item=>item.row.id));
      for(const row of rows)if(!present.has(row.id)&&!listing.entries.some(entry=>entry.path===row.path))updates.push({id:row.id,status:"missing-on-disk",verifiedAt:now,removedAt:now});
    }
    if(updates.length)await this.db.upsertManagedArtifacts(updates);
    for(let index=0;index<owned.length;index+=BATCH){
      // Activity is read right before each batch, so a session continued meanwhile is seen.
      const page=owned.slice(index,index+BATCH),scheduled=await this.scheduled(),usage=new Map((await this.db.managedArtifactUsage(page.map(item=>item.row.id))).map(item=>[item.id,item]));
      const request:CleanerItem[]=page.map(({row})=>{
        const found=usage.get(row.id),last=Date.parse(found?.lastActivityAt??"");
        return{id:row.id,kind:row.kind,path:row.path,realPath:row.realPath??null,deviceId:row.deviceId,inodeId:row.inodeId,status:row.status,pinned:row.pinned,
          expiresAt:Number.isFinite(last)?new Date(last+WORK_RETENTION_MS).toISOString():null,
          usage:found?{...found,reservations:found.reservations+(scheduled.has(workspace.id)?1:0)}:null};
      });
      const decisions=new Map((await this.host.run(workspace,{operation:"check",mode,items:request}) as {decisions:WorkDecision[]}).decisions.map(item=>[item.id,item])),removed:string[]=[];
      for(const{entry,row,task}of page){
        const decision=decisions.get(row.id),clean=Boolean(decision&&decision.action!=="skip");
        items.push({kind:entry.kind,name:entry.name,provider:task.provider,taskTitle:task.title,action:clean?"clean":"keep",reason:clean?null:decision?.reason??"check-failed",sizeBytes:decision?.sizeBytes??0,fileCount:decision?.fileCount??0,removed:decision?.removed===true});
        if(decision?.removed)removed.push(row.id);
      }
      if(removed.length)await this.db.upsertManagedArtifacts(removed.map(id=>({id,status:"missing-on-disk",verifiedAt:now,removedAt:now})));
    }
    return items.sort((left,right)=>left.action.localeCompare(right.action)||right.sizeBytes-left.sizeBytes||left.name.localeCompare(right.name));
  }

  /** Only a task that Workhouse ran in this very workspace proves where a folder came from. */
  private async owner(workspace:Target,taskId:string){
    const task=await this.db.getTask(taskId);
    if(!task||task.owned===false||(task.ownership&&task.ownership!=="claudex-workhouse"))return null;
    return(task.workspaceId??task.projectId)===workspace.id&&(task.executionHostId??"local")===workspace.hostId?task:null;
  }
}
