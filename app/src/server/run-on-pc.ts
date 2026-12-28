import crypto from "node:crypto";
import path from "node:path";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { realPlace } from "./container-mounts.js";
import type { DeckDatabase } from "./db/client.js";
import { DeviceRuns, deviceRunView, normalizeDeviceRunState, RunError, runLinks, type DeviceRun, type RunCode, type RunPlace, type SessionMove, type StartProbe } from "./device-runs.js";
import { LOCAL_HOST_ID } from "./host-workspaces.js";
import { EARLIER_CLOSE, EARLIER_OPEN } from "./moved-prompt.js";
import { collectEarlierLines, earlierContext, EarlierConversations, joinConversation, WINDOWS_PROMPT_BYTES, type EarlierConversation } from "./moved-conversation.js";
import { sanitizeSensitiveText } from "./sensitive-data.js";
import { heldPlaces } from "./folder-hold.js";
import { suggestFolder } from "./folder-suggest.js";
import { PcFolders, type PcLink } from "./pc-folders.js";
import { makeFresh } from "./pc-fresh.js";
import { folderBundle, PcProjects } from "./pc-projects.js";
import { runOnPcReason, type RunOnPcStatus } from "./run-on-pc-rules.js";
import type { AgentEvent, DeckTask, ProviderId } from "./types.js";
import type { WorkerHub } from "./worker-hub.js";

export const RUNS_SETTING_KEY="device-runs.v1";
const folderSchema=z.string().max(1_000).default(""),RETURN_EVERY_MS=5_000;
const START_TIMEOUT_MS=60_000,COME_UP_MS=45_000;

/** Refusals of the folder service, as the reason a run stops with. */
const RUN_CODES:Record<string,RunCode>={FOLDER_SERVER_BUSY:"SOURCE_BUSY",FOLDER_ON_PC:"SOURCE_BUSY",SPACE_TAKEN:"SPACE_TAKEN",FOLDER_GONE:"FOLDER_GONE",FOLDER_LIVE:"FOLDER_LIVE",FOLDER_CONTAINER:"FOLDER_CONTAINER",FOLDER_DOCKER_DENIED:"FOLDER_DOCKER_DENIED",FOLDER_DOCKER_UNKNOWN:"FOLDER_DOCKER_UNKNOWN",FOLDER_NOT_ALLOWED:"FOLDER_NOT_ALLOWED",WORKER_OUTDATED:"WORKER_OUTDATED"};
const megabytes=(bytes:number)=>bytes<1024*1024?`${Math.max(1,Math.round(bytes/1024))} KB`:`${Math.round(bytes/1024/1024).toLocaleString("en")} MB`;
const copyNote=(left:string[])=>`The working folder on this computer is a copy of a folder on the server; changed files go back to the server after every turn. The copy has no .git folder, no build results and no secret files${left.length?` (left out: ${left.slice(0,20).join(", ")})`:""}. Do not create a repository or replacements for the secret files here; commits are made on the server.`;
/** For a task whose folders lie in one tree, at the same relative places as on the server. */
export function treeNote(input:{root:string;folders:string[];reads:string[];missing:string[];left:string[]}){
  const list=(names:string[])=>names.map(name=>JSON.stringify(name)).join(", ");
  return[
    `The working folder on this computer holds parts of the server workspace ${JSON.stringify(input.root)} at the same relative places. A path that begins with ${JSON.stringify(input.root)} means the same place here.`,
    `Work only in: ${list(input.folders)}. Changed files there go back to the server after every turn. They have no .git folder, no build results and no secret files${input.left.length?` (left out: ${input.left.slice(0,20).join(", ")})`:""}; do not create a repository or replacements for them here. Commits are made on the server.`,
    input.reads.length?`For reading only: ${list(input.reads)}. Changes there do not go back.`:"",
    input.missing.length?`Not here right now, or older than on the server: ${list(input.missing)}. Read them with pc_workspace_files_list and pc_workspace_file_get.`:"",
    "Other folders here belong to other work: leave them alone. A file made outside your folders stays on this computer and is not seen on the server. If the request needs a change elsewhere, first add that folder with pc_workspace_folder_add, before you edit anything in it. If it is refused, go on without it and tell the user why."
  ].filter(Boolean).join("\n");
}
/** What an earlier start had found in the copy. The owner decides about it. */
export const asideNote=(places:string[])=>places.length?`Before this work, files on this computer that differed from the server were moved to: ${places.slice(-5).map(place=>JSON.stringify(place)).join(", ")}. They are no part of this work; do not use, copy back or delete them unless the user asks.`:"";
/** Names, sizes and tools, so a missing file is not taken for one that does not exist. */
export function heldNote(held:Array<{path:string;size:number}>){
  if(!held.length)return"";
  const{places,more}=heldPlaces(held),bytes=held.reduce((sum,item)=>sum+item.size,0);
  return`Large files stayed on the server for now: ${held.length} files, ${megabytes(bytes)}. They lie in: ${places.map(item=>`${JSON.stringify(item.folder)} (${item.files}, ${megabytes(item.bytes)})`).join(", ")}${more?` and ${more} more folders`:""}. They exist, so do not recreate or replace them. The tools pc_left_out_files_list and pc_left_out_files_fetch show them and bring the ones you need.`;
}
export function programsNote(value:unknown){
  const names=(list:unknown)=>Array.isArray(list)?list.filter((item):item is string=>typeof item==="string").map(item=>item.slice(0,40)).slice(0,40):[],programs=value as{present?:unknown;missing?:unknown}|null,missing=names(programs?.missing),present=names(programs?.present);
  if(!missing.length&&!present.length)return"";
  return`Programs on this computer: ${present.join(", ")||"none of the usual ones"}.${missing.length?` Not found: ${missing.join(", ")}.`:""} Never install anything with sudo or as administrator by yourself; if the work needs that, name the program and the command, and leave it to the user.`;
}
/** Joins the text of the earlier conversation to the opening of the new session. */
export type SessionOpening={earlier?:(otherBytes:number)=>string;metadata:Record<string,unknown>;adopt?:unknown};

