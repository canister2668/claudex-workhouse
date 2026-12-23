import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { DeckDatabase } from "./db/client.js";
import type { DeckTask, Workspace } from "./types.js";
import { taskTempDirectory } from "./workspace-temp.js";

export type ManagedArtifactStatus="present"|"missing-on-disk"|"identity-changed";
/** How long the files of a finished session stay untouched, because it can be continued. */
export const ARTIFACT_PROTECTION_MS=3*24*60*60_000;
const PAGE_SIZE=5_000;
const MAX_PASSES=10;
const LSTAT_CONCURRENCY=16;
const USAGE_BATCH=50;

export type ManagedArtifactRow={
  id:string;hostId:string;workspaceId:string;taskId:string;provider:string;kind:string;path:string;
  deviceId:string|null;inodeId:string|null;sizeBytes:number;status:ManagedArtifactStatus;
  createdAt:string;verifiedAt:string|null;removedAt:string|null;
  state?:string|null;sessionKey?:string|null;expiresAt?:string|null;pinned?:number|null;realPath?:string|null;
};
type Identity={status:"present"|"identity-changed";deviceId:string;inodeId:string;sizeBytes:number}|{status:"missing-on-disk"}|null;

export const artifactId=(hostId:string,workspaceId:string,taskId:string,kind:string,target:string)=>crypto.createHash("sha256").update([hostId,workspaceId,taskId,kind,path.resolve(target)].join("\0")).digest("hex");
const allocatedBytes=(stat:fs.Stats)=>Number.isFinite(stat.blocks)?Number(stat.blocks)*512:Number(stat.size);

/** null means the path could not be checked, which must never count as removed. */
async function identity(target:string):Promise<Identity>{
  try{
    const stat=await fs.promises.lstat(target);
    return{status:stat.isDirectory()&&!stat.isSymbolicLink()?"present":"identity-changed",deviceId:String(stat.dev),inodeId:String(stat.ino),sizeBytes:allocatedBytes(stat)};
  }catch(error){
    return(error as NodeJS.ErrnoException).code==="ENOENT"?{status:"missing-on-disk"}:null;
  }
}

async function inBatches<T>(items:T[],operation:(item:T)=>Promise<void>){
  for(let index=0;index<items.length;index+=LSTAT_CONCURRENCY)await Promise.all(items.slice(index,index+LSTAT_CONCURRENCY).map(operation));
}

export class ArtifactRegistry{
  constructor(private db:DeckDatabase,private tempRoot:string){}

  /** Records task folders that exist and closes the rows of folders that are gone. */
  async reconcile(tasks:DeckTask[],workspaces:Workspace[],options:{maxPasses?:number}={}){
    const now=new Date().toISOString();
    // An unmounted or missing root would make every folder look removed.
    const rootAvailable=await fs.promises.lstat(this.tempRoot).then(stat=>stat.isDirectory(),()=>false);
    let closed=0;
    if(rootAvailable){
      for(let pass=0;pass<(options.maxPasses??MAX_PASSES);pass++){
        const rows=await this.db.listManagedArtifacts(PAGE_SIZE) as ManagedArtifactRow[];
        const removed=await this.refresh(rows,now);
        closed+=removed;
        if(!removed||rows.length<PAGE_SIZE)break;
      }
      await this.register(tasks,now);
      await this.schedule();
    }
    const workspaceNames=new Map(workspaces.map(item=>[item.id,item.displayName]));
    const entries=(await this.db.listManagedArtifacts(PAGE_SIZE) as ManagedArtifactRow[]).map(row=>({
      id:row.id,hostId:row.hostId,workspaceId:row.workspaceId,workspaceName:workspaceNames.get(row.workspaceId)??row.workspaceId,
      taskId:row.taskId,provider:row.provider,kind:row.kind,name:path.basename(row.path),sizeBytes:row.sizeBytes,status:row.status,
      createdAt:row.createdAt,verifiedAt:row.verifiedAt
    }));
    return{generatedAt:now,closed,summary:{total:entries.length,present:entries.filter(item=>item.status==="present").length,missing:entries.filter(item=>item.status==="missing-on-disk").length,changed:entries.filter(item=>item.status==="identity-changed").length},entries};
  }

