import crypto from "node:crypto";
import type {DeckTask,ProviderId} from "./types.js";

/**
 * Deleting a session is a short, undoable request followed by a purge.
 *
 * The session leaves every list as soon as it is requested, stays restorable
 * for a few seconds, and is purged afterwards. A session on a device that is
 * away stays hidden and is purged when that device answers again. Only session
 * records are ever removed; nothing here knows a workspace path.
 */
export const SESSION_DELETE_UNDO_MS=8_000;
// The browser's countdown starts when the answer arrives, so the server waits a little longer.
const UNDO_GRACE_MS=2_000;
const RETRY_MS=30_000;
const MAX_ATTEMPTS=4;
const MAX_ENTRIES=500;

export type SessionDeletion={
  id:string;provider:ProviderId;threadId:string|null;taskIds:string[];hostIds:string[];title:string;
  /** Set when the user agreed to stop a session that was, or might be, running. */
  stop:boolean;
  /** `done` entries stay as tombstones so a late refresh or a device's own session listing cannot bring the row back. */
  state:"pending"|"done";
  requestedAt:string;purgeAt:number;attempts:number;
};
export type SessionTarget={provider:ProviderId;taskId?:string|null;threadId?:string|null};
export type SessionDeletionDeps={
  load():Promise<unknown>;
  save(entries:SessionDeletion[]):Promise<unknown>;
  /** Every stored row of the session, newest first. */
  rows(target:SessionTarget):Promise<DeckTask[]>;
  title(target:SessionTarget,rows:DeckTask[]):Promise<string|null>;
  /** The Worker device a row lives on, or null when this server owns the session. */
  workerHost(task:DeckTask):string|null;
  reachable(hostId:string):boolean;
  stop(task:DeckTask):Promise<DeckTask>;
  purge(entry:SessionDeletion,rows:DeckTask[]):Promise<void>;
  onHidden(entry:SessionDeletion):void;
  onRestored(entry:SessionDeletion,rows:DeckTask[]):void;
  report?(entry:SessionDeletion,outcome:"requested"|"restored"|"purged"|"failed",detail?:string):void;
  now?():number;
};

const running=(status:string)=>["pending","queued","running","waiting","unknown"].includes(status);
const failure=(message:string,statusCode:number,code:string)=>Object.assign(new Error(message),{statusCode,code});
const offline=(error:unknown)=>["HOST_OFFLINE","WORKER_TIMEOUT"].includes((error as {code?:string}|null)?.code??"");

export class SessionDeletions{
  private entries:SessionDeletion[]=[];
  private threads=new Set<string>();
  private tasks=new Set<string>();
  private purging=new Set<string>();
  private pumping=false;
  private saving:Promise<unknown>=Promise.resolve();
  constructor(private deps:SessionDeletionDeps){}
  private now(){return this.deps.now?.()??Date.now();}

  async restore(){
    const stored=await this.deps.load();
    this.entries=Array.isArray(stored)?stored.filter(item=>item&&typeof item.id==="string"&&Array.isArray(item.taskIds)&&Array.isArray(item.hostIds)) as SessionDeletion[]:[];
    this.index();
  }
  private index(){
    this.threads=new Set(this.entries.filter(item=>item.threadId).map(item=>`${item.provider}:${item.threadId}`));
    this.tasks=new Set(this.entries.flatMap(item=>item.taskIds));
  }
  private persist(){
    const finished=this.entries.filter(item=>item.state==="done").slice(-MAX_ENTRIES);
    this.entries=[...finished,...this.entries.filter(item=>item.state!=="done")];
    this.index();
    const snapshot=this.entries.map(item=>({...item}));
    return this.saving=this.saving.catch(()=>{}).then(()=>this.deps.save(snapshot));
  }

  hidden(item:{provider:string;id?:string|null;threadId?:string|null}){
    return Boolean(item.threadId&&this.threads.has(`${item.provider}:${item.threadId}`)||item.id&&this.tasks.has(item.id));
  }
  pending(){return this.entries.filter(item=>item.state==="pending").map(item=>({...item}));}

