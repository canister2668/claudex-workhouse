import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { foldersOverlap as overlap, mountsAt, realPlace, type ContainerMount } from "./container-mounts.js";
import type { DeckDatabase } from "./db/client.js";
import { FolderFiles, newRunId } from "./folder-sync-files.js";
import { dockerFolder, folderName, secretFolder, SYNC_CONTAINER } from "./folder-sync-rules.js";
import { workerFolder } from "./folder-sync-worker.js";
import { baseFromJson, baseToJson, SyncStop, syncFolders, type Choice, type Conflict, type SideName, type SyncBase, type SyncCounts, type SyncProgress } from "./folder-sync.js";
import { LOCAL_HOST_ID } from "./host-workspaces.js";
import { folderOnDevice, type FolderHistory, type PcFolderView } from "./run-on-pc-rules.js";
import type { DeckTask, Workspace } from "./types.js";
import type { WorkerHub } from "./worker-hub.js";

// Which folder of the server has a copy on the PC, who may write in it now, and
// when its files come back. A turn on the PC starts with equal folders and its
// changes return when it ends; in between the server folder takes no new writes.
export const FOLDERS_SETTING_KEY="pc-folders.v1",OLD_PAIRS_SETTING_KEY="workspace-pairs.v1";
export type PcLink={
  id:string;hostId:string;serverWorkspaceId:string;path:string;serverPath:string;deviceWorkspaceId:string|null;devicePath:string|null;name:string;createdAt:string;
  onDevice:boolean;released:boolean;lastSyncedAt:string|null;lastReturnedAt:string|null;
  problem:{code:string;files:string[];conflicts:Conflict[];deleted:{side:SideName;count:number}|null;at:string}|null;
  choices:Choice[];deleted:"apply"|"restore"|null;left:{files:number;bytes:number}|null;secrets:string[];unread:Record<SideName,string[]>;history:FolderHistory[];
};
type State={version:1;links:PcLink[];generalWorkspaceId:string|null};
export type PcFoldersDependencies={
  db:DeckDatabase;workerHub:Pick<WorkerHub,"isOnline"|"request">;
  requireWorkspace(id:string,hostId?:string):Promise<Workspace>;
  /** Asks the provider or the Worker, not the stored row. */
  refresh(task:DeckTask):Promise<DeckTask>;
  deviceHostId():string|null;
  /** Folders the running service itself uses. */
  live:string[];
  /** Folders that containers use. Throws when that cannot be told, and then nothing may move. */
  mounts():Promise<ContainerMount[]>;
  directory:string;changed():void;warn(error:unknown,message:string):void;
  now?:()=>number;
};
const QUESTIONS=new Set(["CONFLICT","MANY_DELETED"]),ENDED=["completed","failed","stopped","cancelled"];
const HISTORY_MS=7*24*60*60_000,CONFLICTS_KEPT=5_000,CONFLICTS_SHOWN=200,RETRY_MS=60_000,TURN_WAIT_MS=45_000,REQUEST_MS=60_000,SHOW_EVERY_MS=500;
const fault=(code:string,message:string,statusCode=409,extra:object={})=>Object.assign(new Error(message),{code,statusCode,...extra});
const reads=(task:Pick<DeckTask,"permissionProfile"|"metadata">)=>task.permissionProfile===":read-only"||task.metadata?.workMode==="plan";
/** Folders the NAS system keeps for itself, and a whole volume. */
const systemFolder=(folder:string)=>/^\/volume\d+(?:\/@.*)?$/.test(folder)||path.dirname(folder)===folder;
/** The one error that says a session is really gone. */
const noTask=(error:unknown)=>/\b(?:task|session|thread) not found/i.test(error instanceof Error?error.message:"");
const FOLDER_PROBLEMS=new Set(["FOLDER_LIVE","FOLDER_CONTAINER","FOLDER_DOCKER_DENIED","FOLDER_DOCKER_UNKNOWN","FOLDER_GONE","FOLDER_NOT_ALLOWED","SPACE_TAKEN"]);
const known=(error:unknown)=>FOLDER_PROBLEMS.has(String((error as{code?:unknown}|null)?.code??""));
const offline=(error:unknown)=>["HOST_OFFLINE","WORKER_TIMEOUT"].includes(String((error as {code?:unknown}|null)?.code??""));
export type SyncWatch={signal?:AbortSignal;progress?(value:SyncProgress):void};