export type RunOnPcDependencies={
  db:DeckDatabase;workerHub:Pick<WorkerHub,"isOnline"|"request">;
  folders:PcFolders;
  /** Throws when this AI is set up in a way that works on the server only. */
  assertRunsElsewhere(provider:string):Promise<void>;
  deviceHostId():string|null;canWake():boolean;
  /** Uses the existing power control and reports how it ended. */
  wake():Promise<{ok:true}|{ok:false;code:RunCode;detail:string|null}>;
  usesWorker(hostId:string):boolean;
  taskIdFor(provider:ProviderId,hostId:string,nativeId:string):string;
  createTask(body:Record<string,unknown>,nativeId?:string,opening?:SessionOpening):Promise<DeckTask>;
  /** Sends on the session where it already is. */
  sendHere(task:DeckTask,prompt:string):Promise<DeckTask>;
  conversation(task:DeckTask):Promise<{events:AgentEvent[];truncated:boolean}>;
  sessionMoved(provider:string,threadId:string):void;
  /** Asks the provider or the Worker, not the stored row. */
  refresh(task:DeckTask):Promise<DeckTask>;
  /** What the session has shown so far. */
  spoke(task:DeckTask):{words:boolean;tools:boolean};
  /** Removes a session that never came up. */
  discard(task:DeckTask):Promise<void>;
  pumpQueue():void;
  changed():void;
  conversationDirectory:string;
  /** Files a session has changed so far, relative to the folder it works in. */
  changedFiles?(task:DeckTask):string[];
  /** Commands it ran and files it opened, one text for each step. */
  steps?(task:DeckTask):string[];
  warn(error:unknown,message:string):void;
};

