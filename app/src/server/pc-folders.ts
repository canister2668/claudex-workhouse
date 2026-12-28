import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { foldersOverlap as overlap, liesIn, mountsAt, realPlace, type ContainerMount } from "./container-mounts.js";
import type { DeckDatabase } from "./db/client.js";
import { ASIDE_FOLDER, FolderFiles, newRunId, sameStat, type ChangeItem, type FileStat, type Scan, type SyncFolder } from "./folder-sync-files.js";
import { holdBack, heldSize, type HeldFile } from "./folder-hold.js";
import { allowedPath, databaseFile, databaseFolder, dockerFolder, folderName, leftFolder, secretFile, secretFolder, SYNC_CONTAINER } from "./folder-sync-rules.js";
import { workerFolder } from "./folder-sync-worker.js";
import { baseFromJson, baseToJson, SyncStop, syncFolders, type Choice, type Conflict, type SideName, type SyncBase, type SyncCounts, type SyncProgress } from "./folder-sync.js";
import { LOCAL_HOST_ID } from "./host-workspaces.js";
import { folderOnDevice, type FolderHistory, type PcFolderView } from "./run-on-pc-rules.js";
import type { DeckTask, Workspace } from "./types.js";
import type { WorkerHub } from "./worker-hub.js";

// Which folder of the server has a copy on the PC, who may write in it now, and
// when its files come back. A turn on the PC starts with equal folders and its
// changes return when it ends; in between no session of the server starts in it.
// A session in a folder that holds it, usually the whole workspace, may go on:
// it is told to leave the folder alone, and the comparison at the return keeps
// both versions when it did not.
//
// The server's folder is the original. Only what a session did on the PC comes
// back from there; every start and every other comparison takes the server's
// version, and what else had changed in the copy is set aside and reported.
//
// Folders of one workspace can lie in one tree on the PC, at the same relative
// places as on the server. A task there takes several of them, all or none, and
// may have others beside them for reading.
export const FOLDERS_SETTING_KEY="pc-folders.v1",/** Kept apart: an older version would take a folder of the tree for the whole tree. */TREES_SETTING_KEY="pc-folder-trees.v1",OLD_PAIRS_SETTING_KEY="workspace-pairs.v1";
export type PcLink={
  id:string;hostId:string;serverWorkspaceId:string;path:string;serverPath:string;deviceWorkspaceId:string|null;devicePath:string|null;name:string;createdAt:string;
  onDevice:boolean;released:boolean;lastSyncedAt:string|null;lastReturnedAt:string|null;
  problem:{code:string;files:string[];conflicts:Conflict[];deleted:{side:SideName;count:number}|null;at:string}|null;
  choices:Choice[];deleted:"apply"|"restore"|null;left:{files:number;bytes:number}|null;secrets:string[];unread:Record<SideName,string[]>;history:FolderHistory[];
  /** Large files that stayed on the server; the list itself lies beside the record. `whole` sends them all. */
  held?:{files:number;bytes:number}|null;whole?:boolean;
  /** Lies in the tree of its workspace, at its own relative place. */
  tree?:boolean;
  /** Single files at the top of the workspace, for reading; `path` is "". */
  only?:string[];
  /** A task has worked in it; otherwise it was only sent along for reading. */
  taken?:boolean;
  /** Changes of the copy that belonged to no session, until the owner has seen them. */
  aside?:SetAside[];
};
export type SetAside={runId:string;at:string;count:number;files:string[]};
type State={version:1;links:PcLink[];generalWorkspaceId:string|null};
type Tree={workspaceId:string;path:string};
/** `tasks`: the folders each task in a tree works in. */
type TreeState={version:1;links:PcLink[];trees:Record<string,Tree>;tasks:Record<string,string[]>;/** What goes along for reading, by task. */reads:Record<string,string[]>};
/** Instructions for agents. They hold for every folder below. */
const TOP_FILES=["AGENTS.md","CLAUDE.md","GEMINI.md"],ASIDE_NAMES=50;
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
  /** Whether tasks on that computer can ask for a file. Without it nothing is held back. */
  canFetch?(hostId:string):Promise<boolean>;
  /** Whether that computer can set files aside and hold several folders in one workspace. */
  canSetAside?(hostId:string):Promise<boolean>;
  /** Files a session has changed so far, absolute or relative to its folder. */
  changedFiles?(task:DeckTask):string[];
  /** Commands it ran and files it opened, one text for each step. */
  steps?(task:DeckTask):string[];
  directory:string;changed():void;warn(error:unknown,message:string):void;
  now?:()=>number;
};
const QUESTIONS=new Set(["CONFLICT","MANY_DELETED"]),ENDED=["completed","failed","stopped","cancelled"];
const HISTORY_MS=7*24*60*60_000,CONFLICTS_KEPT=5_000,CONFLICTS_SHOWN=200,RETRY_MS=60_000,TURN_WAIT_MS=45_000,REQUEST_MS=60_000,SHOW_EVERY_MS=500;
const PIECE_BYTES=480*1024,FETCH_FILES=500,FETCH_BYTES=1024*1024*1024,REFERENCE_BYTES=200*1024*1024,LISTED=300;
/** What one task may hold, and how much may be copied while it is at work. */
const TASK_FOLDERS=8,ADD_FILES=20_000,ADD_BYTES=500*1024*1024;
const fault=(code:string,message:string,statusCode=409,extra:object={})=>Object.assign(new Error(message),{code,statusCode,...extra});
const reads=(task:Pick<DeckTask,"permissionProfile"|"metadata">)=>task.permissionProfile===":read-only"||task.metadata?.workMode==="plan";
/** Folders the NAS system keeps for itself, and a whole volume. */
const systemFolder=(folder:string)=>/^\/volume\d+(?:\/@.*)?$/.test(folder)||path.dirname(folder)===folder;
/** The one error that says a session is really gone. */
const noTask=(error:unknown)=>/\b(?:task|session|thread) not found/i.test(error instanceof Error?error.message:"");
const FOLDER_PROBLEMS=new Set(["FOLDER_LIVE","FOLDER_CONTAINER","FOLDER_DOCKER_DENIED","FOLDER_DOCKER_UNKNOWN","FOLDER_GONE","FOLDER_NOT_ALLOWED","SPACE_TAKEN","WORKER_OUTDATED"]);
const known=(error:unknown)=>FOLDER_PROBLEMS.has(String((error as{code?:unknown}|null)?.code??""));
/** Whether a command names this folder, alone or as part of a path. */
const names=(step:string,name:string)=>{for(let at=step.indexOf(name);at>=0;at=step.indexOf(name,at+1))if(!/[\p{L}\p{N}_-]/u.test(step[at-1]??" ")&&!/[\p{L}\p{N}_-]/u.test(step[at+name.length]??" "))return true;return false;};
/** Descriptions of services. Their folder belongs to one that may be running. */
const COMPOSE=/^(?:docker-)?compose(?:\.[\w.-]+)?\.ya?ml$/i;
const meet=(left:string,right:string)=>liesIn(left,right)||liesIn(right,left);
const offline=(error:unknown)=>["HOST_OFFLINE","WORKER_TIMEOUT"].includes(String((error as {code?:unknown}|null)?.code??""));
/** `setAside`: what lay there on the PC before and differed from the server. */
export type AddedFolder={folder:string;already:boolean;held:{files:number;bytes:number}|null;secrets:string[];setAside:Array<{files:string[];place:string}>};
export type SyncWatch={signal?:AbortSignal;progress?(value:SyncProgress):void};