export class PcFolders{
  private readonly turns=new Map<string,Promise<unknown>>();private readonly syncing=new Map<string,SyncProgress>();
  /** Starts that have no task row yet. */
  private readonly serverStarts=new Map<string,number>();private readonly deviceStarts=new Map<string,number>();
  private readonly now:()=>number;private saving:Promise<unknown>=Promise.resolve();private ticking=false;private shownAt=0;private purgedAt=0;
  private constructor(private readonly deps:PcFoldersDependencies,private readonly state:State){this.now=deps.now??Date.now;}

  static async open(deps:PcFoldersDependencies){
    // Read without a fallback: without it a folder that is in use on the PC would look free.
    const saved=(await deps.db.getSystemSetting(FOLDERS_SETTING_KEY))?.value as State|undefined;
    if(saved?.version===1&&Array.isArray(saved.links)){for(const link of saved.links)link.unread??={server:[],device:[]};return new PcFolders(deps,saved);}
    if(saved)throw new Error("The list of folders on the PC has an unknown form.");
    const folders=new PcFolders(deps,{version:1,links:[],generalWorkspaceId:null}),pairs=(await deps.db.getSystemSetting(OLD_PAIRS_SETTING_KEY).catch(()=>null))?.value;
    // Pairs chosen by hand before go on as links; nothing is compared until one is used.
    for(const pair of Array.isArray(pairs)?pairs:[])try{
      const server=await deps.requireWorkspace(String(pair.serverWorkspaceId),LOCAL_HOST_ID),device=await deps.requireWorkspace(String(pair.deviceWorkspaceId));
      folders.state.links.push({...folders.newLink(server,"",server.canonicalPath,device.hostId),deviceWorkspaceId:device.id,devicePath:device.canonicalPath});
    }catch{/* one of the two folders is gone */}
    if(folders.state.links.length)await folders.save();
    return folders;
  }
  private newLink(workspace:Workspace,folder:string,serverPath:string,hostId:string):PcLink{return{id:crypto.randomUUID(),hostId,serverWorkspaceId:workspace.id,path:folder,serverPath,deviceWorkspaceId:null,devicePath:null,name:folder?`${workspace.displayName} - ${folder.split("/").at(-1)}`:workspace.displayName,createdAt:this.at(),onDevice:false,released:false,lastSyncedAt:null,lastReturnedAt:null,problem:null,choices:[],deleted:null,left:null,secrets:[],unread:{server:[],device:[]},history:[]};}
  private at(){return new Date(this.now()).toISOString();}
  private save(){const copy=structuredClone(this.state);const saved=this.saving.catch(()=>{}).then(()=>this.deps.db.putSystemSetting(FOLDERS_SETTING_KEY,copy,this.at()));this.saving=saved;this.deps.changed();return saved.then(()=>{});}

  links(){return this.state.links;}
  syncingCount(){return this.syncing.size;}
  get(id:string){const link=this.state.links.find(item=>item.id===id);if(!link)throw fault("FOLDER_NOT_FOUND","This folder is not linked to the PC.",404);return link;}
  onDevice(workspaceId:string|null|undefined){return folderOnDevice(this.state.links,workspaceId);}
  find(workspaceId:string,folder=""){return this.state.links.find(item=>item.serverWorkspaceId===workspaceId&&item.path===folder&&item.hostId===this.deps.deviceHostId())??null;}