  private async refresh(rows:ManagedArtifactRow[],now:string){
    const updates:Array<Record<string,unknown>>=[];
    let removed=0;
    await inBatches(rows,async row=>{
      if(row.hostId!=="local")return;
      const next=await identity(row.path);
      if(!next)return;
      if(next.status==="missing-on-disk"){updates.push({id:row.id,status:next.status,verifiedAt:now,removedAt:now});removed+=1;return;}
      const changed=Boolean(row.deviceId&&(row.deviceId!==next.deviceId||row.inodeId!==next.inodeId));
      // The recorded device and inode are kept, so a replaced folder never becomes trusted later.
      updates.push({id:row.id,status:changed?"identity-changed":next.status,sizeBytes:next.sizeBytes,verifiedAt:now,...(row.deviceId?{}:{deviceId:next.deviceId,inodeId:next.inodeId})});
    });
    if(updates.length)await this.db.upsertManagedArtifacts(updates);
    return removed;
  }

  private async register(tasks:DeckTask[],now:string){
    const known=new Set((await this.db.listManagedArtifacts(PAGE_SIZE) as ManagedArtifactRow[]).map(item=>item.id));
    const folders=new Map<string,Set<string>>(),updates:Array<Record<string,unknown>>=[];
    for(const task of tasks.slice(0,10_000)){
      if(task.owned===false||(task.ownership&&task.ownership!=="claudex-workhouse"))continue;
      if((task.executionHostId??"local")!=="local")continue;
      const workspaceId=task.workspaceId??task.projectId;
      const target=typeof task.metadata?.tempDirectory==="string"?path.resolve(task.metadata.tempDirectory):"";
      if(!target||target!==path.resolve(taskTempDirectory(this.tempRoot,workspaceId,task.provider,task.id)))continue;
      // One listing per workspace replaces a lookup for each of thousands of finished tasks.
      const parent=path.dirname(target);
      let names=folders.get(parent);
      if(!names){names=new Set(await fs.promises.readdir(parent).catch(()=>[]));folders.set(parent,names);}
      if(!names.has(path.basename(target)))continue;
      const id=artifactId("local",workspaceId,task.id,"task-temp",target);
      if(known.has(id))continue;
      const next=await identity(target);
      if(!next||next.status==="missing-on-disk")continue;
      updates.push({id,hostId:"local",workspaceId,taskId:task.id,provider:task.provider,kind:"task-temp",path:target,deviceId:next.deviceId,inodeId:next.inodeId,sizeBytes:next.sizeBytes,status:next.status,createdAt:task.createdAt,verifiedAt:now,removedAt:null});
    }
    if(updates.length)await this.db.upsertManagedArtifacts(updates);
  }

  /** Reads session activity from the database, because the task list only covers recent tasks. */
  private async schedule(){
    const rows=(await this.db.listManagedArtifacts(PAGE_SIZE) as ManagedArtifactRow[]).filter(row=>row.hostId==="local"&&row.kind==="task-temp"&&row.status==="present");
    const updates:Array<Record<string,unknown>>=[];
    for(let index=0;index<rows.length;index+=USAGE_BATCH){
      const page=rows.slice(index,index+USAGE_BATCH);
      const usage=new Map((await this.db.managedArtifactUsage(page.map(row=>row.id))).map(item=>[item.id,item]));
      for(const row of page){
        const fields:Record<string,unknown>={id:row.id},found=usage.get(row.id);
        if(!row.state)fields.state="active";
        if(!row.realPath){const realPath=await fs.promises.realpath(row.path).catch(()=>null);if(realPath)fields.realPath=realPath;}
        if(found?.sessionKey&&found.sessionKey!==row.sessionKey)fields.sessionKey=found.sessionKey;
        const last=Date.parse(found?.lastActivityAt??"");
        // The expiry only ever moves later, so an extended one is not shortened here.
        if(found?.known&&!found.active&&Number.isFinite(last)){
          const expiresAt=new Date(last+ARTIFACT_PROTECTION_MS).toISOString();
          if(!row.expiresAt||expiresAt>row.expiresAt)fields.expiresAt=expiresAt;
        }
        if(Object.keys(fields).length>1)updates.push(fields);
      }
    }
    if(updates.length)await this.db.upsertManagedArtifacts(updates);
  }
}