export class PcFolders{
  private readonly turns=new Map<string,Promise<unknown>>();private readonly syncing=new Map<string,SyncProgress>();
  /** Starts that have no task row yet. */
  private readonly serverStarts=new Map<string,number>();private readonly deviceStarts=new Map<string,number>();
  private readonly now:()=>number;private saving:Promise<unknown>=Promise.resolve();private readonly returning=new Set<string>();private shownAt=0;private purgedAt=0;
  /** Taken together for one task: closed from the first question until all of them are there. */
  private readonly taking=new Set<string>();private readonly making=new Map<string,Promise<unknown>>();
  private constructor(private readonly deps:PcFoldersDependencies,private readonly state:State,private readonly inTrees:TreeState){this.now=deps.now??Date.now;}

  static async open(deps:PcFoldersDependencies){
    // Read without a fallback: without it a folder that is in use on the PC would look free.
    const saved=(await deps.db.getSystemSetting(FOLDERS_SETTING_KEY))?.value as State|undefined;
    const trees=(await deps.db.getSystemSetting(TREES_SETTING_KEY))?.value as TreeState|undefined;
    if(trees&&(trees.version!==1||!Array.isArray(trees.links)))throw new Error("The list of folder trees on the PC has an unknown form.");
    const inTrees:TreeState={version:1,links:trees?.links??[],trees:trees?.trees??{},tasks:trees?.tasks??{},reads:trees?.reads??{}};
    if(saved?.version===1&&Array.isArray(saved.links)){for(const link of saved.links)link.unread??={server:[],device:[]};return new PcFolders(deps,{...saved,links:[...saved.links,...inTrees.links]},inTrees);}
    if(saved)throw new Error("The list of folders on the PC has an unknown form.");
    const folders=new PcFolders(deps,{version:1,links:[...inTrees.links],generalWorkspaceId:null},inTrees),pairs=(await deps.db.getSystemSetting(OLD_PAIRS_SETTING_KEY).catch(()=>null))?.value;
    // Pairs chosen by hand before go on as links; nothing is compared until one is used.
    for(const pair of Array.isArray(pairs)?pairs:[])try{
      const server=await deps.requireWorkspace(String(pair.serverWorkspaceId),LOCAL_HOST_ID),device=await deps.requireWorkspace(String(pair.deviceWorkspaceId));
      folders.state.links.push({...folders.newLink(server,"",server.canonicalPath,device.hostId),deviceWorkspaceId:device.id,devicePath:device.canonicalPath});
    }catch{/* one of the two folders is gone */}
    if(folders.state.links.length>inTrees.links.length)await folders.save();
    return folders;
  }
  private newLink(workspace:Workspace,folder:string,serverPath:string,hostId:string):PcLink{return{id:crypto.randomUUID(),hostId,serverWorkspaceId:workspace.id,path:folder,serverPath,deviceWorkspaceId:null,devicePath:null,name:folder?`${workspace.displayName} - ${folder.split("/").at(-1)}`:workspace.displayName,createdAt:this.at(),onDevice:false,released:false,lastSyncedAt:null,lastReturnedAt:null,problem:null,choices:[],deleted:null,left:null,secrets:[],unread:{server:[],device:[]},history:[]};}
  private at(){return new Date(this.now()).toISOString();}
  private save(){
    const copy=structuredClone({...this.state,links:this.state.links.filter(item=>!item.tree)}),trees=structuredClone({...this.inTrees,links:this.state.links.filter(item=>item.tree)}),used=trees.links.length||Object.keys(trees.trees).length;
    const saved=this.saving.catch(()=>{}).then(async()=>{if(used)await this.deps.db.putSystemSetting(TREES_SETTING_KEY,trees,this.at());await this.deps.db.putSystemSetting(FOLDERS_SETTING_KEY,copy,this.at());});this.saving=saved;this.deps.changed();return saved.then(()=>{});
  }
  /** Nothing may start in it on the server, and no other task may take it. Sending it along for reading closes nothing. */
  private closed(id:string){return this.taking.has(id)||this.syncing.has(id)&&!this.reading.has(id);}
  private readonly reading=new Set<string>();