  /** The real folder on the server, or the reason why it must not travel. */
  async serverFolder(workspaceId:string,folder:string){
    const workspace=await this.deps.requireWorkspace(workspaceId,LOCAL_HOST_ID),parts=folder?folder.split("/"):[];
    if(parts.some(part=>!part||part==="."||part===".."||/[\\\0]/.test(part)||part===SYNC_CONTAINER||part===".git"||secretFolder(part)))throw fault("FOLDER_NOT_ALLOWED","This folder cannot be moved.",400);
    const home=fs.realpathSync(workspace.canonicalPath),target=path.join(home,...parts);let real:string;
    try{real=fs.realpathSync(target);if(!fs.statSync(real).isDirectory())throw new Error();}catch{throw fault("FOLDER_GONE","The folder no longer exists.");}
    // A link on the way would lead outside the workspace.
    if(real!==target)throw fault("FOLDER_NOT_ALLOWED","This folder cannot be moved.",400);
    if(dockerFolder(real)||systemFolder(real)||this.deps.live.some(item=>overlap(realPlace(item),real)))throw fault("FOLDER_LIVE","This folder belongs to a running service.");
    // A container writes in the folder, in a part of it or in one that holds it. Stopped ones count: they go on with the same files later.
    const used=mountsAt(real,await this.deps.mounts()),writes=used.find(item=>item.writable);
    if(writes)throw fault("FOLDER_CONTAINER","A container keeps its data here.",409,{errorParams:{name:writes.name,path:writes.path}});
    // Mounted read-only it holds no data of the container, only sources it reads. They may travel like any edit made here, and the owner is told.
    return{workspace,home,real,readBy:[...new Set(used.filter(item=>!systemFolder(item.path)).map(item=>item.name))]};
  }
  async preview(workspaceId:string,folder:string){
    const{home,real,readBy}=await this.serverFolder(workspaceId,folder),{files,skipped}=await new FolderFiles(real,home).scan(AbortSignal.timeout(90_000)),link=this.find(workspaceId,folder);
    if(skipped.service.includes("."))throw fault("FOLDER_LIVE","This folder belongs to a running service.");
    let bytes=0;for(const stat of files.values())bytes+=stat.size;
    const short=(list:string[])=>({count:list.length,names:list.slice(0,30)});
    return{files:files.size,bytes,secrets:short(skipped.secrets),service:short(skipped.service),folders:short(skipped.folders),links:short([...skipped.links,...skipped.other]),unread:short(skipped.unread),readBy:short(readBy),lastSyncedAt:link?.lastSyncedAt??null};
  }
  async ensure(workspaceId:string,folder:string){
    const{workspace,real}=await this.serverFolder(workspaceId,folder),hostId=this.deps.deviceHostId();if(!hostId)throw fault("RUN_ON_PC_NODEVICE","No PC is linked.");
    const known=this.find(workspaceId,folder);if(known){known.serverPath=real;return known;}
    const link=this.newLink(workspace,folder,real,hostId);this.state.links.push(link);await this.save();return link;
  }

  /** Drops links that were chosen but never used. */
  async tidy(wanted:(linkId:string)=>boolean){const kept=this.state.links.filter(link=>link.deviceWorkspaceId||this.syncing.has(link.id)||wanted(link.id));if(kept.length!==this.state.links.length){this.state.links=kept;await this.save();}}

  /** Makes the folder on the PC the first time, and again when it was removed there. */
  async prepare(link:PcLink){
    const workspace=await this.deps.requireWorkspace(link.serverWorkspaceId,LOCAL_HOST_ID);
    const made=await this.place(link.hostId,{workspaceId:link.deviceWorkspaceId,projectId:workspace.projectId,displayName:link.name,folderName:folderName(link.name)});
    if(made.id!==link.deviceWorkspaceId||made.canonicalPath!==link.devicePath){link.deviceWorkspaceId=made.id;link.devicePath=made.canonicalPath;await this.save();}
    return made;
  }
  private async place(hostId:string,payload:Record<string,unknown>){
    const answer=await this.deps.workerHub.request(hostId,"workspace.sync.prepare",payload,undefined,REQUEST_MS) as any;
    if(!answer?.ok)throw fault(String(answer?.code??"FAILED"),"The PC could not make the folder.");
    await this.deps.db.upsertWorkspaceRoot(answer.root);const old=await this.deps.db.getWorkspace(answer.workspace.id);
    return this.deps.db.upsertWorkspace({...answer.workspace,...(old?{projectId:old.projectId,displayName:old.displayName}:{}),hostId,archivedAt:null});
  }
  /** A place on the PC for work that has nothing to do with a server folder. */
  async general(displayName:string){
    const hostId=this.deps.deviceHostId();if(!hostId)throw fault("RUN_ON_PC_NODEVICE","No PC is linked.");
    const at=this.at(),projectId="pc-work";
    if(!(await this.deps.db.listProjects()).some((item:{id:string})=>item.id===projectId))await this.deps.db.upsertProject({id:projectId,name:displayName,slug:projectId,description:null,defaultProvider:null,createdAt:at,updatedAt:at,archivedAt:null});
    const workspace=await this.place(hostId,{workspaceId:this.state.generalWorkspaceId,projectId,displayName,folderName:folderName(displayName)});
    this.state.generalWorkspaceId=workspace.id;await this.save();return workspace;
  }