export async function createRunOnPc(deps:RunOnPcDependencies){
  const{db,workerHub,folders}=deps,now=()=>new Date().toISOString(),conversations=new EarlierConversations(deps.conversationDirectory);
  // Read without a fallback: starting without it could reopen a session that already runs on the PC.
  const projects=await PcProjects.open(db);
  const state=normalizeDeviceRunState((await db.getSystemSetting(RUNS_SETTING_KEY))?.value);

  async function earlierOf(task:DeckTask):Promise<EarlierConversation|null>{
    const own=(task.metadata?.movedFrom as any)?.conversationId;if(own)return conversations.load(own);
    if(!task.threadId)return null;
    const members=await db.listThreadTasks(task.provider,task.threadId).catch(()=>[] as DeckTask[]);
    for(const member of members){const id=(member.metadata?.movedFrom as any)?.conversationId;if(id)return conversations.load(id);}
    return null;
  }

  const runs=new DeviceRuns({
    save:value=>db.putSystemSetting(RUNS_SETTING_KEY,value,now()).then(()=>{}),
    deviceHostId:deps.deviceHostId,online:hostId=>workerHub.isOnline(hostId),wake:deps.wake,usesWorker:deps.usesWorker,changed:deps.changed,
    ask:async hostId=>{
      const value=await workerHub.request(hostId,"host.capabilities.read",{},undefined,10_000) as any;
      return{commands:Array.isArray(value?.commands)?value.commands.map(String):[],providers:Array.isArray(value?.providerCapabilities)?value.providerCapabilities.map((item:any)=>({provider:String(item?.provider),runnable:item?.runnable===true})):null};
    },
    signedIn:async(hostId,provider)=>{const value=(await workerHub.request(hostId,"provider.signin.read",{provider},undefined,20_000) as any)?.signedIn;return typeof value==="boolean"?value:null;},
    sync:async(run,watch)=>{
      const link=linkOf(run),links=run.links?.length?run.links.map(id=>folders.get(id)):[link],toDevice=run.to.hostId===link.hostId;
      // Work that began elsewhere in the meantime is not mixed into the copy.
      try{
        const all=toDevice?[links.length===1?await folders.toDevice(link,watch):await folders.take(links,watch)]:[];if(!toDevice)for(const item of links)all.push(await folders.toServer(item,watch));
        const counted=all.map(counts=>toDevice?counts.device:counts.server),missing=toDevice&&link.tree?await folders.sendAlong(link.serverWorkspaceId,run.reads??[],watch):[];
        return{to:toDevice?{hostId:link.hostId,workspaceId:link.deviceWorkspaceId!}:run.to,copied:counted.reduce((sum,item)=>sum+item.copied+item.removed,0),excluded:links.flatMap(item=>item.secrets.map(file=>item.tree?`${item.path}/${file}`:file)),missing};
      }catch(error){const code=RUN_CODES[String((error as any)?.code)];const used=(error as any)?.errorParams?.path;throw code?new RunError(code,[],used?`${(error as any).errorParams.name}: ${used}`:null):error;}
    },
    busy:async(place,exceptTaskId,linkId)=>{const link=folders.links().find(item=>item.id===linkId)??folders.onDevice(place.workspaceId);return link?place.hostId===LOCAL_HOST_ID?folders.serverBusy(link,exceptTaskId):folders.deviceBusy(link,exceptTaskId):false;},
    start:async(run,adopt)=>{
      let truncated=false;
      const workspace=await db.getWorkspace(run.to.workspaceId);if(!workspace||workspace.archivedAt)throw new RunError("FOLDER_GONE");
      const link=linkOf(run),toDevice=run.to.hostId===link.hostId,links=run.links?.length?run.links.map(id=>folders.get(id)):[link],note=toDevice?await placeNote(links,run):null,source=run.sourceTaskId?await db.getTask(run.sourceTaskId):null;
      const opening:SessionOpening={metadata:{},adopt,...(note?{earlier:()=>newSession(note)}:{})};
      let body:Record<string,unknown>={...run.body};
      if(run.kind==="move"){
        if(!source)throw new RunError("START_FAILED");
        let conversation=conversations.load(run.id);
        if(!conversation||adopt===undefined){
          const{events,truncated:cut}=await deps.conversation(source),{lines,truncated:linesCut}=collectEarlierLines(source,events);
          conversation=joinConversation(await earlierOf(source),{fromHostId:run.from.hostId,toHostId:run.to.hostId,movedAt:now(),lines},cut||linesCut);conversations.save(run.id,conversation);
        }
        const kept=conversation;
        const windows=(await db.getHost(run.to.hostId).catch(()=>null))?.platform==="win32";
        // How much fits is known only beside the other parts of the opening.
        opening.earlier=otherBytes=>{const context=earlierContext(kept,run.prompt,otherBytes,windows?WINDOWS_PROMPT_BYTES:undefined,note??(link.path?`The working folder is now the whole workspace; the files of this conversation are in ${JSON.stringify(link.path)}.`:""));truncated=context.truncated;opening.metadata.movedFrom={...opening.metadata.movedFrom as object,truncated};return context.text;};
        opening.metadata.movedFrom={taskId:source.id,hostId:run.from.hostId,conversationId:run.id,excluded:run.excluded,at:now(),truncated:kept.truncated};
        body={provider:source.provider,prompt:run.prompt,title:source.title.slice(0,100),model:source.requestedModel??null,reasoningEffort:source.requestedReasoningEffort??null,serviceTier:source.requestedServiceTier??null,permissionProfile:source.permissionProfile??null,workMode:source.metadata?.workMode==="plan"?"plan":"default",...(typeof source.metadata?.automationLevel==="string"?{automationLevel:source.metadata.automationLevel}:{})};
      }
      if(toDevice&&link.tree)await folders.hold(deps.taskIdFor(run.provider as ProviderId,run.to.hostId,run.nativeId),links,run.reads??[]);
      const task=await deps.createTask({...body,projectId:workspace.projectId,workspaceId:workspace.id,executionHostId:run.to.hostId},run.nativeId,opening);
      return{taskId:task.id,truncated:Boolean((task.metadata?.movedFrom as any)?.truncated??truncated)};
    },
    probe:async(run):Promise<StartProbe>=>{
      const taskId=deps.taskIdFor(run.provider as ProviderId,run.to.hostId,run.nativeId);
      if(!deps.usesWorker(run.to.hostId)){const task=await db.getTask(taskId);return task?{state:"started",value:task}:{state:"absent"};}
      if(!workerHub.isOnline(run.to.hostId))return{state:"unknown"};
      try{return{state:"started",value:await workerHub.request(run.to.hostId,"provider.task.status",{taskId,provider:run.provider,workspaceId:run.to.workspaceId},undefined,START_TIMEOUT_MS)};}
      // Any other failure says nothing, and a second start could run the session twice.
      catch(error){return{state:/\btask not found/i.test(error instanceof Error?error.message:"")?"absent":"unknown"};}
    },
    cameUp:async run=>{
      const until=Date.now()+COME_UP_MS;let words=0;
      for(;;){
        const stored=run.taskId?await db.getTask(run.taskId):null;if(!stored)return{ok:false,detail:null};
        const task=await deps.refresh(stored).catch(()=>stored),shown=deps.spoke(task);
        if(task.status==="failed"&&!shown.tools){
          const parts=[task.error,task.result].map(value=>typeof value==="string"?sanitizeSensitiveText(value).trim():"").filter(Boolean);
          const detail=parts.length?parts.join("\n").slice(0,2_000):null;
          void db.appendAudit({createdAt:now(),actor:"system",action:"device-run-discard-failed-start",provider:task.provider,taskId:task.id,projectId:task.projectId??null,outcome:"failed",detail:`run=${run.id};thread=${task.threadId??"-"};words=${shown.words};reason=${detail??"failed before starting"}`}).catch(()=>{});
          await deps.discard(task).catch(error=>deps.warn(error,"A session that did not come up could not be removed."));
          return{ok:false,detail};
        }
        if(shown.tools||["completed","stopped"].includes(task.status))return{ok:true};
        // A refused sign-in also answers with words, but ends right after them.
        if(shown.words&&++words>2||Date.now()>=until)return{ok:true};
        await new Promise(resolve=>setTimeout(resolve,700));
      }
    },
    claimMessage:async run=>{
      const claimed=await db.claimSessionMessage(run.queueId!,now());
      if(!claimed)return(await db.getSessionMessage(run.queueId!))?.status==="queued"?"blocked":"gone";
      run.prompt=claimed.prompt;return"claimed";
    },
    returnMessage:async run=>{
      const item=await db.getSessionMessage(run.queueId!);
      if(item?.status==="dispatching")await db.finishSessionMessage(item.id,"queued",now());
      else if(item?.status==="delivery-uncertain")await db.retrySessionMessage(item.id,now());
    },
    finished:async run=>{
      if(run.queueId){
        const item=await db.getSessionMessage(run.queueId);
        if(item?.status==="dispatching")await db.finishSessionMessage(item.id,"sent",now(),run.taskId,null);
        else if(item?.status==="delivery-uncertain")await db.resolveSessionMessageSent(item.id,now());
      }
      if(run.kind!=="move")return;
      const members=run.threadId?await db.listThreadTasks(run.provider,run.threadId).catch(()=>[] as DeckTask[]):[];
      const source=members.length?null:await db.getTask(run.sourceTaskId!);
      const toMark=members.length?members:source?[source]:[];
      for(const member of toMark)await db.upsertTask({...member,metadata:{...member.metadata,movedToTaskId:run.taskId}});
      deps.sessionMoved(run.provider,run.threadId!);
    },
    stay:async run=>{
      if(run.kind==="create")return(await deps.createTask(run.body!)).id;
      const source=await db.getTask(run.sourceTaskId!);if(!source)throw new Error("The session no longer exists.");
      if(run.queueId){deps.pumpQueue();return source.id;}
      return(await deps.sendHere(source,run.prompt)).id;
    },
    cancelled:async run=>{
      // Kept in the queue for the owner to decide, not sent by itself.
      if(run.queueId&&await db.claimSessionMessage(run.queueId,now()))await db.finishSessionMessage(run.queueId,"failed",now(),null,"The move to the other computer was cancelled.");
    },
    log:run=>{
      if(run.state==="running")return;
      void db.appendAudit({createdAt:now(),actor:"system",action:`device-run-${run.kind}`,provider:run.provider,taskId:run.taskId??run.sourceTaskId,projectId:null,outcome:run.state==="done"?"success":run.state,detail:`run=${run.id};from=${run.from.hostId};to=${run.to.hostId};code=${run.code??"-"};files=${run.copied};excluded=${run.excluded.length}`}).catch(()=>{});
    }
  },state);

  /** What a task on the PC has to know before it begins. */
  async function placeNote(links:readonly PcLink[],run:Partial<Pick<DeviceRun,"excluded"|"reads"|"missing">>={}){
    const link=links[0]??null,excluded=run.excluded??link?.secrets??[],hostId=link?.hostId??deps.deviceHostId(),capabilities=hostId?await workerHub.request(hostId,"host.capabilities.read",{},undefined,10_000).catch(()=>null) as any:null;
    const root=link?.tree?(await folders.workspaceRoot(link.serverWorkspaceId)).real:"",missing=run.missing??[],aside=links.flatMap(item=>(item.aside??[]).map(found=>folders.asidePlace(item,found.runId)));
    const reads=link&&Array.isArray(capabilities?.commands)&&capabilities.commands.includes("workspace.sync.reference")?"Files elsewhere in the same workspace can be read with pc_workspace_files_list and pc_workspace_file_get.":"";
    return[link?.tree?treeNote({root,folders:links.map(item=>item.path),reads:(run.reads??[]).filter(item=>!missing.includes(item)),missing,left:excluded}):link?copyNote(excluded):"",heldNote(links.flatMap(item=>folders.held(item).map(file=>item.tree?{...file,path:`${item.path}/${file.path}`}:file))),asideNote(aside),reads,programsNote(capabilities?.programs)].filter(Boolean).join("\n");
  }
  /** A new folder on the server with the newest published version of a project. */
  async function newFolder(provider:string,workspaceId:string,projectId:string){
    const project=projects.of(workspaceId).projects.find(item=>item.id===projectId);if(!project?.fresh)throw Object.assign(new Error("The project list has changed in the meantime. Load it again."),{statusCode:409,code:"PC_PROJECTS_CHANGED"});
    // Nothing is made for work that could not go to the PC anyway.
    const reason=runOnPcReason(await status(),provider);if(reason)throw Object.assign(new Error("This session cannot run on the PC."),{statusCode:409,code:`RUN_ON_PC_${reason.toUpperCase()}`});
    await deps.assertRunsElsewhere(provider);
    return makeFresh((await folders.workspaceRoot(workspaceId)).real,project.fresh);
  }
  const newSession=(note:string)=>`${EARLIER_OPEN} — none, this is a new session]\n${note}\n${EARLIER_CLOSE}`;
  async function status():Promise<RunOnPcStatus>{
    const hostId=deps.deviceHostId(),host=hostId?await db.getHost(hostId):null;
    if(!hostId||!host||(host as any).disabledAt||(host as any).revokedAt)return{device:null,folders:[]};
    const commands=host.capabilities?.commands,online=workerHub.isOnline(hostId);
    return{device:{hostId,name:host.displayName,online,canWake:deps.canWake(),canSync:Array.isArray(commands)?commands.includes("workspace.sync.gone"):null},folders:folders.view()};
  }
  const view=async()=>({...await status(),always:projects.always(),runs:runs.list().filter(run=>["running","asking","uncertain"].includes(run.state)||Date.now()-Date.parse(run.updatedAt)<10*60_000).map(deviceRunView)});

  function linkOf(run:Pick<DeviceRun,"linkId"|"from"|"to">):PcLink{
    // A run from before the update names only its workspaces.
    const link=folders.links().find(item=>item.id===run.linkId)??folders.onDevice(run.from.workspaceId)??folders.onDevice(run.to.workspaceId);
    if(!link)throw new RunError("FOLDER_NOT_FOUND");return link;
  }
  /** The other side of the folder this session works in, or the reason there is none. */
  async function otherPlace(provider:string,workspaceId:string|null|undefined,folder:string|null="",task:DeckTask|null=null,prompt=""){
    const current=await status(),held=task?folders.linksOf(task):[],here=held[0]??folders.onDevice(workspaceId),reason=runOnPcReason(current,provider);
    // Coming back is possible even when the PC could not take a new session.
    if(reason&&reason!=="asleep"&&!(here&&reason==="provider"))throw Object.assign(new Error("This session cannot run on the PC."),{statusCode:409,code:`RUN_ON_PC_${reason.toUpperCase()}`});
    const workspace=workspaceId?await db.getWorkspace(workspaceId):null;
    if(!here&&(!workspace||workspace.hostId!==LOCAL_HOST_ID))throw Object.assign(new Error("This session cannot run on the PC."),{statusCode:409,code:"RUN_ON_PC_ONDEVICE"});
    if(!here)await deps.assertRunsElsewhere(provider);
    const plan=here?null:await bundleOf(workspaceId!,prompt,folder??""),links=here?held.length?held:[here]:[];
    if(plan)for(const item of plan.folders)links.push(await folders.ensure(workspaceId!,item,plan.tree));
    const link=links[0]!,server={hostId:LOCAL_HOST_ID,workspaceId:link.serverWorkspaceId},device={hostId:link.hostId,workspaceId:link.deviceWorkspaceId??""};
    return{link,links:links.map(item=>item.id),reads:plan?.reads??[],onDevice:Boolean(here),here:here?device:server,other:here?server:device};
  }
  /** The folders that go for this work. Where the owner keeps a list of projects, they lie as on the server. */
  async function bundleOf(workspaceId:string,prompt:string,folder:string){
    const{projects:list}=projects.of(workspaceId);if(!folder||!list.length)return{folders:[folder],reads:[] as string[],tree:false};
    const bundle=folderBundle(list,prompt,folder);if(await folders.canSetAside())return{...bundle,tree:true};
    // An older Worker knows one folder for each workspace, and nothing may be left out without a word.
    if(bundle.folders.length>1||bundle.folders[0]!==folder)throw Object.assign(new Error("Update the PC Worker first: this work needs several folders."),{statusCode:409,code:"RUN_ON_PC_OUTDATED"});
    return{folders:[folder],reads:[] as string[],tree:false};
  }
  async function movedTask(task:DeckTask){return runs.movedTo(task.provider,task.threadId);}

  /** Which folder the switch should offer. Nothing is chosen when that is not clear. */
  async function suggest(workspaceId:string,prompt:string,task:DeckTask|null){
    const workspace=await db.getWorkspace(workspaceId);if(!workspace||workspace.archivedAt||workspace.hostId!==LOCAL_HOST_ID)throw Object.assign(new Error("Choose the workspace on the server first."),{statusCode:409,code:"RUN_ON_PC_ONDEVICE"});
    const{real:root}=await folders.workspaceRoot(workspaceId),links=folders.links().filter(item=>item.serverWorkspaceId===workspaceId&&item.lastSyncedAt&&(!item.tree||item.taken)).sort((left,right)=>right.lastSyncedAt!.localeCompare(left.lastSyncedAt!));
    const turns=task?.threadId?await db.listThreadTasks(task.provider,task.threadId).catch(()=>[task]):task?[task]:[],own=turns.filter(item=>item.workspaceId===workspaceId),files=[...new Set(own.flatMap(item=>(deps.changedFiles?.(item)??[]).map(file=>path.relative(root,path.resolve(item.cwd?realPlace(item.cwd):root,file)).split(path.sep).join("/"))))];
    const value=await suggestFolder({root,files,steps:[...own].sort((left,right)=>left.createdAt.localeCompare(right.createdAt)).slice(-6).flatMap(item=>deps.steps?.(item)??[]),cwd:task?.cwd?realPlace(task.cwd):root,prompt,chosen:links.map(item=>item.path),recent:links.map(item=>item.path),memory:projects.of(workspaceId)}),allowed:typeof value.candidates=[];
    for(const item of value.candidates)if(await folders.serverFolder(workspaceId,item.folder).then(()=>true,()=>false))allowed.push(item);
    // The folder that fits but may not travel is no reason to take another one.
    return{folder:value.folder!==null&&allowed.some(item=>item.folder===value.folder)?value.folder:null,candidates:allowed,...(value.project?{project:value.project}:{}),...(value.server?{server:true}:{}),...(value.fresh?{fresh:value.fresh}:{})};
  }
  /** Counts everything this work takes along. The folders for reading are only named. */
  async function preview(workspaceId:string,folder:string,prompt:string){
    const bundle=await bundleOf(workspaceId,prompt,folder),parts:Awaited<ReturnType<PcFolders["preview"]>>[]=[];for(const item of bundle.folders)parts.push(await folders.preview(workspaceId,item,bundle.tree));
    const first=parts[0]!;if(parts.length===1&&!bundle.tree)return first;
    const list=(key:"secrets"|"service"|"folders"|"links"|"unread"|"readBy")=>({count:parts.reduce((sum,part)=>sum+part[key].count,0),names:parts.flatMap((part,index)=>part[key].names.map(name=>parts.length>1&&key!=="readBy"?`${bundle.folders[index]}/${name}`:name)).slice(0,30)});
    return{files:parts.reduce((sum,part)=>sum+part.files,0),bytes:parts.reduce((sum,part)=>sum+part.bytes,0),held:{files:parts.reduce((sum,part)=>sum+part.held.files,0),bytes:parts.reduce((sum,part)=>sum+part.held.bytes,0),names:parts.flatMap(part=>part.held.names).slice(0,30)},secrets:list("secrets"),service:list("service"),folders:list("folders"),links:list("links"),unread:list("unread"),readBy:list("readBy"),lastSyncedAt:parts.every(part=>part.lastSyncedAt)?first.lastSyncedAt:null,together:bundle.folders,reads:bundle.reads};
  }

  const service={
    runs,view,status,suggest,
    /** For a session that is started in a folder of the PC directly. */
    async openingNote(workspaceId:string){const link=folders.onDevice(workspaceId),note=await placeNote(link?[link]:[]);return note?newSession(note):null;},
    holds:(task:Pick<DeckTask,"provider"|"threadId">)=>runs.holds(task.provider,task.threadId),
    hidden:(task:{provider:string;threadId?:string|null})=>runs.movedTo(task.provider,task.threadId)!==null,
    movedTo:(task:Pick<DeckTask,"provider"|"threadId">)=>runs.movedTo(task.provider,task.threadId),
    /** Every way to continue a session passes here, so it can never run in two places. */
    assertHere(task:Pick<DeckTask,"provider"|"threadId">){
      const to=runs.movedTo(task.provider,task.threadId);
      if(to)throw Object.assign(new Error("This session continues on another computer."),{statusCode:409,code:"SESSION_MOVED"});
      if(runs.holds(task.provider,task.threadId))throw Object.assign(new Error("This session is being moved to another computer."),{statusCode:409,code:"SESSION_MOVING"});
    },
    async startCreate(body:Record<string,unknown>&{provider:string;prompt:string;workspaceId:string;title?:string},folder=""){
      const place=await otherPlace(body.provider,body.workspaceId,folder,null,body.prompt);
      if(place.onDevice)throw Object.assign(new Error("Choose the workspace on the server first."),{statusCode:409,code:"RUN_ON_PC_ONDEVICE"});
      return runs.create({kind:"create",provider:body.provider,title:(body.title??body.prompt).replace(/\s+/g," ").slice(0,80),prompt:body.prompt,body,linkId:place.link.id,links:place.links,reads:place.reads,from:place.here,to:place.other,sourceTaskId:null,threadId:null,queueId:null});
    },
    /** Null when the next request stays where the session is. */
    async startMove(task:DeckTask,prompt:string,queueId:string|null=null){
      const next=runs.next(task.provider,task.threadId);if(!next||!task.threadId)return null;
      const from={hostId:task.executionHostId??LOCAL_HOST_ID,workspaceId:task.workspaceId??""};
      if(next.hostId===from.hostId)return null;
      const chosen=folders.links().find(link=>link.id===next.workspaceId&&link.serverWorkspaceId===task.workspaceId),place=await otherPlace(task.provider,task.workspaceId,chosen?.path??"",task);
      if(place.other.hostId!==next.hostId)return null;
      return runs.create({kind:"move",provider:task.provider,title:task.title,prompt,body:null,linkId:place.link.id,links:place.links,reads:place.reads,from,to:place.other,sourceTaskId:task.id,threadId:task.threadId,queueId});
    },
    /** What a deleted session leaves behind: the text file, and the hidden sessions it came from. */
    async forget(provider:string,rows:readonly DeckTask[]){
      for(const row of rows){const id=(row.metadata?.movedFrom as any)?.conversationId;if(typeof id==="string")conversations.remove(id);}
      const ids=new Set(rows.map(row=>row.id));
      return runs.moves().filter(move=>move.provider===provider&&ids.has(move.toTaskId)).map(move=>({provider:move.provider as ProviderId,threadId:move.threadId,taskId:move.fromTaskId}));
    },
    async carryQueues(){
      await runs.carry(async(move:SessionMove)=>{
        const left=(await db.listSessionMessages(move.provider,move.threadId)).filter(item=>["queued","failed"].includes(item.status));
        if(!left.length)return true;
        const task=await db.getTask(move.toTaskId);if(!task)return true;
        if(!task.threadId)return false;
        for(const item of left){
          // The same new ID every time, so a repeat after a crash adds nothing.
          const digest=crypto.createHash("sha256").update(`${item.id}:${task.id}`).digest("hex"),id=`${digest.slice(0,8)}-${digest.slice(8,12)}-4${digest.slice(13,16)}-8${digest.slice(17,20)}-${digest.slice(20,32)}`;
          if(!await db.getSessionMessage(id))await db.enqueueSessionMessage({id,provider:task.provider,threadId:task.threadId,sourceTaskId:task.id,prompt:item.prompt,createdAt:item.createdAt,updatedAt:now(),...(typeof item.error==="string"&&item.error.startsWith("paid-credit-approved:")?{error:item.error}:{})});
          await db.deleteSessionMessage(item.id);
        }
        return true;
      }).catch(error=>deps.warn(error,"Queued messages of a moved session will follow later."));
    }
  };

  function register(app:FastifyInstance,tools:{
    taskFromParams(params:unknown):Promise<{task:DeckTask}>;
    idempotent(request:FastifyRequest,action:string,body:unknown,run:()=>Promise<unknown>):Promise<unknown>;
    parseCreate(body:unknown):Record<string,unknown>&{provider:ProviderId;prompt:string;workspaceId:string};
    consent(request:FastifyRequest,provider:ProviderId):Promise<unknown>;
  }){
    app.get("/api/run-on-pc",()=>view());
    const linkParams=(request:FastifyRequest)=>z.object({linkId:z.string().uuid()}).parse(request.params).linkId,side=z.enum(["server","device"]);
    const audit=(request:FastifyRequest,action:string,detail:string)=>db.appendAudit({createdAt:now(),actor:String((request as any).actor??"unknown"),action,provider:null,taskId:null,projectId:null,outcome:"success",detail});
    /** Counts files and size before anything is copied. */
    app.post("/api/run-on-pc/preview",{config:{rateLimit:{max:60,timeWindow:"1 minute"}}},async request=>{
      const body=z.object({workspaceId:z.string().min(1).max(100),folder:folderSchema,prompt:z.string().max(20_000).default("")}).strict().parse(request.body);return preview(body.workspaceId,body.folder,body.prompt);
    });
    app.post("/api/run-on-pc/suggest",{config:{rateLimit:{max:120,timeWindow:"1 minute"}}},async request=>{
      const body=z.object({workspaceId:z.string().min(1).max(100),prompt:z.string().max(20_000).default(""),task:z.object({provider:z.string().min(1).max(40),taskId:z.string().min(1).max(200)}).strict().nullable().default(null)}).strict().parse(request.body);
      return suggest(body.workspaceId,body.prompt,body.task?(await tools.taskFromParams(body.task)).task:null);
    });
    const projectParams=(request:FastifyRequest)=>z.object({workspaceId:z.string().min(1).max(100)}).parse(request.params).workspaceId,projectView=(workspaceId:string)=>{const{revision,projects:list,serverWords,always}=projects.of(workspaceId);return{revision,projects:list,serverWords,always};};
    app.get("/api/run-on-pc/projects/:workspaceId",async request=>projectView(projectParams(request)));
    app.put("/api/run-on-pc/projects/:workspaceId",async request=>{
      const name=z.string().trim().min(1).max(80),place=z.string().trim().min(1).max(1_000).refine(value=>!value.startsWith("/")&&!/[\\\0]/.test(value)&&!value.split("/").some(part=>!part||part==="."||part===".."),{message:"Name a folder inside the workspace."}),list=z.array(place).max(30);
      const workspaceId=projectParams(request),body=z.object({revision:z.number().int().min(0),serverWords:z.array(name).max(50),projects:z.array(z.object({id:z.string().uuid(),name,aliases:z.array(name).max(40),folders:list,reads:list,copies:list,ask:z.boolean(),joins:z.boolean().default(false),fresh:z.object({label:z.string().trim().max(80),prefix:place,command:z.string().trim().min(1).max(500)}).strict().nullable().default(null)}).strict()).max(200)}).strict().parse(request.body);
      const workspace=await db.getWorkspace(workspaceId);if(!workspace||workspace.hostId!==LOCAL_HOST_ID)throw Object.assign(new Error("Choose the workspace on the server first."),{statusCode:409,code:"RUN_ON_PC_ONDEVICE"});
      return tools.idempotent(request,`run-on-pc-projects:${workspaceId}`,body,async()=>{await projects.save(workspaceId,body.revision,body);await audit(request,"pc-projects-save",`workspace=${workspaceId};projects=${body.projects.length}`);return projectView(workspaceId);});
    });
    app.put("/api/run-on-pc/always/:workspaceId",async request=>{
      const workspaceId=projectParams(request),body=z.object({always:z.boolean()}).strict().parse(request.body),workspace=await db.getWorkspace(workspaceId);
      if(!workspace||workspace.archivedAt||workspace.hostId!==LOCAL_HOST_ID)throw Object.assign(new Error("Choose the workspace on the server first."),{statusCode:409,code:"RUN_ON_PC_ONDEVICE"});
      return tools.idempotent(request,`run-on-pc-always:${workspaceId}`,body,async()=>{await projects.setAlways(workspaceId,body.always);await audit(request,"pc-always",`workspace=${workspaceId};always=${body.always}`);deps.changed();return view();});
    });
    app.post("/api/run-on-pc/general",async request=>{
      const body=z.object({name:z.string().trim().min(1).max(60)}).strict().parse(request.body);
      return tools.idempotent(request,"run-on-pc-general",body,async()=>{const workspace=await folders.general(body.name);await audit(request,"pc-workspace-create",`workspace=${workspace.id}`);return{workspace};});
    });
    app.post("/api/run-on-pc/folders/:linkId/resolve",{bodyLimit:4*1024*1024},async request=>{
      const linkId=linkParams(request),body=z.object({choices:z.array(z.object({path:z.string().min(1).max(4_000),use:side}).strict()).max(5_000).default([]),rest:side.nullable().optional(),deleted:z.enum(["apply","restore"]).nullable().optional()}).strict().parse(request.body);
      return tools.idempotent(request,`run-on-pc-resolve:${linkId}`,body,async()=>{
        const link=await folders.resolve(linkId,body);await audit(request,"pc-folder-resolve",`link=${linkId};choices=${link.choices.length};deleted=${body.deleted??"-"}`);
        // A waiting run goes on with the answer; without one the files are compared right away.
        if(!runs.list().some(run=>runLinks(run).includes(linkId)&&run.state==="asking")&&!link.onDevice)await folders.syncNow(linkId).catch(()=>{});
        void giveBack();return{folders:folders.view()};
      });
    });
    app.post("/api/run-on-pc/folders/:linkId/:action",async request=>{
      const linkId=linkParams(request),{action}=z.object({action:z.enum(["release","sync","undo","forget","whole","seen"])}).parse(request.params),body=z.object({runId:z.string().max(40).optional()}).strict().parse(request.body??{});
      return tools.idempotent(request,`run-on-pc-${action}:${linkId}`,body,async()=>{
        const busy=action!=="seen"&&runs.moving(linkId);if(busy)throw Object.assign(new Error("A session is being moved in this folder."),{statusCode:409,code:"FOLDER_BUSY"});
        const result=action==="undo"?await folders.undo(linkId,z.string().parse(body.runId)):null;
        if(action==="release")await folders.release(linkId);else if(action==="sync")await folders.syncNow(linkId);else if(action==="forget")await folders.forget(linkId);else if(action==="whole")await folders.sendWhole(linkId);else if(action==="seen")await folders.asideSeen(linkId);
        await audit(request,`pc-folder-${action}`,`link=${linkId}${result?`;restored=${result.restored};left=${result.left.length}`:""}`);
        return{folders:folders.view(),...(result?{undo:result}:{})};
      });
    });
    // A question and its answer are two requests.
    app.post("/api/run-on-pc/tasks",{config:{rateLimit:{max:12,timeWindow:"1 minute"}}},async request=>{
      const{folder:chosen="",folderPicked,fresh:from,auto:find,...rest}=(request.body??{}) as Record<string,unknown>,auto=z.boolean().default(false).parse(find),folder=folderSchema.parse(chosen),picked=z.boolean().default(false).parse(folderPicked),fresh=z.string().uuid().nullable().default(null).parse(from),body=tools.parseCreate(rest);await tools.consent(request,body.provider);
      return tools.idempotent(request,"run-on-pc-create",{...body,folder,...(fresh?{fresh}:{}),...(auto?{auto}:{})},async()=>{
        // Decided here from the very text that is sent. Without one clear folder nothing starts and the owner is asked.
        if(auto){
          const found=await suggest(body.workspaceId,body.prompt.slice(0,20_000),null);
          // Refusals, not answers: a page that lost the reply must know that nothing began and keep the text.
          if(found.server&&projects.of(body.workspaceId).always)throw Object.assign(new Error("This is work for the server. Nothing was started on the PC."),{statusCode:409,code:"RUN_ON_PC_STAYS"});
          if(found.folder===null)throw Object.assign(new Error("Choose the folder for the PC first. Nothing was started."),{statusCode:409,code:"RUN_ON_PC_ASK"});
          return{run:deviceRunView(await service.startCreate(body,found.folder))};
        }
        const run=deviceRunView(await service.startCreate(body,fresh?await newFolder(body.provider,body.workspaceId,fresh):folder));
        // Only a choice of the owner teaches something, never a guess of the server.
        if(picked&&!fresh)await projects.learn(body.workspaceId,body.prompt,folder).catch(error=>deps.warn(error,"The chosen folder could not be remembered."));
        return{run};
      });
    });
    app.post("/api/run-on-pc/runs/:runId/answer",async request=>{
      const{runId}=z.object({runId:z.string().uuid()}).parse(request.params),body=z.object({answer:z.enum(["stay","retry","cancel"])}).strict().parse(request.body);
      return tools.idempotent(request,`run-on-pc-answer:${runId}`,body,async()=>({run:deviceRunView(await runs.answer(runId,body.answer))}));
    });
    app.get("/api/tasks/:provider/:taskId/device",async request=>{const{task}=await tools.taskFromParams(request.params);return deviceOf(task);});
    app.put("/api/tasks/:provider/:taskId/device",async request=>{
      const{task}=await tools.taskFromParams(request.params),body=z.object({onDevice:z.boolean(),folder:folderSchema}).strict().parse(request.body);
      return tools.idempotent(request,`task-device:${task.id}`,body,async()=>{
        service.assertHere(task);
        if(!task.owned||task.ownership==="external"||!task.threadId)throw Object.assign(new Error("Only a confirmed session owned by Claudex Workhouse can change its computer."),{statusCode:409,code:"RUN_ON_PC_SESSION"});
        const place=body.onDevice||folders.linksOf(task).length?await otherPlace(task.provider,task.workspaceId,body.folder,task):null;
        // The link stands for the folder on the PC, which may not exist yet.
        await runs.reserve(task.provider,task.threadId,!place||place.onDevice===body.onDevice?null:place.onDevice?place.other:{hostId:place.other.hostId,workspaceId:place.link.id});
        await folders.tidy(id=>runs.reserved(id)||runs.list().some(run=>runLinks(run).includes(id)));
        return deviceOf(task);
      });
    });
    app.get("/api/tasks/:provider/:taskId/earlier",async request=>{
      const{task}=await tools.taskFromParams(request.params),conversation=await earlierOf(task);
      return{parts:conversation?.parts??[],truncated:conversation?.truncated??false};
    });
  }
  async function deviceOf(task:DeckTask){
    const current=await status(),owned=task.owned&&task.ownership!=="external"&&Boolean(task.threadId),link=folders.linksOf(task)[0]??null,next=runs.next(task.provider,task.threadId);
    const here=Boolean(current.device&&(task.executionHostId??LOCAL_HOST_ID)===current.device.hostId);
    return{device:current.device,reason:!owned?"session" as const:here&&!link?"onDevice" as const:runOnPcReason(current,task.provider),here,onDevice:next?next.hostId===current.device?.hostId:here,folder:link?.path??folders.links().find(item=>item.id===next?.workspaceId)?.path??"",workspaceId:task.workspaceId??null,movedTo:await movedTask(task)};
  }
  const giveBack=()=>folders.tick(linkId=>runs.moving(linkId)).catch(error=>deps.warn(error,"Files could not be brought back from the PC."));
  const timer=setInterval(()=>void giveBack(),RETURN_EVERY_MS);timer.unref?.();
  return{...service,folders,register,close:()=>clearInterval(timer)};
}
export type RunOnPc=Awaited<ReturnType<typeof createRunOnPc>>;
export type{DeviceRun};