  links(){return this.state.links;}
  syncingCount(){return this.syncing.size;}
  get(id:string){const link=this.state.links.find(item=>item.id===id);if(!link)throw fault("FOLDER_NOT_FOUND","This folder is not linked to the PC.",404);return link;}
  /** The one folder that is this whole workspace of the PC. In a tree the task decides: `linksOf`. */
  onDevice(workspaceId:string|null|undefined){return folderOnDevice(this.state.links.filter(item=>!item.tree),workspaceId);}
  isTree(workspaceId:string|null|undefined){return Boolean(workspaceId)&&Object.values(this.inTrees.trees).some(item=>item.workspaceId===workspaceId);}
  /** The folders a task works in, the main one first. */
  linksOf(task:{id:string;workspaceId?:string|null}):PcLink[]{
    if(!this.isTree(task.workspaceId)){const link=this.onDevice(task.workspaceId);return link?[link]:[];}
    return(this.inTrees.tasks[task.id]??[]).flatMap(id=>this.state.links.find(item=>item.id===id)??[]);
  }
  /** Written down before the task starts, so its files are never without an owner. */
  async hold(taskId:string,links:readonly PcLink[],reads:readonly string[]=[]){this.inTrees.tasks[taskId]=links.map(item=>item.id);if(reads.length)this.inTrees.reads[taskId]=[...reads];else delete this.inTrees.reads[taskId];await this.save();}
  /** A copy of a session works in the same folders. */
  async follow(from:{id:string},to:{id:string}){const ids=this.inTrees.tasks[from.id];if(ids){const reads=this.inTrees.reads[from.id];this.inTrees.tasks[to.id]=[...ids];if(reads)this.inTrees.reads[to.id]=[...reads];await this.save();}}
  find(workspaceId:string,folder="",tree=false){return this.state.links.find(item=>item.serverWorkspaceId===workspaceId&&item.path===folder&&Boolean(item.tree)===tree&&!item.only&&item.hostId===this.deps.deviceHostId())??null;}
  async canSetAside(hostId=this.deps.deviceHostId()){return hostId?await this.deps.canSetAside?.(hostId).catch(()=>false)??false:false;}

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
  async workspaceRoot(workspaceId:string){return{real:fs.realpathSync((await this.deps.requireWorkspace(workspaceId,LOCAL_HOST_ID)).canonicalPath)};}
  async preview(workspaceId:string,folder:string,tree=false){
    const{home,real,readBy}=await this.serverFolder(workspaceId,folder),{files,skipped}=await new FolderFiles(real,home).scan(AbortSignal.timeout(90_000)),link=this.find(workspaceId,folder,tree);
    if(skipped.service.includes("."))throw fault("FOLDER_LIVE","This folder belongs to a running service.");
    let bytes=0;for(const stat of files.values())bytes+=stat.size;
    const sent=link?this.loadBase(link):new Map(),hostId=this.deps.deviceHostId(),held=link?.whole||!hostId||!await this.mayHold(hostId)?new Map<string,number>():holdBack(new Map([...files].filter(([file])=>!sent.has(file)))),later=[...held].map(([file,size])=>({path:file,size})).sort((left,right)=>right.size-left.size);
    const short=(list:string[])=>({count:list.length,names:list.slice(0,30)});
    return{files:files.size,bytes,held:{...heldSize(later),names:later.slice(0,30).map(item=>item.path)},secrets:short(skipped.secrets),service:short(skipped.service),folders:short(skipped.folders),links:short([...skipped.links,...skipped.other]),unread:short(skipped.unread),readBy:short(readBy),lastSyncedAt:link?.lastSyncedAt??null};
  }
  async ensure(workspaceId:string,folder:string,tree=false){
    const{workspace,real}=await this.serverFolder(workspaceId,folder),hostId=this.deps.deviceHostId();if(!hostId)throw fault("RUN_ON_PC_NODEVICE","No PC is linked.");
    const known=this.find(workspaceId,folder,tree);if(known){known.serverPath=real;return known;}
    const link:PcLink={...this.newLink(workspace,folder,real,hostId),...(tree?{tree}:{})};this.state.links.push(link);await this.save();return link;
  }
  /** The instructions at the top of the workspace, when it has any. */
  private async topFiles(workspaceId:string){
    const hostId=this.deps.deviceHostId();if(!hostId)return null;
    const workspace=await this.deps.requireWorkspace(workspaceId,LOCAL_HOST_ID),home=fs.realpathSync(workspace.canonicalPath),known=this.state.links.find(item=>item.only&&item.serverWorkspaceId===workspaceId&&item.hostId===hostId);
    if(known)return known;
    if(!TOP_FILES.some(name=>fs.lstatSync(path.join(home,name),{throwIfNoEntry:false})?.isFile()))return null;
    const link:PcLink={...this.newLink(workspace,"",home,hostId),tree:true,only:[...TOP_FILES]};this.state.links.push(link);await this.save();return link;
  }

  /** Drops links that were chosen but never used. */
  async tidy(wanted:(linkId:string)=>boolean){const kept=this.state.links.filter(link=>link.deviceWorkspaceId||this.syncing.has(link.id)||this.taking.has(link.id)||wanted(link.id));if(kept.length!==this.state.links.length){this.state.links=kept;await this.save();}}