  private async active(accept:(task:DeckTask)=>Promise<boolean>|boolean,except:string|null){
    for(const task of await this.deps.db.listActiveTasks()){
      if(task.id===except||!await accept(task))continue;
      try{if(!ENDED.includes((await this.deps.refresh(task)).status))return true;}
      // A row left over from a lost connection stops counting only when its computer says there is no such session.
      catch(error){if(task.status!=="unknown"||!noTask(error))return true;}
    }
    return false;
  }
  async serverBusy(link:PcLink,except:string|null=null){
    for(const[folder,count]of this.serverStarts)if(count&&(!folder||overlap(folder,link.serverPath)))return true;
    return this.active(async task=>{
      if((task.executionHostId??LOCAL_HOST_ID)!==LOCAL_HOST_ID||reads(task))return false;
      const folder=task.cwd??(task.workspaceId?(await this.deps.db.getWorkspace(task.workspaceId))?.canonicalPath:null);return!folder||overlap(realPlace(folder),link.serverPath);
    },except);
  }
  async deviceBusy(link:PcLink,except:string|null=null){return Boolean(this.deviceStarts.get(link.id))||Boolean(link.deviceWorkspaceId)&&await this.active(task=>task.workspaceId===link.deviceWorkspaceId,except);}

  /** One step at a time per link. */
  private alone<T>(link:PcLink,job:()=>Promise<T>):Promise<T>{
    const next=(this.turns.get(link.id)??Promise.resolve()).then(job,job),settled=next.catch(()=>{});
    this.turns.set(link.id,settled);void settled.then(()=>{if(this.turns.get(link.id)===settled)this.turns.delete(link.id);});
    return next;
  }
  private baseFile(link:PcLink){return path.join(this.deps.directory,`${link.id}.json`);}
  private loadBase(link:PcLink):SyncBase{
    try{return baseFromJson(fs.readFileSync(this.baseFile(link),"utf8"));}
    // Without the record both sides are compared as if for the first time: nothing is deleted.
    catch(error){if((error as NodeJS.ErrnoException).code!=="ENOENT")this.deps.warn(error,"The record of a PC folder could not be read.");return new Map();}
  }
  private async saveBase(link:PcLink,base:SyncBase){await fs.promises.mkdir(this.deps.directory,{recursive:true,mode:0o700});const file=this.baseFile(link),temporary=`${file}.tmp`;await fs.promises.writeFile(temporary,baseToJson(base),{mode:0o600});await fs.promises.rename(temporary,file);}
  private sides(link:PcLink,home:string){return{server:new FolderFiles(link.serverPath,home,link.id),device:workerFolder(link.deviceWorkspaceId!,(command,payload,timeout)=>this.deps.workerHub.request(link.hostId,command,payload,undefined,timeout??REQUEST_MS))};}