  async request(target:SessionTarget,options:{stop?:boolean;undoMs?:number}={}){
    const rows=await this.deps.rows(target),threadId=target.threadId??rows[0]?.threadId??null;
    if(!rows.length&&!threadId)throw failure("Session not found.",404,"SESSION_NOT_FOUND");
    if(this.hidden({provider:target.provider,id:target.taskId,threadId}))throw failure("This session is already deleted.",409,"SESSION_ALREADY_DELETED");
    const title=await this.deps.title(target,rows);
    if(title===null)throw failure("Session not found.",404,"SESSION_NOT_FOUND");
    const live=rows.filter(task=>running(task.status));
    if(live.length&&!options.stop)throw failure("The session is still running.",409,"SESSION_RUNNING");
    const undoMs=options.undoMs??SESSION_DELETE_UNDO_MS;
    const entry:SessionDeletion={
      id:crypto.randomUUID(),provider:target.provider,threadId,taskIds:rows.map(task=>task.id),
      hostIds:[...new Set(rows.map(task=>this.deps.workerHost(task)).filter((id):id is string=>Boolean(id)))],
      title,stop:Boolean(options.stop),state:"pending",requestedAt:new Date(this.now()).toISOString(),purgeAt:Number.MAX_SAFE_INTEGER,attempts:0
    };
    // Hidden before the stop: a stopped session would otherwise start its next
    // queued message while it is being deleted.
    this.entries.push(entry);this.index();
    try{
      for(const task of live){const host=this.deps.workerHost(task);if(!host||this.deps.reachable(host))await this.stop(task);}
      entry.purgeAt=this.now()+(undoMs>0?undoMs+UNDO_GRACE_MS:0);
      await this.persist();
    }catch(error){
      this.entries=this.entries.filter(item=>item!==entry);this.index();
      throw error;
    }
    this.deps.onHidden(entry);
    this.deps.report?.(entry,"requested");
    return{id:entry.id,provider:entry.provider,threadId:entry.threadId,taskIds:entry.taskIds,title:entry.title,undoMs,waitingForDevice:this.away(entry)};
  }
  private away(entry:SessionDeletion){return entry.hostIds.some(id=>!this.deps.reachable(id));}
  private async stop(task:DeckTask){
    try{await this.deps.stop(task);}
    catch(error){
      if(offline(error))return;
      throw Object.assign(failure("The session could not be stopped, so it was not deleted.",409,"SESSION_STOP_FAILED"),{cause:error});
    }
  }

  async undo(id:string){
    const entry=this.entries.find(item=>item.id===id&&item.state==="pending");
    if(!entry||this.purging.has(id))throw failure("The session is already deleted.",409,"SESSION_UNDO_EXPIRED");
    await this.show(entry);
    this.deps.report?.(entry,"restored");
    return{id};
  }
  private async show(entry:SessionDeletion){
    this.entries=this.entries.filter(item=>item!==entry);
    await this.persist();
    this.deps.onRestored(entry,await this.deps.rows({provider:entry.provider,taskId:entry.taskIds[0],threadId:entry.threadId}));
  }

  async pump(){
    if(this.pumping)return;this.pumping=true;
    try{for(const entry of this.entries.filter(item=>item.state==="pending"&&item.purgeAt<=this.now()&&!this.away(item)))await this.purge(entry);}
    finally{this.pumping=false;}
  }
  private async purge(entry:SessionDeletion){
    if(!this.entries.includes(entry))return;
    this.purging.add(entry.id);
    try{
      const stored=()=>this.deps.rows({provider:entry.provider,taskId:entry.taskIds[0],threadId:entry.threadId});
      let rows=await stored();
      // A device that was away may still have been working on it.
      const live=entry.stop?rows.filter(task=>running(task.status)):[];
      for(const task of live)await this.deps.stop(task).catch(error=>{if(offline(error))throw error;});
      if(live.length)rows=await stored();
      entry.threadId??=rows[0]?.threadId??null;
      await this.deps.purge(entry,rows);
      entry.state="done";
      await this.persist();
      this.deps.report?.(entry,"purged");
    }catch(error){
      const detail=error instanceof Error?error.message:String(error);
      // A dropped connection is not a failed attempt; the entry simply waits.
      if(offline(error)){entry.purgeAt=this.now()+RETRY_MS;return;}
      entry.attempts++;
      if(entry.attempts<MAX_ATTEMPTS){entry.purgeAt=this.now()+RETRY_MS;await this.persist().catch(()=>{});return;}
      // Showing the session again is the honest outcome when it still exists.
      await this.show(entry).catch(()=>{});
      this.deps.report?.(entry,"failed",detail);
    }finally{this.purging.delete(entry.id);}
  }
}

type WorkerRequest=(hostId:string,command:"provider.session.delete"|"provider.task.status",payload:Record<string,unknown>)=>Promise<unknown>;
/** Removes one session from the device that ran it. Resolves when nothing is left there to remove. */
export async function deleteWorkerSession(request:WorkerRequest,hostId:string,provider:ProviderId,threadId:string|null,rows:DeckTask[]){
  let failed:unknown=null;
  // Turns of one session are separate rows, and the device may only know some
  // of them. Any known row removes the whole session.
  for(const task of rows.slice(0,6)){
    const identity={taskId:task.hostTaskId??task.id,provider,workspaceId:task.workspaceId};
    let refused:unknown;
    try{await request(hostId,"provider.session.delete",{...identity,threadId:threadId??task.threadId});if(threadId)return;continue;}
    catch(error){if(offline(error))throw error;refused=error;}
    let known:any;
    try{known=await request(hostId,"provider.task.status",identity);}
    // The device answers but does not know this row: nothing is left there.
    catch(error){if(offline(error))throw error;continue;}
    if(threadId){failed=refused;continue;}
    // Workers before this change refuse a task that never got a session. There
    // is no transcript behind it, so only its idle record stays on the device.
    if(known?.threadId)await request(hostId,"provider.session.delete",{...identity,threadId:known.threadId});
  }
  if(failed)throw failed;
}