  /** Makes the folder on the PC the first time, and again when it was removed there. */
  async prepare(link:PcLink){
    const workspace=await this.deps.requireWorkspace(link.serverWorkspaceId,LOCAL_HOST_ID);
    if(link.tree){
      const made=await this.tree(link.hostId,workspace),inner=made.canonicalPath+(link.path?`/${link.path}`:"");
      if(made.id!==link.deviceWorkspaceId||inner!==link.devicePath){link.deviceWorkspaceId=made.id;link.devicePath=inner;await this.save();}
      return made;
    }
    const made=await this.place(link.hostId,{workspaceId:link.deviceWorkspaceId,projectId:workspace.projectId,displayName:link.name,folderName:folderName(link.name)});
    if(made.id!==link.deviceWorkspaceId||made.canonicalPath!==link.devicePath){link.deviceWorkspaceId=made.id;link.devicePath=made.canonicalPath;await this.save();}
    return made;
  }
  /** The one place on the PC that holds folders of this workspace. Several tasks can ask for it at once. */
  private tree(hostId:string,workspace:Workspace):Promise<Workspace>{
    const key=`${hostId}:${workspace.id}`,job=(this.making.get(key)??Promise.resolve()).catch(()=>{}).then(async()=>{
      const known=this.inTrees.trees[key],made=await this.place(hostId,{workspaceId:known?.workspaceId??null,projectId:workspace.projectId,displayName:workspace.displayName,folderName:folderName(workspace.displayName)});
      if(known?.workspaceId!==made.id||known.path!==made.canonicalPath){this.inTrees.trees[key]={workspaceId:made.id,path:made.canonicalPath};await this.save();}
      return made;
    });
    this.making.set(key,job);return job;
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
  /** Sessions at work in this folder. One that works anywhere else counts when it has changed something here, or while the owner has opened this one for it. */
  async serverBusy(link:PcLink,except:string|null=null){
    const at=(folder:string)=>!folder||(link.released?meet(folder,link.serverPath):liesIn(link.serverPath,folder));
    for(const[folder,count]of this.serverStarts)if(count&&at(folder))return true;
    return this.active(async task=>{
      if((task.executionHostId??LOCAL_HOST_ID)!==LOCAL_HOST_ID||reads(task))return false;
      const folder=task.cwd??(task.workspaceId?(await this.deps.db.getWorkspace(task.workspaceId))?.canonicalPath:null);if(at(folder??""))return true;
      const around=realPlace(folder!);
      return(this.deps.changedFiles?.(task)??[]).some(file=>liesIn(link.serverPath,path.resolve(around,file)))||await this.changedByCommand(link,task);
    },except);
  }
  /** A command does not say what it wrote. It counts when it names the folder and files there have changed since the session began. */
  private async changedByCommand(link:PcLink,task:DeckTask){
    const since=Date.parse(task.createdAt??""),name=path.basename(link.serverPath).normalize("NFC");
    if(link.only||!Number.isFinite(since)||!(this.deps.steps?.(task)??[]).some(step=>names(step.normalize("NFC"),name)))return false;
    // Files that came from the PC are new as well, but they are as the record says.
    const base=this.loadBase(link),{real:home}=await this.workspaceRoot(link.serverWorkspaceId),{files}=await new FolderFiles(link.serverPath,home).scan(AbortSignal.timeout(90_000));
    for(const[file,stat]of files)if(stat.mtimeMs>=since&&!sameStat(base.get(file)?.server,stat))return true;
    // A deleted file leaves its trace in the folder it was in.
    for(const file of base.keys())if(!files.has(file)&&(fs.statSync(path.dirname(path.join(link.serverPath,file)),{throwIfNoEntry:false})?.mtimeMs??Infinity)>=since)return true;
    return false;
  }
  async deviceBusy(link:PcLink,except:string|null=null){return Boolean(this.deviceStarts.get(link.id))||Boolean(link.deviceWorkspaceId)&&await this.active(task=>task.workspaceId===link.deviceWorkspaceId&&(!link.tree||(this.inTrees.tasks[task.id]?.includes(link.id)??true)),except);}

  /** One step at a time per link, for several at once. Always in the same order, so two tasks cannot wait for each other. */
  private aloneAll<T>(links:readonly PcLink[],job:()=>Promise<T>):Promise<T>{
    return[...new Set(links)].sort((left,right)=>left.id<right.id?1:-1).reduce<()=>Promise<T>>((next,link)=>()=>this.alone(link,next),job)();
  }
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
  private sides(link:PcLink,home:string,canSetAside=false):{server:SyncFolder;device:SyncFolder}{
    const server:SyncFolder=new FolderFiles(link.serverPath,home,link.id),{aside,...device}=workerFolder(link.deviceWorkspaceId!,(command,payload,timeout)=>this.deps.workerHub.request(link.hostId,command,payload,undefined,timeout??REQUEST_MS),link.tree?{folder:link.path,area:link.id}:undefined);
    const sides={server,device:canSetAside?{...device,aside}:device as SyncFolder};if(!link.only)return sides;
    // Only these files exist for the comparison. The rest of both folders is not looked at.
    const names=link.only,look=(side:SyncFolder)=>async():Promise<Scan>=>{
      const files=new Map<string,FileStat>(),unread:string[]=[];(await side.read(names.map(file=>({path:file,offset:0,length:0})))).forEach((answer,index)=>{if("stat" in answer)files.set(names[index]!,answer.stat);else if(answer.code!=="MISSING")unread.push(names[index]!);});
      return{files,freeBytes:Number.MAX_SAFE_INTEGER,linkId:link.id,skipped:{secrets:[],service:[],folders:[],links:[],other:[],unread}};
    };
    const only=(side:SyncFolder):SyncFolder=>({scan:look(side),hash:list=>side.hash(list),gone:(id,list)=>side.gone(id,list),read:items=>side.read(items),write:(id,items)=>side.write(id,items),change:(id,items)=>side.change(id,items),settle:id=>side.settle(id),undo:(id,undo)=>side.undo(id,undo),...(side.aside?{aside:(id:string,items:ChangeItem[])=>side.aside!(id,items)}:{})});
    return{server:only(sides.server),device:only(sides.device)};
  }

  private async sync(link:PcLink,watch:SyncWatch={}){
    const runId=newRunId(),counts:Record<SideName,SyncCounts>={server:{copied:0,removed:0,bytes:0},device:{copied:0,removed:0,bytes:0}};
    let last:SyncProgress={phase:"comparing",files:0,totalFiles:0,bytes:0,totalBytes:0,to:null};
    this.syncing.set(link.id,last);
    // What a session did there comes back. Anything else on the PC belongs to nobody: the server's version counts.
    const leftovers:string[]=[];let found:SetAside|null=null;
    const serverFirst=link.onDevice||link.choices.length?null:{moved:leftovers,before:async(files:string[])=>{found={runId,at:this.at(),count:files.length,files:files.slice(0,ASIDE_NAMES)};link.aside=[...link.aside??[],found];await this.save();}};
    const note=(sure=true)=>{
      if(found&&sure){if(leftovers.length)Object.assign(found,{count:leftovers.length,files:leftovers.slice(0,ASIDE_NAMES)});else link.aside=link.aside!.filter(item=>item!==found);}
      const moved=(side:SideName)=>counts[side].copied+counts[side].removed;
      link.history=link.history.filter(item=>this.now()-Date.parse(item.at)<HISTORY_MS);
      if(moved("server")||moved("device"))link.history.push({runId,at:this.at(),toServer:{copied:counts.server.copied,removed:counts.server.removed},toDevice:{copied:counts.device.copied,removed:counts.device.removed},undone:false});
    };
    try{
      // Asked anew every time: a container may have been started since the folder was chosen.
      const{home,real}=link.only?await this.workspaceRoot(link.serverWorkspaceId).then(({real})=>({home:real,real})):await this.serverFolder(link.serverWorkspaceId,link.path);link.serverPath=real;
      const canSetAside=await this.canSetAside(link.hostId);
      if(link.tree&&!canSetAside)throw fault("WORKER_OUTDATED","The Worker on the PC has to be updated first.");
      await this.prepare(link);
      const hold=!link.whole&&await this.mayHold(link.hostId)?holdBack:undefined;
      const result=await syncFolders({hold,serverFirst,...this.sides(link,home,canSetAside),linkId:link.id,base:this.loadBase(link),save:base=>this.saveBase(link,base),choices:link.choices,deleted:link.deleted,signal:watch.signal,runId,counts,guard:async()=>{await this.serverFolder(link.serverWorkspaceId,link.path);},
        progress:value=>{last=value;this.syncing.set(link.id,value);watch.progress?.(value);if(this.now()-this.shownAt>SHOW_EVERY_MS){this.shownAt=this.now();this.deps.changed();}}});
      const held=[...result.held].map(([file,size])=>({path:file,size}));await this.saveHeld(link,held);this.free.set(link.id,result.device.freeBytes);
      note();Object.assign(link,{held:held.length?heldSize(held):null,lastSyncedAt:this.at(),problem:null,choices:[],deleted:null,left:null,secrets:[...new Set([...result.server.skipped.secrets,...result.device.skipped.secrets])].slice(0,200),unread:{server:result.unread.server.slice(0,200),device:result.unread.device.slice(0,200)}});
      await this.save();return counts;
    }catch(error){
      // Without an answer the files may have been moved all the same.
      note(!offline(error));
      if(last.phase==="copying")link.left={files:last.totalFiles-last.files,bytes:Math.max(0,last.totalBytes-last.bytes)};
      if(error instanceof SyncStop&&error.code!=="CANCELLED")link.problem={code:error.code,files:error.files.slice(0,50),conflicts:error.conflicts.slice(0,CONFLICTS_KEPT),deleted:error.deleted,at:this.at()};
      // Shown and tried again later, instead of every few seconds without a word.
      else if(!(error instanceof SyncStop)&&!offline(error)){const code=String((error as{code?:unknown}|null)?.code??""),params=(error as{errorParams?:{name?:string;path?:string}}|null)?.errorParams;link.problem={code:FOLDER_PROBLEMS.has(code)?code:"FAILED",files:params?.path?[`${params.name}: ${params.path}`]:[],conflicts:[],deleted:null,at:this.at()};}
      await this.save();throw error;
    }finally{if(this.taking.has(link.id))this.syncing.set(link.id,{phase:"comparing",files:0,totalFiles:0,bytes:0,totalBytes:0,to:null});else this.syncing.delete(link.id);this.deps.changed();}
  }

  private mayHold(hostId:string){return this.deps.canFetch?.(hostId).catch(()=>false)??Promise.resolve(false);}
  private readonly free=new Map<string,number>();
  private heldFile(link:PcLink){return path.join(this.deps.directory,`${link.id}.held.json`);}
  private async saveHeld(link:PcLink,held:HeldFile[]){
    if(!held.length){await fs.promises.rm(this.heldFile(link),{force:true});return;}
    await fs.promises.mkdir(this.deps.directory,{recursive:true,mode:0o700});const temporary=`${this.heldFile(link)}.tmp`;await fs.promises.writeFile(temporary,JSON.stringify(held),{mode:0o600});await fs.promises.rename(temporary,this.heldFile(link));
  }
  /** Large files that are still only on the server. */
  held(link:PcLink):HeldFile[]{if(!link.held)return[];try{return JSON.parse(fs.readFileSync(this.heldFile(link),"utf8"));}catch{return[];}}
  /** Brings files that were held back into the folder on the PC. A name can be a file or a folder. */
  fetchHeld(link:PcLink,names:string[]){return this.alone(link,async()=>{
    const all=this.held(link),wanted=all.filter(item=>names.some(name=>name==="."||item.path===name||item.path.startsWith(`${name}/`))),unknown=names.filter(name=>name!=="."&&!all.some(item=>item.path===name||item.path.startsWith(`${name}/`)));
    const part:HeldFile[]=[];let bytes=0;for(const item of wanted){if(part.length>=FETCH_FILES||part.length&&bytes+item.size>FETCH_BYTES)break;part.push(item);bytes+=item.size;}
    const answer={fetched:[] as string[],notFetched:[] as string[],unknown,stillWaiting:wanted.length-part.length};if(!part.length)return answer;
    const{home,real}=await this.serverFolder(link.serverWorkspaceId,link.path);link.serverPath=real;
    const{server,device}=this.sides(link,home),paths=part.map(item=>item.path),stats=await server.read(paths.map(file=>({path:file,offset:0,length:0}))),files=new Map<string,FileStat>();
    // Something of that name on the PC stays as it is; the next comparison asks about it.
    for(let index=0;index<paths.length;index+=200)(await device.gone(link.id,paths.slice(index,index+200))).forEach((seen,at)=>{const stat=stats[index+at]!;if(seen==="missing"&&"stat" in stat)files.set(paths[index+at]!,stat.stat);});
    // Compared apart from the rest: a record of these files alone, joined to the whole one.
    const base=this.loadBase(link),empty=(files:Map<string,FileStat>,freeBytes:number)=>async():Promise<Scan>=>({files,freeBytes,linkId:link.id,skipped:{secrets:[],service:[],folders:[],links:[],other:[],unread:[]}});
    const counts:Record<SideName,SyncCounts>={server:{copied:0,removed:0,bytes:0},device:{copied:0,removed:0,bytes:0}},arrived:SyncBase=new Map();
    this.syncing.set(link.id,{phase:"copying",files:0,totalFiles:files.size,bytes:0,totalBytes:bytes,to:"device"});
    try{
      if(files.size)await syncFolders({linkId:link.id,base:arrived,counts,save:async value=>{for(const[file,entry]of value)base.set(file,entry);await this.saveBase(link,base);},
        server:{scan:empty(files,Number.MAX_SAFE_INTEGER),hash:list=>server.hash(list),gone:(id,list)=>server.gone(id,list),read:items=>server.read(items),write:(id,items)=>server.write(id,items),change:(id,items)=>server.change(id,items),settle:id=>server.settle(id),undo:(id,undo)=>server.undo(id,undo)},
        device:{...device,scan:empty(new Map(),this.free.get(link.id)??Number.MAX_SAFE_INTEGER)},
        progress:value=>{this.syncing.set(link.id,value);if(this.now()-this.shownAt>SHOW_EVERY_MS){this.shownAt=this.now();this.deps.changed();}}});
    }finally{
      this.free.set(link.id,(this.free.get(link.id)??Number.MAX_SAFE_INTEGER)-counts.device.bytes);
      const left=all.filter(item=>!arrived.has(item.path));await this.saveHeld(link,left);link.held=left.length?heldSize(left):null;this.syncing.delete(link.id);await this.save();
    }
    answer.fetched=paths.filter(file=>arrived.has(file));answer.notFetched=paths.filter(file=>!arrived.has(file));return answer;
  });}
  /** The owner wants everything on the PC. */
  async sendWhole(id:string){
    const link=this.get(id);link.whole=true;await this.save();
    if(this.deps.workerHub.isOnline(link.hostId)&&!await this.serverBusy(link)&&!await this.deviceBusy(link))await this.syncNow(id);
    return link;
  }

  /** A place in the workspace of this link that may be read for a task on the PC, or the reason why not. */
  private async readable(link:PcLink,name:string){
    const parts=name?name.split("/"):[],refused=()=>fault("FOLDER_NOT_ALLOWED","This path cannot be read from the PC. Only files of this workspace are available, and never secret files, databases, .git or build results.",403);
    if(parts.some(part=>!part||part==="."||part===".."||/[\\\0]/.test(part))||parts.length&&!allowedPath(name)||parts.some(part=>secretFolder(part)||secretFile(part)||leftFolder(part,new Set())))throw refused();
    const workspace=await this.deps.requireWorkspace(link.serverWorkspaceId,LOCAL_HOST_ID),home=fs.realpathSync(workspace.canonicalPath),target=path.join(home,...parts);let real:string;
    try{real=fs.realpathSync(target);}catch{throw fault("FOLDER_GONE","There is no such file or folder in the workspace.",404);}
    if(real!==target||dockerFolder(real)||this.deps.live.some(item=>liesIn(realPlace(item),real)))throw refused();
    if(mountsAt(real,await this.deps.mounts()).some(item=>item.writable&&liesIn(item.path,real)))throw refused();
    for(let at=home,index=0;index<=parts.length;at=path.join(at,parts[index]??""),index++)if(fs.statSync(at).isDirectory()&&databaseFolder(new Set(fs.readdirSync(at))))throw refused();
    return{home,real};
  }
  async listWorkspace(link:PcLink,folder:string){
    const{real}=await this.readable(link,folder);if(!fs.statSync(real).isDirectory())throw fault("FOLDER_GONE","This is a file, not a folder.",400);
    const entries=await fs.promises.readdir(real,{withFileTypes:true}),beside=new Set(entries.map(item=>item.name)),shown=entries.filter(item=>item.isDirectory()?!leftFolder(item.name,beside)&&!secretFolder(item.name):item.isFile()&&!secretFile(item.name)&&!databaseFile(item.name)).sort((left,right)=>left.name.localeCompare(right.name));
    return{folder:folder||".",entries:shown.slice(0,LISTED).map(item=>item.isDirectory()?{name:item.name,type:"folder" as const}:{name:item.name,type:"file" as const,bytes:fs.lstatSync(path.join(real,item.name),{throwIfNoEntry:false})?.size??0}),more:Math.max(0,shown.length-LISTED),leftOut:entries.length-shown.length};
  }
  /** Lays a copy of one file from elsewhere in the workspace beside the work on the PC. It never comes back. */
  async sendReference(link:PcLink,file:string){
    if(!link.deviceWorkspaceId)throw fault("FOLDER_NOT_FOUND","This folder is not on the PC.");
    const{home,real}=await this.readable(link,file);if(!fs.statSync(real).isFile())throw fault("FOLDER_GONE","This is a folder. Ask for one file at a time.",400);
    if(liesIn(link.serverPath,real))throw fault("FOLDER_NOT_ALLOWED","This file belongs to your working folder. If it is not there, it was held back: fetch it with pc_left_out_files_fetch.",400);
    const files=new FolderFiles(home,home,link.id),hash=crypto.createHash("sha256");let offset=0,first:FileStat|null=null;
    for(;;){
      const[piece]=await files.read([{path:file,offset,length:PIECE_BYTES}]);if(!piece||"code" in piece)throw fault("FOLDER_CHANGED_SINCE","The file could not be read, or it is being changed right now.");
      first??=piece.stat;if(piece.stat.size!==first.size||piece.stat.mtimeMs!==first.mtimeMs)throw fault("FOLDER_CHANGED_SINCE","The file changed while it was read.");
      if(first.size>REFERENCE_BYTES)throw fault("FOLDER_NOT_ALLOWED","This file is larger than 200 MB.",413);
      hash.update(piece.data);const last=offset+piece.data.length>=first.size;
      const answer=await this.deps.workerHub.request(link.hostId,"workspace.sync.reference",{workspaceId:link.deviceWorkspaceId,path:file,size:first.size,mtimeMs:first.mtimeMs,offset,data:piece.data.toString("base64"),hash:last?hash.digest("hex"):null},undefined,REQUEST_MS) as{received:number;place:string|null}|{code:string};
      if("code" in answer)throw fault(`FOLDER_${answer.code}`,"The PC could not store the file.");
      if(last)return{place:answer.place!,bytes:first.size,stale:this.state.links.some(item=>item!==link&&item.onDevice&&liesIn(item.serverPath,real))};
      offset=answer.received;
    }
  }

  /** Gives the PC the newest files of the server and leaves the server folder waiting for the work there. */
  toDevice(link:PcLink,watch:SyncWatch={}){return this.take([link],watch);}
  /** The same for all folders of one task. When one of them cannot go, none is kept closed. */
  take(links:readonly PcLink[],watch:SyncWatch={},by:{taskId?:string|null;/** Only folders that nobody has on the PC, not even for a moment longer. */free?:boolean}={}){
    // Folders for reading that hold one of these, or lie in one, must not be compared meanwhile.
    const beside=this.state.links.filter(item=>item.tree&&!item.only&&!links.includes(item)&&links.some(link=>link.tree&&meet(item.serverPath,link.serverPath)));
    return this.aloneAll([...links,...beside],async()=>{
      // Closed before the question, so nothing can start on the server between it and the copy.
      for(const link of links){this.taking.add(link.id);this.syncing.set(link.id,{phase:"comparing",files:0,totalFiles:0,bytes:0,totalBytes:0,to:null});}
      try{
        for(const link of links){
          // Asked inside the lock: another task can have taken this very folder since it was chosen.
          if(link.onDevice&&(by.free||link.tree&&await this.active(task=>task.workspaceId===link.deviceWorkspaceId&&Boolean(this.inTrees.tasks[task.id]?.includes(link.id)),by.taskId??null)))throw fault("FOLDER_ON_PC","Another session has this folder on the PC.",409,{errorParams:{name:link.name}});
          if(await this.serverBusy(link,null))throw fault("FOLDER_SERVER_BUSY","Another session is working in this folder on the server.",409,{errorParams:{name:link.name}});
          // Two copies of the same files on the PC would be worked on at once.
          const other=this.state.links.find(item=>item!==link&&(item.onDevice&&!item.released||this.closed(item.id))&&meet(item.serverPath,link.serverPath));if(other)throw fault("FOLDER_ON_PC","This folder is being worked on on the PC.",409,{errorParams:{name:other.name}});
        }
        const counts:Record<SideName,SyncCounts>={server:{copied:0,removed:0,bytes:0},device:{copied:0,removed:0,bytes:0}};
        for(const link of links){const own=await this.sync(link,watch);for(const side of ["server","device"] as const)for(const name of ["copied","removed","bytes"] as const)counts[side][name]+=own[side][name];}
        for(const link of links)Object.assign(link,{onDevice:true,released:false,taken:true});
        await this.save();return counts;
      }finally{for(const link of links){this.taking.delete(link.id);this.syncing.delete(link.id);}this.deps.changed();}
    });
  }
  /** Sends folders along for reading. They close nothing and never come back; one that cannot go is no reason to stop. Gives those that did not go. */
  async sendAlong(workspaceId:string,paths:readonly string[],watch:SyncWatch={}){
    const missing:string[]=[];
    const send=async(name:string,link:PcLink)=>{
      const beside=this.state.links.filter(item=>item!==link&&item.tree&&!item.only&&!link.only&&meet(item.serverPath,link.serverPath));
      await this.aloneAll([link,...beside],async()=>{
        // Somebody works in it on the PC: that copy stays as it is.
        if(link.onDevice)return;
        if(beside.some(item=>item.onDevice)){missing.push(name);return;}
        this.reading.add(link.id);try{await this.sync(link,watch);}finally{this.reading.delete(link.id);}
      });
    };
    const top=await this.topFiles(workspaceId).catch(()=>null);
    for(const name of [...top?[""]:[],...paths]){
      watch.signal?.throwIfAborted();
      try{await send(name,name?await this.ensure(workspaceId,name,true):top!);}
      catch(error){if(offline(error)||error instanceof SyncStop&&["CANCELLED","NO_SPACE"].includes(error.code))throw error;missing.push(name||TOP_FILES.join(", "));if(!(error instanceof SyncStop)&&!known(error))this.deps.warn(error,"A folder for reading could not be sent to the PC.");}
    }
    return missing;
  }
  /** Brings back what changed on the PC and opens the server folder again. */
  toServer(link:PcLink,watch:SyncWatch={}){return this.alone(link,async()=>{
    const counts=await this.sync(link,watch);if(link.onDevice)link.lastReturnedAt=this.at();
    if(!await this.deviceBusy(link)){link.onDevice=false;link.released=false;}
    await this.save();return counts;
  });}

  /** Every start in a PC folder passes here, whether it is a new session or the next request. */
  async deviceTurn<T>(workspaceId:string|null|undefined,start:()=>Promise<T>,ready=false,taskId:string|null=null):Promise<T>{
    if(this.isTree(workspaceId))return this.treeTurn(taskId,start,ready);
    const link=this.onDevice(workspaceId);
    if(!link||!link.lastSyncedAt)return start();
    if(!ready){
      if(link.problem&&QUESTIONS.has(link.problem.code))throw fault("FOLDER_QUESTION","Files of this folder changed on both computers. Choose which to keep first.");
      // Beside a session that is already at work the files stay as they are.
      if(!await this.deviceBusy(link))await this.within(this.toDevice(link));
    }
    return this.working([link],start);
  }
  private async within(job:Promise<unknown>){
    const equal=job.catch(error=>{throw this.explain(error);});let timer:NodeJS.Timeout|undefined;
    try{await Promise.race([equal,new Promise((_,reject)=>{timer=setTimeout(()=>reject(fault("FOLDER_SYNCING","The files are still being copied. Send the request again in a moment.")),TURN_WAIT_MS);})]);}finally{clearTimeout(timer);equal.catch(()=>{});}
  }
  /** The files belong to the PC from before the start until they have come back. */
  private working<T>(links:readonly PcLink[],start:()=>Promise<T>):Promise<T>{
    return links.reduce<()=>Promise<T>>((next,link)=>()=>this.counted(this.deviceStarts,link.id,next),async()=>{
      if(links.some(link=>!link.onDevice||link.released)){for(const link of links)Object.assign(link,{onDevice:true,released:false});await this.save();}
      return start();
    })();
  }
  /** In a tree the task says which folders it works in. A session that names none could be anywhere in it. */
  private async treeTurn<T>(taskId:string|null,start:()=>Promise<T>,ready:boolean):Promise<T>{
    const ids=taskId?this.inTrees.tasks[taskId]:undefined,links=(ids??[]).flatMap(id=>this.state.links.find(item=>item.id===id)??[]);
    if(!ids?.length||links.length!==ids.length)throw fault("RUN_ON_PC_ONDEVICE","Start this work in the workspace on the server and switch on the work on the PC there.");
    if(!ready){
      if(links.some(link=>link.problem&&QUESTIONS.has(link.problem.code)))throw fault("FOLDER_QUESTION","Files of this folder changed on both computers. Choose which to keep first.");
      // A message to a session that is at work changes nothing about its files.
      if(!await this.active(task=>task.id===taskId,null)){
        for(const link of links)if(await this.deviceBusy(link,taskId))throw fault("FOLDER_BUSY","Another session is working in this folder on the PC.",409,{errorParams:{name:link.name}});
        // What goes along for reading is as new as the rest. A folder that cannot be sent now keeps its last files.
        await this.within(this.take(links,{},{taskId}).then(()=>this.sendAlong(links[0]!.serverWorkspaceId,this.inTrees.reads[taskId!]??[])));
      }
    }
    const value=await this.working(links,start),made=(value as{id?:unknown}|null)?.id;
    // A branch of the session works in the same folders.
    if(typeof made==="string"&&made!==taskId&&!this.inTrees.tasks[made])await this.hold(made,links,this.inTrees.reads[taskId!]);
    return value;
  }
  private readonly adding=new Map<string,Promise<AddedFolder>>();
  /** Opens one more folder for a task that is at work on the PC. Asking again joins the copy that is under way. */
  addFolder(task:DeckTask,folder:string,create=false):Promise<AddedFolder>{
    const key=`${task.id}\n${folder}`,under=this.adding.get(key);if(under)return under;
    // One after the other for a task, so that none forgets the folder of another.
    const before=[...this.adding].filter(([id])=>id.startsWith(`${task.id}\n`)).map(([,job])=>job.catch(()=>{}));
    const job=Promise.all(before).then(()=>this.addNow(task,folder,create)).finally(()=>this.adding.delete(key));
    this.adding.set(key,job);return job;
  }
  private async addNow(task:DeckTask,folder:string,create:boolean):Promise<AddedFolder>{
    const refused=(message:string,status=409)=>fault("FOLDER_NOT_ALLOWED",message,status),own=this.linksOf(task),main=own[0];
    if(!main?.tree)throw refused("This task works in a copy of one folder only. Name the other folder to the user, who can start work there.");
    if(reads(task))throw refused("This task may only read.",403);
    if(!folder||folder==="."||!allowedPath(folder))throw refused("Name one folder inside the workspace.",400);
    const inside=own.find(link=>folder===link.path||folder.startsWith(`${link.path}/`));if(inside)return this.added(inside,true);
    const part=own.find(link=>link.path.startsWith(`${folder}/`));if(part)throw refused(`This folder holds ${JSON.stringify(part.path)}, which is yours already. Name only the other folders inside it that you need.`);
    if(own.length>=TASK_FOLDERS)throw refused(`A task can hold ${TASK_FOLDERS} folders.`);
    const made=create?await this.makeFolder(main.serverWorkspaceId,folder):null;
    try{
      const seen=await this.preview(main.serverWorkspaceId,folder,true),count=seen.files-seen.held.files,bytes=seen.bytes-seen.held.bytes;
      // Its sources can take effect in the service as soon as they come back. The owner may still start work there.
      const{home,real}=await this.serverFolder(main.serverWorkspaceId,folder);let service=seen.readBy.names[0]??"";
      for(let at=real;!service&&at!==home&&liesIn(home,at);at=path.dirname(at))if(fs.readdirSync(at).some(file=>COMPOSE.test(file)))service=path.basename(at);
      if(service)throw refused(`This folder belongs to a service (${service}). Only the user can start work in it.`);
      if(count>ADD_FILES||bytes>ADD_BYTES)throw refused(`This folder is too large to add during work (${count} files, ${Math.round(bytes/1024/1024)} MB). Name a smaller folder inside it.`);
      const link=await this.ensure(main.serverWorkspaceId,folder,true);
      if(link.problem&&QUESTIONS.has(link.problem.code))throw fault("FOLDER_QUESTION","Files of this folder changed on both computers. The user has to choose which to keep first.");
      // Nothing brings it back before it is written down whose it is.
      await this.counted(this.deviceStarts,link.id,async()=>{
        try{await this.take([link],{},{free:true});}catch(error){throw this.explain(error);}
        await this.hold(task.id,[...this.linksOf(task).filter(item=>item!==link),link],(this.inTrees.reads[task.id]??[]).filter(item=>item!==folder&&!item.startsWith(`${folder}/`)));
      });
      return this.added(link,false);
    }catch(error){
      // An empty folder that was only made for this.
      if(made&&!this.state.links.some(link=>link.serverPath===made&&link.onDevice))await fs.promises.rmdir(made).catch(()=>{});
      throw error;
    }
  }
  private added(link:PcLink,already:boolean):AddedFolder{return{folder:link.path,already,held:link.held??null,secrets:link.secrets,setAside:(link.aside??[]).map(item=>({files:item.files,place:this.asidePlace(link,item.runId)}))};}
  /** Makes a missing folder on the server, one level below one that exists. Gives its place when it was made. */
  private async makeFolder(workspaceId:string,folder:string){
    const{real:home}=await this.workspaceRoot(workspaceId),target=path.join(home,...folder.split("/")),parent=path.dirname(target);
    if(fs.lstatSync(target,{throwIfNoEntry:false}))return null;
    if(folder.split("/").some(part=>secretFolder(part)||leftFolder(part,new Set()))||fs.lstatSync(parent,{throwIfNoEntry:false})?.isDirectory()!==true||fs.realpathSync(parent)!==parent)throw fault("FOLDER_NOT_ALLOWED","This folder cannot be made. The folder around it must exist.",400);
    if(mountsAt(parent,await this.deps.mounts()).some(item=>item.writable&&liesIn(item.path,target))||this.state.links.some(link=>(link.onDevice||this.closed(link.id))&&liesIn(link.serverPath,target)))throw fault("FOLDER_NOT_ALLOWED","This folder cannot be made here now.",409);
    fs.mkdirSync(target);return target;
  }
  /** Told to a session of the server whose folder holds folders that are on the PC now. */
  notice(folder:string|null|undefined){
    if(!folder)return null;const real=realPlace(folder);
    const away=this.state.links.filter(link=>(link.onDevice&&!link.released||this.closed(link.id))&&!liesIn(link.serverPath,real)&&liesIn(real,link.serverPath));
    return away.length?`These folders are being worked on on another computer right now:\n${away.map(link=>`- ${JSON.stringify(path.relative(real,realPlace(link.serverPath))||link.serverPath)}`).join("\n")}\nDo not create, change, move or delete anything in them; their files here can be out of date and are replaced when that work returns. Reading is fine. If the request needs a change there, say so instead of making it.`:null;
  }
  /** Every start on the server passes here. Reading is always possible. */
  async serverTurn<T>(folder:string|null|undefined,readOnly:boolean,start:()=>Promise<T>):Promise<T>{
    if(readOnly)return start();
    // Without a known folder it could be any of them.
    const real=folder?realPlace(folder):"",taken=this.state.links.find(link=>(!real||liesIn(link.serverPath,real))&&(link.onDevice&&!link.released||this.closed(link.id)));
    if(taken)throw fault(taken.onDevice?"FOLDER_ON_PC":"FOLDER_SYNCING","This folder is being worked on on the PC.",409,{errorParams:{name:taken.name}});
    return this.counted(this.serverStarts,real,start);
  }
  private async counted<T>(map:Map<string,number>,key:string,start:()=>Promise<T>){map.set(key,(map.get(key)??0)+1);try{return await start();}finally{const left=map.get(key)!-1;if(left)map.set(key,left);else map.delete(key);}}
  private explain(error:unknown){return error instanceof SyncStop?fault(QUESTIONS.has(error.code)?"FOLDER_QUESTION":`FOLDER_${error.code}`,"The folder on the PC could not be brought up to date.",409,{errorParams:{files:error.files.slice(0,3).join(", ")}}):error;}

  /** Brings finished work back. Runs every few seconds, so it also goes on after a restart or a lost connection. */
  async tick(moving:(linkId:string)=>boolean){
    if(this.now()-this.purgedAt>6*60*60_000){this.purgedAt=this.now();await this.dropEndedTasks();for(const link of this.state.links)try{const{home,real}=await this.serverFolder(link.serverWorkspaceId,link.path);new FolderFiles(real,home,link.id).purge(this.now());}catch{/* the folder is gone */}}
    // Side by side: a long copy of one folder does not keep the others waiting.
    await Promise.all(this.state.links.map(async link=>{
      if(this.returning.has(link.id))return;this.returning.add(link.id);
      try{
        if(!link.onDevice||this.syncing.has(link.id)||moving(link.id)||!this.deps.workerHub.isOnline(link.hostId))return;
        if(link.problem&&(QUESTIONS.has(link.problem.code)||this.now()-Date.parse(link.problem.at)<RETRY_MS))return;
        if(await this.deviceBusy(link)||link.released&&await this.serverBusy(link))return;
        await this.toServer(link).catch(error=>{if(!(error instanceof SyncStop)&&!offline(error)&&!known(error))this.deps.warn(error,"Files could not be brought back from the PC.");});
      }finally{this.returning.delete(link.id);}
    }));
  }

  /** Tasks that were deleted no longer hold a folder. */
  private async dropEndedTasks(){
    const gone:string[]=[];for(const id of Object.keys(this.inTrees.tasks))if(!this.state.links.some(link=>this.inTrees.tasks[id]!.includes(link.id)&&(link.onDevice||this.closed(link.id)||this.deviceStarts.get(link.id)))&&await this.deps.db.getTask(id).then(task=>!task,()=>false))gone.push(id);
    if(gone.length){for(const id of gone){delete this.inTrees.tasks[id];delete this.inTrees.reads[id];}await this.save();}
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
    const link=this.get(id);if(link.onDevice&&!link.released||this.syncing.has(id)||this.taking.has(id))throw fault("FOLDER_ON_PC","This folder is being worked on on the PC.",409,{errorParams:{name:link.name}});
    this.state.links=this.state.links.filter(item=>item!==link);await this.save();fs.rmSync(this.baseFile(link),{force:true});fs.rmSync(this.heldFile(link),{force:true});
  }
  /** The owner has read about it. The files stay where they are. */
  async asideSeen(id:string){const link=this.get(id);if(link.aside?.length){delete link.aside;await this.save();}return link;}
  /** Where files that were set aside lie on the PC. */
  asidePlace(link:PcLink,runId:string){const root=link.tree?Object.values(this.inTrees.trees).find(item=>item.workspaceId===link.deviceWorkspaceId)?.path:link.devicePath;return`${root??""}/${SYNC_CONTAINER}/${ASIDE_FOLDER}/${runId}`;}
  view():PcFolderView[]{return this.state.links.filter(link=>link.hostId===this.deps.deviceHostId()&&(!link.tree||link.taken||link.aside?.length)).map(link=>({
    id:link.id,serverWorkspaceId:link.serverWorkspaceId,path:link.path,deviceWorkspaceId:link.deviceWorkspaceId,name:link.name,devicePath:link.devicePath,onDevice:link.onDevice,released:link.released,lastSyncedAt:link.lastSyncedAt,lastReturnedAt:link.lastReturnedAt,
    problem:link.problem&&{code:link.problem.code,files:link.problem.files,conflicts:link.problem.conflicts.slice(0,CONFLICTS_SHOWN),conflictCount:link.problem.conflicts.length,deleted:link.problem.deleted,at:link.problem.at},
    progress:this.syncing.get(link.id)??null,left:link.left,secrets:link.secrets,unread:link.unread,held:link.held??null,aside:(link.aside??[]).map(item=>({...item,place:this.asidePlace(link,item.runId)})),history:link.history.filter(item=>this.now()-Date.parse(item.at)<HISTORY_MS).slice(-10).reverse()
  }));}
}