  private async sync(link:PcLink,watch:SyncWatch={}){
    const runId=newRunId(),counts:Record<SideName,SyncCounts>={server:{copied:0,removed:0,bytes:0},device:{copied:0,removed:0,bytes:0}};
    let last:SyncProgress={phase:"comparing",files:0,totalFiles:0,bytes:0,totalBytes:0,to:null};
    this.syncing.set(link.id,last);
    const note=()=>{
      const moved=(side:SideName)=>counts[side].copied+counts[side].removed;
      link.history=link.history.filter(item=>this.now()-Date.parse(item.at)<HISTORY_MS);
      if(moved("server")||moved("device"))link.history.push({runId,at:this.at(),toServer:{copied:counts.server.copied,removed:counts.server.removed},toDevice:{copied:counts.device.copied,removed:counts.device.removed},undone:false});
    };
    try{
      // Asked anew every time: a container may have been started since the folder was chosen.
      const{home,real}=await this.serverFolder(link.serverWorkspaceId,link.path);link.serverPath=real;
      await this.prepare(link);
      const result=await syncFolders({...this.sides(link,home),linkId:link.id,base:this.loadBase(link),save:base=>this.saveBase(link,base),choices:link.choices,deleted:link.deleted,signal:watch.signal,runId,counts,guard:async()=>{await this.serverFolder(link.serverWorkspaceId,link.path);},
        progress:value=>{last=value;this.syncing.set(link.id,value);watch.progress?.(value);if(this.now()-this.shownAt>SHOW_EVERY_MS){this.shownAt=this.now();this.deps.changed();}}});
      note();Object.assign(link,{lastSyncedAt:this.at(),problem:null,choices:[],deleted:null,left:null,secrets:[...new Set([...result.server.skipped.secrets,...result.device.skipped.secrets])].slice(0,200),unread:{server:result.unread.server.slice(0,200),device:result.unread.device.slice(0,200)}});
      await this.save();return counts;
    }catch(error){
      note();
      if(last.phase==="copying")link.left={files:last.totalFiles-last.files,bytes:Math.max(0,last.totalBytes-last.bytes)};
      if(error instanceof SyncStop&&error.code!=="CANCELLED")link.problem={code:error.code,files:error.files.slice(0,50),conflicts:error.conflicts.slice(0,CONFLICTS_KEPT),deleted:error.deleted,at:this.at()};
      // Shown and tried again later, instead of every few seconds without a word.
      else if(!(error instanceof SyncStop)&&!offline(error)){const code=String((error as{code?:unknown}|null)?.code??""),params=(error as{errorParams?:{name?:string;path?:string}}|null)?.errorParams;link.problem={code:FOLDER_PROBLEMS.has(code)?code:"FAILED",files:params?.path?[`${params.name}: ${params.path}`]:[],conflicts:[],deleted:null,at:this.at()};}
      await this.save();throw error;
    }finally{this.syncing.delete(link.id);this.deps.changed();}
  }

  /** Makes both folders equal and leaves the server folder waiting for the work on the PC. */
  toDevice(link:PcLink,watch:SyncWatch={}){return this.alone(link,async()=>{
    // Closed before the question, so nothing can start on the server between it and the copy.
    this.syncing.set(link.id,{phase:"comparing",files:0,totalFiles:0,bytes:0,totalBytes:0,to:null});
    try{
    if(await this.serverBusy(link,null))throw fault("FOLDER_SERVER_BUSY","Another session is working in this folder on the server.");
    // Two copies of the same files on the PC would be worked on at once.
    const other=this.state.links.find(item=>item!==link&&item.onDevice&&!item.released&&overlap(item.serverPath,link.serverPath));if(other)throw fault("FOLDER_ON_PC","This folder is being worked on on the PC.",409,{errorParams:{name:other.name}});
    const counts=await this.sync(link,watch);link.onDevice=true;link.released=false;await this.save();return counts;
    }finally{this.syncing.delete(link.id);}
  });}
  /** Brings back what changed on the PC and opens the server folder again. */
  toServer(link:PcLink,watch:SyncWatch={}){return this.alone(link,async()=>{
    const counts=await this.sync(link,watch);if(link.onDevice)link.lastReturnedAt=this.at();
    if(!await this.deviceBusy(link)){link.onDevice=false;link.released=false;}
    await this.save();return counts;
  });}

  /** Every start in a PC folder passes here, whether it is a new session or the next request. */
  async deviceTurn<T>(workspaceId:string|null|undefined,start:()=>Promise<T>,ready=false):Promise<T>{
    const link=this.onDevice(workspaceId);
    if(!link||!link.lastSyncedAt)return start();
    if(!ready){
      if(link.problem&&QUESTIONS.has(link.problem.code))throw fault("FOLDER_QUESTION","Files of this folder changed on both computers. Choose which to keep first.");
      // Beside a session that is already at work the files stay as they are.
      if(!await this.deviceBusy(link)){
        const equal=this.toDevice(link).catch(error=>{throw this.explain(error);});let timer:NodeJS.Timeout|undefined;
        try{await Promise.race([equal,new Promise((_,reject)=>{timer=setTimeout(()=>reject(fault("FOLDER_SYNCING","The files are still being copied. Send the request again in a moment.")),TURN_WAIT_MS);})]);}finally{clearTimeout(timer);equal.catch(()=>{});}
      }
    }
    return this.counted(this.deviceStarts,link.id,async()=>{if(!link.onDevice||link.released){link.onDevice=true;link.released=false;await this.save();}return start();});
  }
  /** Every start on the server passes here. Reading is always possible. */
  async serverTurn<T>(folder:string|null|undefined,readOnly:boolean,start:()=>Promise<T>):Promise<T>{
    if(readOnly)return start();
    // Without a known folder it could be any of them.
    const real=folder?realPlace(folder):"",taken=this.state.links.find(link=>(!real||overlap(real,link.serverPath))&&(link.onDevice&&!link.released||this.syncing.has(link.id)));
    if(taken)throw fault(taken.onDevice?"FOLDER_ON_PC":"FOLDER_SYNCING","This folder is being worked on on the PC.",409,{errorParams:{name:taken.name}});
    return this.counted(this.serverStarts,real,start);
  }
  private async counted<T>(map:Map<string,number>,key:string,start:()=>Promise<T>){map.set(key,(map.get(key)??0)+1);try{return await start();}finally{const left=map.get(key)!-1;if(left)map.set(key,left);else map.delete(key);}}
  private explain(error:unknown){return error instanceof SyncStop?fault(QUESTIONS.has(error.code)?"FOLDER_QUESTION":`FOLDER_${error.code}`,"The folder on the PC could not be brought up to date.",409,{errorParams:{files:error.files.slice(0,3).join(", ")}}):error;}

  /** Brings finished work back. Runs every few seconds, so it also goes on after a restart or a lost connection. */
  async tick(moving:(linkId:string)=>boolean){
    if(this.ticking)return;this.ticking=true;
    try{
      if(this.now()-this.purgedAt>6*60*60_000){this.purgedAt=this.now();for(const link of this.state.links)try{const{home,real}=await this.serverFolder(link.serverWorkspaceId,link.path);new FolderFiles(real,home,link.id).purge(this.now());}catch{/* the folder is gone */}}
      for(const link of [...this.state.links]){
        if(!link.onDevice||this.syncing.has(link.id)||moving(link.id)||!this.deps.workerHub.isOnline(link.hostId))continue;
        if(link.problem&&(QUESTIONS.has(link.problem.code)||this.now()-Date.parse(link.problem.at)<RETRY_MS))continue;
        if(await this.deviceBusy(link)||link.released&&await this.serverBusy(link))continue;
        await this.toServer(link).catch(error=>{if(!(error instanceof SyncStop)&&!offline(error)&&!known(error))this.deps.warn(error,"Files could not be brought back from the PC.");});
      }
    }finally{this.ticking=false;}
  }

  async resolve(id:string,answer:{choices:Array<{path:string;use:SideName}>;rest?:SideName|null;deleted?:"apply"|"restore"|null}){
    const link=this.get(id),problem=link.problem;if(!problem||!QUESTIONS.has(problem.code))throw fault("FOLDER_NO_QUESTION","There is nothing to choose any more.");
    const picked=new Map(answer.choices.map(item=>[item.path,item.use]));
    if(problem.code==="CONFLICT"){
      const choices=problem.conflicts.flatMap(item=>{const use=picked.get(item.path)??answer.rest;return use?[{...item,use}]:[];});
      if(choices.length!==problem.conflicts.length)throw fault("FOLDER_CHOICE_MISSING","Choose a version for every file.",400);
      link.choices=choices;
    }else{if(!answer.deleted)throw fault("FOLDER_CHOICE_MISSING","Choose what to do with the deleted files.",400);link.deleted=answer.deleted;}
    link.problem=null;await this.save();return link;
  }
  /** The owner does not want to wait for the PC. Its changes are compared when it returns. */
  async release(id:string){const link=this.get(id);if(link.onDevice){link.released=true;await this.save();}return link;}
  /** Compares now, without a session. */
  async syncNow(id:string){
    const link=this.get(id);if(!this.deps.workerHub.isOnline(link.hostId))throw fault("HOST_OFFLINE","The PC is offline.",503);
    if(await this.serverBusy(link)||await this.deviceBusy(link))throw fault("FOLDER_BUSY","A session is working in this folder.");
    void this.toServer(link).catch(error=>{if(!(error instanceof SyncStop)&&!known(error))this.deps.warn(error,"A PC folder could not be compared.");});return link;
  }
  async undo(id:string,runId:string){
    const link=this.get(id);
    return this.alone(link,async()=>{
      const row=link.history.find(item=>item.runId===runId&&!item.undone);if(!row)throw fault("FOLDER_UNDO_GONE","This change can no longer be undone.");
      if(link.onDevice||await this.serverBusy(link)||await this.deviceBusy(link))throw fault("FOLDER_BUSY","A session is working in this folder.");
      const onServer=row.toServer.copied+row.toServer.removed>0,onDevice=row.toDevice.copied+row.toDevice.removed>0;
      if(onDevice&&!this.deps.workerHub.isOnline(link.hostId))throw fault("HOST_OFFLINE","The PC is offline.",503);
      const{home,real}=await this.serverFolder(link.serverWorkspaceId,link.path);link.serverPath=real;
      const sides=this.sides(link,home),undoId=newRunId(),done={restored:0,left:[] as string[]},add=(value:{restored:number;left:string[]})=>{done.restored+=value.restored;done.left.push(...value.left);return value.restored;};
      this.syncing.set(link.id,{phase:"copying",files:0,totalFiles:0,bytes:0,totalBytes:0,to:null});
      try{
        const device=onDevice?add(await sides.device.undo(runId,undoId)):0,server=onServer?add(await sides.server.undo(runId,undoId)):0;
        row.undone=done.left.length===0;
        if(server||device)link.history.push({runId:undoId,at:this.at(),toServer:{copied:server,removed:0},toDevice:{copied:device,removed:0},undone:false});
      }finally{this.syncing.delete(link.id);await this.save();}
      return{restored:done.restored,left:done.left.slice(0,50)};
    });
  }
  /** Ends the link. The files stay on both computers. */
  async forget(id:string){
    const link=this.get(id);if(link.onDevice&&!link.released||this.syncing.has(id))throw fault("FOLDER_ON_PC","This folder is being worked on on the PC.",409,{errorParams:{name:link.name}});
    this.state.links=this.state.links.filter(item=>item!==link);await this.save();fs.rmSync(this.baseFile(link),{force:true});
  }
  view():PcFolderView[]{return this.state.links.filter(link=>link.hostId===this.deps.deviceHostId()).map(link=>({
    id:link.id,serverWorkspaceId:link.serverWorkspaceId,path:link.path,deviceWorkspaceId:link.deviceWorkspaceId,name:link.name,devicePath:link.devicePath,onDevice:link.onDevice,released:link.released,lastSyncedAt:link.lastSyncedAt,lastReturnedAt:link.lastReturnedAt,
    problem:link.problem&&{code:link.problem.code,files:link.problem.files,conflicts:link.problem.conflicts.slice(0,CONFLICTS_SHOWN),conflictCount:link.problem.conflicts.length,deleted:link.problem.deleted,at:link.problem.at},
    progress:this.syncing.get(link.id)??null,left:link.left,secrets:link.secrets,unread:link.unread,history:link.history.filter(item=>this.now()-Date.parse(item.at)<HISTORY_MS).slice(-10).reverse()
  }));}
}
