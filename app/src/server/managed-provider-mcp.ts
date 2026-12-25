import crypto from "node:crypto";
import {effectiveDelegationSettings} from "./execution-defaults.js";
import {requireEnabledModels} from "./global-model-settings.js";
import { persistAsyncUserInput } from "./async-user-input.js";
import fs from "node:fs";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import type { DeckDatabase } from "./db/client.js";
import { assertAutomationSupported, assertAutomationWithinSource, automationLevel, permissionForAutomation, type AutomationLevel } from "./automation-level.js";
import { normalizeDelegationSettings } from "./delegation-settings.js";
import { resolveManagedModel, type ManagedModelCatalog } from "./managed-provider-models.js";
import type { CollaborationOrchestrator } from "./collaboration/orchestrator.js";
import type { ActiveSourceSnapshot } from "./collaboration/orchestrator.js";
import { ProviderResultAdapter } from "./collaboration/provider-result.js";
import { answerManagedRequest, remoteManagedSource } from "./managed-provider-remote.js";
import { isLoopbackAddress } from "./security/auth.js";
import type { CollaborationParticipant, CollaborationRun, CollaborationSession, DeckTask, ProviderId } from "./types.js";
import {ManagedScheduleStore,parseScheduleReference,scheduleReference,validateStartAt,type ManagedSchedule,type ManagedScheduleInput} from "./managed-provider-schedule.js";
import {normalizeWorkspaceInstructionProfile,workspaceInstructionProfileSchema,workspaceInstructionSettingKey} from "./workspace-instructions.js";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TERMINAL=new Set(["completed","failed","stopped"]);
const LIVE_TURN=new Set(["pending","queued","running","waiting"]);
const providerSchema=z.enum(["codex","claude","deepseek","ollama","antigravity","grok"]);

function sha(value:string){return crypto.createHash("sha256").update(value).digest("hex");}
function stable(value:unknown):string{
  if(Array.isArray(value))return`[${value.map(stable).join(",")}]`;
  if(value&&typeof value==="object")return`{${Object.entries(value as Record<string,unknown>).sort(([a],[b])=>a.localeCompare(b)).map(([key,item])=>`${JSON.stringify(key)}:${stable(item)}`).join(",")}}`;
  return JSON.stringify(value);
}
function secureEqual(left:string,right:string){const a=Buffer.from(left),b=Buffer.from(right);return a.length===b.length&&crypto.timingSafeEqual(a,b);}
function delay(ms:number){return new Promise(resolve=>setTimeout(resolve,ms));}

export type ManagedProviderSnapshot={
  provider:ProviderId;ownership:"claudex-workhouse";source:"claudex-workhouse";workspace:string;workspaceId:string;
  collaborationId:string|null;taskId:string;threadId:string|null;status:string;result:string|null;error:string|null;model:string|null;
};

type RefreshTask=(task:DeckTask)=>Promise<DeckTask>;
type ResumeTask=(task:DeckTask,prompt:string)=>Promise<DeckTask>;
type ProviderExecutionGate=(provider:ProviderId,model?:string|null)=>Promise<void>;

/** Refuses, with the reason, a provider the source task's own computer cannot run. */
type HostProviderGate=(source:DeckTask,provider:ProviderId)=>Promise<void>;

export class ManagedProviderBridge{
  private owner=crypto.randomUUID();
  private results=new ProviderResultAdapter();
  private scheduleStore?:ManagedScheduleStore;
  private scheduleTimer:NodeJS.Timeout|null=null;
  private scheduleTick:Promise<void>|null=null;
  private get schedules(){return this.scheduleStore??=new ManagedScheduleStore(this.db);}
  constructor(private db:DeckDatabase,private collaboration:CollaborationOrchestrator,private refreshTask:RefreshTask,private resumeTask:ResumeTask,private beforeProviderExecution:ProviderExecutionGate=async()=>{},private modelCatalog?:()=>Promise<ManagedModelCatalog>,private hostGate:HostProviderGate=async()=>{}){}

  remoteSource(hostId:string,taskId:string,level:AutomationLevel){return remoteManagedSource(this.db,hostId,taskId,level);}

  async models(input:{provider:ProviderId;model?:string}){
    if(!this.modelCatalog)throw new Error("Managed model catalog is unavailable; no model was selected.");
    const catalog=await this.modelCatalog(),delegation=(await effectiveDelegationSettings(this.db))[input.provider];
    return{provider:input.provider,source:"global-enabled-catalog",updatedAt:catalog.updatedAt,models:catalog.settings[input.provider].models,configuredModel:delegation.model,reasoningEffort:delegation.reasoningEffort,launchMode:delegation.launchMode,configuredModelEnabled:!delegation.model||delegation.model==="default"||catalog.settings[input.provider].models.some(item=>item.id===delegation.model),resolvedModel:input.model?resolveManagedModel(catalog.settings,input.provider,input.model):null,availability:"Enabled configuration, not a provider authentication or execution probe."};
  }

  private async restoreLegacyIdentity(task:DeckTask){
    if(task.workspaceId){const stored=await this.db.getWorkspace(task.workspaceId);if(stored&&!stored.archivedAt)return task;task={...task,workspaceId:null};}
    if(task.executionHostId&&task.executionHostId!=="local"||!task.cwd||!path.isAbsolute(task.cwd))return task;
    const canonical=task.cwd,stat=fs.statSync(canonical);if(!stat.isDirectory())throw Object.assign(new Error("Workspace is not a directory."),{code:"ENOTDIR"});fs.accessSync(canonical,fs.constants.R_OK|fs.constants.X_OK);
    let workspace=(await this.db.listWorkspaces({hostId:"local",includeArchived:false})).find(item=>path.resolve(item.canonicalPath)===canonical);
    // The store keys roots by canonical path too, so it may return a root that
    // was already registered under a different id -- link to the one it returns.
    if(!workspace){const timestamp=new Date().toISOString(),suffix=sha(canonical).slice(0,24),rootId=`session-root:${suffix}`;const storedRoot=await this.db.upsertWorkspaceRoot({id:rootId,hostId:"local",displayName:path.basename(canonical)||canonical,canonicalPath:canonical,allowCreate:false,allowRegister:false,allowClone:false,allowDelete:false,createdAt:timestamp,verifiedAt:timestamp,disabledAt:null});workspace=await this.db.upsertWorkspace({id:`session-workspace:${suffix}`,projectId:task.projectId,hostId:"local",rootId:storedRoot?.id??rootId,relativePath:".",canonicalPath:canonical,displayName:path.basename(canonical)||canonical,workspaceType:"existing",gitRemote:null,defaultBranch:null,lastKnownCommit:null,lastGitStatus:null,lastVerifiedAt:timestamp,createdAt:timestamp,updatedAt:timestamp,archivedAt:null});}
    const recovered=await this.db.upsertTask({...task,executionHostId:"local",workspaceId:workspace.id,metadata:{...task.metadata,managedWorkspaceRecoveredAt:new Date().toISOString()}});
    await this.db.appendAudit({createdAt:new Date().toISOString(),actor:`agent-task:${task.id}`,action:"managed-workspace-recovery",provider:task.provider,taskId:task.id,projectId:task.projectId,hostId:"local",workspaceId:workspace.id,outcome:"success",detail:"stored-session-cwd"});
    return recovered;
  }

  async authenticate(taskId:string|undefined,token:string|undefined){
    if(!taskId||!token)throw Object.assign(new Error("Managed provider task identity is required."),{statusCode:401});
    let task=await this.db.getTask(taskId),expected=typeof task?.metadata?.managedProviderCapabilityHash==="string"?task.metadata.managedProviderCapabilityHash:"";
    if(!task||task.ownership!=="claudex-workhouse"||!task.owned||!expected||!secureEqual(sha(token),expected))throw Object.assign(new Error("Managed provider task identity is invalid."),{statusCode:403});
    task=await this.restoreLegacyIdentity(task);
    if(!task.workspaceId||!task.executionHostId)throw Object.assign(new Error("The current task has no workspace value."),{statusCode:409});
    return task;
  }

  private async idempotent<T>(source:DeckTask,operation:string,key:string,body:unknown,run:()=>Promise<T>):Promise<T>{
    if(!UUID.test(key))throw Object.assign(new Error("A UUID idempotency key is required."),{statusCode:400});
    const sourceScope=source.providerSessionId??source.threadId??source.id;
    const action=`managed-provider:${source.provider}:${source.executionHostId??"unknown"}:${source.workspaceId??"unknown"}:${sourceScope}:${operation}`,requestHash=sha(stable(body)),timestamp=new Date();
    const claim=await this.db.claimIdempotency({key,action,requestHash,ownerToken:this.owner,now:timestamp.toISOString(),staleBefore:new Date(timestamp.getTime()-2*60_000).toISOString(),pruneBefore:new Date(timestamp.getTime()-7*24*60*60_000).toISOString()});
    if(!claim.claimed){
      if(claim.requestHash!==requestHash)throw Object.assign(new Error("Idempotency key was used for a different managed provider request."),{statusCode:409});
      if(claim.state==="completed")return claim.response as T;
      if(claim.state==="failed"){
        const recorded=claim.response as any;
        if(recorded?.code==="PROVIDER_START_PENDING"&&typeof recorded?.collaborationId==="string"){
          const recovered=await this.collaborationSnapshot(source,recorded.collaborationId);
          if(recovered)return recovered as T;
        }
        throw Object.assign(new Error(typeof recorded?.error==="string"?recorded.error:"The original managed provider request failed."),{statusCode:Number(recorded?.statusCode)||500,code:recorded?.code??"REQUEST_FAILED",collaborationId:recorded?.collaborationId});
      }
      throw Object.assign(new Error("The original managed provider request is still pending; it was not repeated."),{statusCode:409,code:"REQUEST_PENDING"});
    }
    try{
      const response=await run();
      await this.db.finishIdempotency({key,action,ownerToken:this.owner,state:"completed",response,now:new Date().toISOString()});
      return response;
    }catch(error){
      await this.db.finishIdempotency({key,action,ownerToken:this.owner,state:"failed",response:{error:error instanceof Error?error.message:String(error),statusCode:Number((error as any)?.statusCode)||500,code:(error as any)?.code??null,collaborationId:(error as any)?.collaborationId??null},now:new Date().toISOString()}).catch(()=>{});
      throw error;
    }
  }

  private async collaborationSnapshot(source:DeckTask,collaborationId:string,refresh=true):Promise<ManagedProviderSnapshot|null>{
    const detail=await this.collaboration.detail(collaborationId),session=detail.session as CollaborationSession;
    if(session.mode!=="assist"||!session.sourceTaskId||!await this.sameOrchestratorScope(source,session.sourceTaskId))throw Object.assign(new Error("Managed provider task is outside the current Claudex Workhouse workspace scope."),{statusCode:403});
    const participants=detail.participants as CollaborationParticipant[],assistant=participants.find(item=>item.id!==session.primaryParticipantId);
    const runs=(detail.runs as CollaborationRun[]).filter(item=>item.participantId===assistant?.id&&item.providerTaskId).sort((a,b)=>b.sequence-a.sequence),run=runs[0];
    if(!assistant||!run?.providerTaskId)return null;
    let task=await this.db.getTask(run.providerTaskId);if(!task)return null;
    if(refresh&&!TERMINAL.has(task.status))task=await this.refreshTask(task).catch(()=>task!);
    task=await this.db.upsertTask({...task,ownership:"claudex-workhouse",source:"claudex-workhouse",owned:true,metadata:{...task.metadata,managedProviderSourceTaskId:session.sourceTaskId,managedProviderCollaborationId:session.id}});
    return this.snapshot(task,session.id);
  }

  private inOrchestratorScope(source:DeckTask,target:DeckTask){
    return Boolean(source.owned&&target.owned&&source.ownership==="claudex-workhouse"&&target.ownership==="claudex-workhouse"&&source.source==="claudex-workhouse"&&target.source==="claudex-workhouse"&&source.executionHostId&&source.executionHostId===target.executionHostId&&source.workspaceId&&source.workspaceId===target.workspaceId);
  }

  private async sameOrchestratorScope(source:DeckTask,sourceTaskId:string){
    if(sourceTaskId===source.id)return true;
    const original=await this.db.getTask(sourceTaskId);
    return Boolean(original&&this.inOrchestratorScope(source,original));
  }

  private async resolveManagedTask(source:DeckTask,reference:string){
    const exact=await this.db.getTask(reference);
    if(exact&&this.inOrchestratorScope(source,exact))return exact;
    if(!source.executionHostId||!source.workspaceId)return null;
    return this.db.getManagedTaskByReference(reference,source.executionHostId,source.workspaceId);
  }

  private async linkedTask(source:DeckTask,taskId:string,refresh=true){
    let task=await this.resolveManagedTask(source,taskId);
    let linkedSourceId=typeof task?.metadata?.managedProviderSourceTaskId==="string"?task.metadata.managedProviderSourceTaskId:null;
    if(task&&(!linkedSourceId||!await this.sameOrchestratorScope(source,linkedSourceId))&&typeof task.metadata?.collaborationSessionId==="string"){
      const session=await this.db.getCollaborationSession(task.metadata.collaborationSessionId) as CollaborationSession|null;
      const runLinked=session?Boolean((await this.db.listCollaborationRuns(session.id)).some((run:CollaborationRun)=>run.providerTaskId===task!.id)):false;
      if(session?.mode==="assist"&&runLinked&&session.sourceTaskId&&await this.sameOrchestratorScope(source,session.sourceTaskId)){linkedSourceId=session.sourceTaskId;task=await this.db.upsertTask({...task,metadata:{...task.metadata,managedProviderSourceTaskId:linkedSourceId,managedProviderCollaborationId:session.id,managedProviderLinkRecoveredAt:new Date().toISOString()}});}
    }
    if(!task||!this.inOrchestratorScope(source,task))throw Object.assign(new Error("Managed provider task not found in the current Claudex Workhouse workspace scope."),{statusCode:404});
    if(refresh&&!TERMINAL.has(task.status))task=await this.refreshTask(task).catch(()=>task!);
    return task;
  }

  private async snapshot(task:DeckTask,collaborationId:string|null):Promise<ManagedProviderSnapshot>{
    const workspace=task.workspaceId?await this.db.getWorkspace(task.workspaceId):null;
    let error=task.error;
    if(!error&&collaborationId){
      const run=(await this.db.listCollaborationRuns(collaborationId) as CollaborationRun[]).find(item=>item.providerTaskId===task.id&&item.status==="timed-out");
      if(run)error=`Execution deadline reached at ${run.deadlineAt}.`;
    }
    return{provider:task.provider,ownership:"claudex-workhouse",source:"claudex-workhouse",workspace:workspace?.displayName??task.projectId,workspaceId:task.workspaceId??"",collaborationId,taskId:task.id,threadId:task.providerSessionId??task.threadId,status:task.status,result:task.result,error,model:task.requestedModel??null};
  }

  private resolveSourceSnapshot(source:DeckTask,input:{prompt:string;sourceContent?:string}):ActiveSourceSnapshot{
    const capturedAt=new Date().toISOString(),explicit=input.sourceContent?.trim();
    if(explicit)return{sourceTaskId:source.id,provider:source.provider,content:explicit,capturedAt,source:"explicit"};
    if(source.status==="completed")return{sourceTaskId:source.id,provider:source.provider,content:this.results.extract(source).content,capturedAt,source:"completed-result"};
    return{sourceTaskId:source.id,provider:source.provider,content:input.prompt.trim(),capturedAt,source:"current-request"};
  }

  async create(source:DeckTask,input:{provider:ProviderId;prompt:string;title?:string;sourceContent?:string;automationLevel?:AutomationLevel;model?:string|null;reasoningEffort?:string|null;serviceTier?:"priority"|null;startAt?:string;idempotencyKey:string}){
    const settings=await effectiveDelegationSettings(this.db),selected=settings[input.provider],requested=input.model??selected.model;
    const catalog=this.modelCatalog?await this.modelCatalog():null;
    if(catalog&&!input.model)requireEnabledModels(catalog.settings,[{provider:input.provider,model:requested}]);
    const model=requested&&requested!=="default"&&catalog?resolveManagedModel(catalog.settings,input.provider,requested):requested;
    await this.beforeProviderExecution(input.provider,model);
    await this.hostGate(source,input.provider);
    if(input.startAt!==undefined)return this.schedule(source,input,settings,model);
    return this.idempotent(source,"create",input.idempotencyKey,input,async()=>{
      if(settings[input.provider].launchMode!=="managed")throw Object.assign(new Error(`${input.provider} delegation is configured for direct execution, not Claudex Workhouse managed execution.`),{statusCode:409,code:"MANAGED_DELEGATION_DISABLED"});
      // Omitting automationLevel keeps the historical contract: the target
      // inherits the source's effective mode. An explicit value selects any
      // level at or below it, so analysis can ask for read and implementation
      // can ask for full/write -- neither is a workspace-exclusivity workaround.
      const sourceAutomation=automationLevel(source.metadata?.automationLevel,source.permissionProfile);
      const targetAutomationLevel=input.automationLevel?assertAutomationWithinSource(input.automationLevel,sourceAutomation):sourceAutomation;
      assertAutomationSupported(input.provider,targetAutomationLevel);
      const sourceSnapshot=this.resolveSourceSnapshot(source,input),detail=await this.collaboration.createAssist({sourceTask:source,targetProvider:input.provider,executionHostId:source.executionHostId!,workspaceId:source.workspaceId!,title:input.title?.trim()||`${source.title} · ${input.provider} managed task`,prompt:input.prompt,sourceSnapshot,targetAutomationLevel,preserveRequestPaths:true,timeoutMs:2*60*60_000,model,reasoningEffort:input.reasoningEffort===undefined?selected.reasoningEffort:input.reasoningEffort,serviceTier:input.serviceTier===undefined?("serviceTier" in selected?selected.serviceTier:null):input.serviceTier});
      const collaborationId=(detail.session as CollaborationSession).id,deadline=Date.now()+20_000;
      let snapshot:ManagedProviderSnapshot|null=null;
      do{snapshot=await this.collaborationSnapshot(source,collaborationId);if(snapshot&&(snapshot.threadId||TERMINAL.has(snapshot.status)))break;if(!snapshot)await this.assertStarting(collaborationId);await delay(250);}while(Date.now()<deadline);
      if(!snapshot)throw Object.assign(new Error("Claudex Workhouse created the managed Assist but the provider task has not been assigned yet."),{statusCode:503,code:"PROVIDER_START_PENDING",collaborationId});
      await this.db.appendAudit({createdAt:new Date().toISOString(),actor:`agent-task:${source.id}`,action:"managed-provider-create",provider:snapshot.provider,taskId:snapshot.taskId,projectId:source.projectId,hostId:source.executionHostId,workspaceId:source.workspaceId,outcome:"success",detail:`source=${source.id};collaboration=${collaborationId};automation=${targetAutomationLevel};permission=${permissionForAutomation(snapshot.provider,targetAutomationLevel)}`});
      return snapshot;
    });
  }

  /** A start the host refused leaves no task to look at, so its reason is passed on instead of a pending answer. */
  private async assertStarting(collaborationId:string){
    const failed=(await this.db.listCollaborationRuns(collaborationId) as CollaborationRun[]).find(item=>item.status==="failed"&&!item.providerTaskId);
    if(failed)throw Object.assign(new Error(`The managed session could not start on this host (${failed.errorCategory??"provider-failed"}). No other provider or model was used.`),{statusCode:409,code:failed.errorCategory??"PROVIDER_START_FAILED",collaborationId});
  }

  // Deferred start: validated now, persisted, and launched by the scheduler at
  // startAt through the same create path (its own idempotency key), so the
  // launched task is an ordinary managed task owned by the same source.
  private async schedule(source:DeckTask,input:{provider:ProviderId;prompt:string;title?:string;sourceContent?:string;automationLevel?:AutomationLevel;model?:string|null;reasoningEffort?:string|null;serviceTier?:"priority"|null;startAt?:string;idempotencyKey:string},settings:Awaited<ReturnType<typeof effectiveDelegationSettings>>,model:string|null|undefined){
    const startAt=validateStartAt(input.startAt!);
    return this.idempotent(source,"create",input.idempotencyKey,input,async()=>{
      if(settings[input.provider].launchMode!=="managed")throw Object.assign(new Error(`${input.provider} delegation is configured for direct execution, not Claudex Workhouse managed execution.`),{statusCode:409,code:"MANAGED_DELEGATION_DISABLED"});
      const sourceAutomation=automationLevel(source.metadata?.automationLevel,source.permissionProfile);
      const targetAutomationLevel=input.automationLevel?assertAutomationWithinSource(input.automationLevel,sourceAutomation):sourceAutomation;
      assertAutomationSupported(input.provider,targetAutomationLevel);
      const stored:ManagedScheduleInput={provider:input.provider,prompt:input.prompt,automationLevel:targetAutomationLevel,model:model??null,...(input.title!==undefined?{title:input.title}:{}),...(input.sourceContent!==undefined?{sourceContent:input.sourceContent}:{}),...(input.reasoningEffort!==undefined?{reasoningEffort:input.reasoningEffort}:{}),...(input.serviceTier!==undefined?{serviceTier:input.serviceTier}:{})};
      const record=await this.schedules.add({sourceTaskId:source.id,executionHostId:source.executionHostId!,workspaceId:source.workspaceId!,input:stored,startAt});
      await this.db.appendAudit({createdAt:new Date().toISOString(),actor:`agent-task:${source.id}`,action:"managed-provider-schedule",provider:input.provider,taskId:source.id,projectId:source.projectId,hostId:source.executionHostId,workspaceId:source.workspaceId,outcome:"success",detail:`schedule=${record.id};startAt=${startAt};automation=${targetAutomationLevel}`});
      return this.scheduleSnapshot(source,record);
    });
  }

  private async scheduleSnapshot(source:DeckTask,record:ManagedSchedule){
    const workspace=await this.db.getWorkspace(record.workspaceId);
    let task:ManagedProviderSnapshot|null=null;
    if(record.taskId)task=await this.get(source,{taskId:record.taskId}).catch(()=>null);
    return{provider:record.input.provider,ownership:"claudex-workhouse" as const,source:"claudex-workhouse" as const,workspace:workspace?.displayName??record.workspaceId,workspaceId:record.workspaceId,scheduleId:scheduleReference(record.id),startAt:record.startAt,scheduleStatus:record.status,title:record.input.title??null,model:record.input.model??null,
      taskId:task?.taskId??scheduleReference(record.id),collaborationId:task?.collaborationId??record.collaborationId,threadId:task?.threadId??null,status:task?.status??record.status,result:task?.result??null,error:task?.error??record.error};
  }

  private async scheduleFor(source:DeckTask,id:string){
    const record=(await this.schedules.list()).find(item=>item.id===id);
    if(!record||record.executionHostId!==source.executionHostId||record.workspaceId!==source.workspaceId)throw Object.assign(new Error("Scheduled managed task not found in the current Claudex Workhouse workspace scope."),{statusCode:404});
    return record;
  }

  async listSchedules(source:DeckTask,input:{includeFinished?:boolean}={}){
    const records=(await this.schedules.list()).filter(item=>item.executionHostId===source.executionHostId&&item.workspaceId===source.workspaceId&&(input.includeFinished||item.status==="scheduled"||item.status==="starting")).sort((a,b)=>a.startAt.localeCompare(b.startAt));
    return{schedules:await Promise.all(records.map(record=>this.scheduleSnapshot(source,record)))};
  }

  async cancelSchedule(source:DeckTask,input:{scheduleId:string}){
    const id=parseScheduleReference(input.scheduleId)??input.scheduleId,record=await this.schedules.cancel(id,{executionHostId:source.executionHostId!,workspaceId:source.workspaceId!});
    await this.db.appendAudit({createdAt:new Date().toISOString(),actor:`agent-task:${source.id}`,action:"managed-provider-schedule-cancel",provider:record.input.provider,taskId:source.id,projectId:source.projectId,hostId:source.executionHostId,workspaceId:source.workspaceId,outcome:"success",detail:`schedule=${record.id}`});
    return this.scheduleSnapshot(source,record);
  }

  // Launches due schedules. Each launch reuses the record's launch key, so a
  // crash between claim and finish retries without creating a second task.
  async runDueSchedules(){
    const due=await this.schedules.claimDue();
    for(const record of due){
      try{
        const source=await this.db.getTask(record.sourceTaskId);
        if(!source)throw Object.assign(new Error("The source task of this schedule no longer exists."),{code:"MANAGED_SCHEDULE_SOURCE_MISSING"});
        const scoped={...source,executionHostId:record.executionHostId,workspaceId:record.workspaceId} as DeckTask;
        const launched=await this.create(scoped,{...record.input,idempotencyKey:record.launchKey}) as ManagedProviderSnapshot;
        await this.schedules.finish(record.id,{status:"started",taskId:launched.taskId,collaborationId:launched.collaborationId,error:null});
      }catch(error){
        const message=error instanceof Error?error.message:String(error),collaborationId=typeof (error as any)?.collaborationId==="string"?(error as any).collaborationId:null;
        await this.schedules.finish(record.id,{status:"failed",error:message,collaborationId}).catch(()=>{});
        await this.db.appendAudit({createdAt:new Date().toISOString(),actor:"managed-provider-scheduler",action:"managed-provider-schedule-launch",provider:record.input.provider,taskId:record.sourceTaskId,projectId:null,hostId:record.executionHostId,workspaceId:record.workspaceId,outcome:"failure",detail:`schedule=${record.id};error=${message.slice(0,300)}`}).catch(()=>{});
      }
    }
  }

  // Owner view for the web UI: every workspace, pending plus recent failures.
  async ownerSchedules(){
    const cutoff=Date.now()-24*60*60_000,records=(await this.schedules.list()).filter(item=>item.status==="scheduled"||item.status==="starting"||item.status==="failed"&&Date.parse(item.updatedAt)>=cutoff).sort((a,b)=>a.startAt.localeCompare(b.startAt));
    return Promise.all(records.map(record=>this.publicSchedule(record)));
  }

  private async publicSchedule(record:ManagedSchedule){
    const source=await this.db.getTask(record.sourceTaskId).catch(()=>null),prompt=record.input.prompt.replace(/\s+/g," ").trim();
    return{id:record.id,provider:record.input.provider,model:record.input.model??null,title:record.input.title??null,promptPreview:prompt.length>120?`${prompt.slice(0,119)}…`:prompt,automationLevel:record.input.automationLevel??null,startAt:record.startAt,status:record.status,error:record.error,attempts:record.attempts,taskId:record.taskId,executionHostId:record.executionHostId,workspaceId:record.workspaceId,sourceTaskId:record.sourceTaskId,sourceTitle:source?.title??null,sourceProvider:source?.provider??null,createdAt:record.createdAt,updatedAt:record.updatedAt};
  }

  async ownerCancelSchedule(id:string,actor:string){
    const record=await this.schedules.cancel(id);
    await this.db.appendAudit({createdAt:new Date().toISOString(),actor,action:"managed-provider-schedule-cancel",provider:record.input.provider,taskId:record.sourceTaskId,projectId:null,hostId:record.executionHostId,workspaceId:record.workspaceId,outcome:"success",detail:`schedule=${record.id};by=owner`});
    return this.publicSchedule(record);
  }

  async ownerStartSchedule(id:string,actor:string){
    const record=await this.schedules.startNow(id);
    await this.db.appendAudit({createdAt:new Date().toISOString(),actor,action:"managed-provider-schedule-start-now",provider:record.input.provider,taskId:record.sourceTaskId,projectId:null,hostId:record.executionHostId,workspaceId:record.workspaceId,outcome:"success",detail:`schedule=${record.id};by=owner`});
    if(!this.scheduleTick)this.scheduleTick=this.runDueSchedules().catch(()=>{}).finally(()=>{this.scheduleTick=null;});
    await this.scheduleTick;
    const latest=(await this.schedules.list()).find(item=>item.id===id);
    return this.publicSchedule(latest??record);
  }

  startScheduler(intervalMs=30_000){
    if(this.scheduleTimer)return;
    const tick=()=>{if(this.scheduleTick)return;this.scheduleTick=this.runDueSchedules().catch(()=>{}).finally(()=>{this.scheduleTick=null;});};
    this.scheduleTimer=setInterval(tick,intervalMs);this.scheduleTimer.unref?.();
    setTimeout(tick,Math.min(intervalMs,15_000)).unref?.();
  }

  async stopScheduler(){if(this.scheduleTimer)clearInterval(this.scheduleTimer);this.scheduleTimer=null;await this.scheduleTick;}

  async get(source:DeckTask,input:{taskId:string}):Promise<any>{
    const scheduleId=parseScheduleReference(input.taskId);
    if(scheduleId)return this.scheduleSnapshot(source,await this.scheduleFor(source,scheduleId));
    const task=await this.linkedTask(source,input.taskId);return this.snapshot(task,typeof task.metadata?.managedProviderCollaborationId==="string"?task.metadata.managedProviderCollaborationId:null);}

  async wait(source:DeckTask,input:{taskId:string;timeoutMs?:number}){
    const deadline=Date.now()+Math.min(Math.max(input.timeoutMs??60_000,1000),120_000);let snapshot=await this.get(source,input);
    while(!TERMINAL.has(snapshot.status)&&snapshot.status!=="scheduled"&&snapshot.status!=="cancelled"&&Date.now()<deadline){await delay(500);snapshot=await this.get(source,input);}
    return snapshot;
  }

  async resume(source:DeckTask,input:{taskId:string;prompt:string;idempotencyKey:string}){
    const gatedTask=await this.linkedTask(source,input.taskId,false);
    await this.beforeProviderExecution(gatedTask.provider,gatedTask.requestedModel);
    await this.hostGate(source,gatedTask.provider);
    return this.idempotent(source,`resume:${input.taskId}`,input.idempotencyKey,input,async()=>{
      const linkedPrevious=await this.linkedTask(source,input.taskId),level=automationLevel(source.metadata?.automationLevel,source.permissionProfile);
      assertAutomationSupported(linkedPrevious.provider,level);
      if(!linkedPrevious.providerSessionId&&!linkedPrevious.threadId)throw Object.assign(new Error("A confirmed managed provider thread ID is required for resume."),{statusCode:409});
      // A resume starts a second provider process on the same session id. The
      // wait timeout is observation-only, so a still-running task must not be
      // replaced by another turn: the two processes share one transcript and
      // interrupt each other.
      if(LIVE_TURN.has(linkedPrevious.status))throw Object.assign(new Error(`This managed provider task is still ${linkedPrevious.status}. Use managed_provider_task_wait or managed_provider_task_get until it reaches a terminal status instead of resuming it.`),{statusCode:409,code:"MANAGED_PROVIDER_TASK_ACTIVE",taskId:linkedPrevious.id,status:linkedPrevious.status});
      const timestamp=new Date().toISOString(),permissionProfile=permissionForAutomation(linkedPrevious.provider,level),previous=await this.db.upsertTask({...linkedPrevious,permissionProfile,settingsUpdatedAt:timestamp,metadata:{...linkedPrevious.metadata,automationLevel:level,workMode:level==="read"?"plan":"default",managedProviderExecutionInheritedAt:timestamp}});
      const resumed=await this.resumeTask(previous,input.prompt),collaborationId=typeof previous.metadata?.managedProviderCollaborationId==="string"?previous.metadata.managedProviderCollaborationId:null;
      const managedProviderSourceTaskId=typeof previous.metadata?.managedProviderSourceTaskId==="string"?previous.metadata.managedProviderSourceTaskId:source.id,linked=await this.db.upsertTask({...resumed,owned:true,ownership:"claudex-workhouse",source:"claudex-workhouse",workspaceId:previous.workspaceId,executionHostId:previous.executionHostId,sourceSessionId:previous.threadId??previous.id,metadata:{...resumed.metadata,managedProviderSourceTaskId,managedProviderCollaborationId:collaborationId,managedProviderResumedFromTaskId:previous.id}});
      await this.db.appendAudit({createdAt:new Date().toISOString(),actor:`agent-task:${source.id}`,action:"managed-provider-resume",provider:linked.provider,taskId:linked.id,projectId:linked.projectId,hostId:linked.executionHostId,workspaceId:linked.workspaceId,outcome:"success",detail:`source=${source.id};previous=${previous.id};automation=${level};permission=${permissionProfile}`});
      return this.snapshot(linked,collaborationId);
    });
  }

  async readInstructions(source:DeckTask){
    const workspaceId=source.workspaceId!,stored=await this.db.getSystemSetting(workspaceInstructionSettingKey(workspaceId)),profile=normalizeWorkspaceInstructionProfile(stored?.value);
    return{workspaceId,revision:profile.revision,enabled:profile.enabled,sourceMode:profile.sourceMode,agentEditable:profile.agentEditable,markdown:profile.markdown,lastEditedBy:profile.lastEditedBy,lastEditedTaskId:profile.lastEditedTaskId,updatedAt:profile.updatedAt};
  }

  async updateInstructions(source:DeckTask,input:{markdown:string;expectedRevision:number;idempotencyKey:string}){
    return this.idempotent(source,"workspace-instructions-update",input.idempotencyKey,input,async()=>{
      const workspaceId=source.workspaceId!,key=workspaceInstructionSettingKey(workspaceId),stored=await this.db.getSystemSetting(key),profile=normalizeWorkspaceInstructionProfile(stored?.value);
      if(profile.agentEditable!==true)throw Object.assign(new Error("The workspace owner must enable agent editing in Workspace settings before managed Markdown can be updated."),{statusCode:403,code:"WORKSPACE_INSTRUCTIONS_AGENT_WRITE_DISABLED"});
      if(profile.revision!==input.expectedRevision)throw Object.assign(new Error("Workspace instructions changed in another session. Read the current revision before updating."),{statusCode:409,code:"WORKSPACE_INSTRUCTIONS_REVISION_CONFLICT"});
      const parsed=workspaceInstructionProfileSchema.parse({...profile,markdown:input.markdown}),updatedAt=new Date().toISOString(),next={...parsed,revision:profile.revision+1,updatedAt,lastEditedBy:"agent" as const,lastEditedTaskId:source.id};
      const saved=await this.db.putSystemSettingIfUpdated(key,next,updatedAt,stored?.updatedAt??null);
      if(!saved.updated)throw Object.assign(new Error("Workspace instructions changed in another session. Read the current revision before updating."),{statusCode:409,code:"WORKSPACE_INSTRUCTIONS_REVISION_CONFLICT"});
      await this.db.appendAudit({createdAt:updatedAt,actor:`agent-task:${source.id}`,action:"workspace-instructions-agent-update",provider:source.provider,taskId:source.id,workspaceId,projectId:source.projectId,hostId:source.executionHostId,outcome:"success",detail:`revision=${next.revision}`});
      return{workspaceId,revision:next.revision,updatedAt,appliesTo:"next-task" as const};
    });
  }
}

// Owner routes for the web UI. They are registered after the global /api
// authentication and request-guard hooks, which therefore apply to them.
function registerManagedScheduleRoutes(app:FastifyInstance,bridge:ManagedProviderBridge){
  const params=z.object({scheduleId:z.string().uuid()}),body=z.object({confirm:z.literal(true)});
  const actor=(request:any)=>typeof request.actor==="string"?request.actor:"owner";
  app.get("/api/managed-schedules",async()=>({schedules:await bridge.ownerSchedules()}));
  app.post("/api/managed-schedules/:scheduleId/cancel",{config:{rateLimit:{max:30,timeWindow:"1 minute"}}},async request=>{const {scheduleId}=params.parse(request.params);body.parse(request.body);return{schedule:await bridge.ownerCancelSchedule(scheduleId,actor(request))};});
  app.post("/api/managed-schedules/:scheduleId/start-now",{config:{rateLimit:{max:10,timeWindow:"1 minute"}}},async request=>{const {scheduleId}=params.parse(request.params);body.parse(request.body);return{schedule:await bridge.ownerStartSchedule(scheduleId,actor(request))};});
}

function textResult(value:unknown){return{content:[{type:"text" as const,text:JSON.stringify(value,null,2)}]};}

export const workspaceInstructionsUpdateToolSchema={markdown:z.string().max(32_768),expectedRevision:z.number().int().min(0),idempotencyKey:z.string().uuid()};

/** The managed-session tools for one source task. The HTTP endpoint and the PC relay offer the same set. */
function registerManagedTools(server:McpServer,bridge:ManagedProviderBridge,source:DeckTask,dataRoot?:string){
  const createSchema={provider:providerSchema.describe("Managed target provider. A new task is created even when it matches the source provider."),prompt:z.string().trim().min(1).max(20_000),title:z.string().trim().min(1).max(100).optional(),sourceContent:z.string().trim().min(1).max(20_000).optional(),automationLevel:z.enum(["full","auto","confirm","read"]).optional().describe("Access mode for the managed target. Omit to inherit this source task's effective mode. Any level at or below the source's authority may be selected; a higher one is refused."),model:z.string().trim().min(1).max(120).nullable().optional(),reasoningEffort:z.string().trim().min(1).max(30).nullable().optional(),serviceTier:z.enum(["priority"]).nullable().optional(),startAt:z.string().datetime({offset:true}).optional().describe("Optional deferred start (ISO 8601 with offset, 1 minute to 7 days ahead), e.g. just after a provider quota window resets. The schedule is persistent across restarts and returns a schedule:<id> reference usable with get/wait/cancel; at startAt Claudex Workhouse launches it as an ordinary managed task. Omit to start now."),idempotencyKey:z.string().uuid()};
  server.tool("managed_provider_models","Read the owner's enabled model catalog and configured delegation default for a provider. Call before specifying a model; optionally resolve an exact ID, display name, or unambiguous Claude family/version without guessing. This does not probe provider authentication, change settings, or create a task.",{provider:providerSchema,model:z.string().trim().min(1).max(120).optional()},{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},async input=>textResult(await bridge.models(input)));
  if(dataRoot)server.tool("request_user_input_async","Show the user a choice card or a free-text question in this session. Available for every provider. Continue independent work after calling; the submitted answer is queued as the next user message. Do not wait indefinitely inside the current turn for a queued answer. A selected option is not automatically submitted. Reuse the idempotency key if retrying the same question.",{questions:z.array(z.object({title:z.string().trim().min(1).max(1000),options:z.array(z.string().trim().min(1).max(120)).max(12).optional()})).min(1).max(3),idempotencyKey:z.string().uuid()},{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false},async input=>{
    const card=persistAsyncUserInput(dataRoot,source,{id:input.idempotencyKey,questions:input.questions});
    return textResult({accepted:true,requestId:card.id,delivery:"next-user-message"});
  });
  server.tool("managed_provider_task_create","Create a separately visible, persistent Claudex Workhouse-managed session for the explicitly named target provider and model. Set automationLevel to choose the target's access mode: read for analysis or review, full/auto for implementation. Omit it and the target inherits this source task's effective mode, including full-auto when active here; a level above this source task's own authority is refused. Several managed sessions may run against the same workspace at once, including several writers, so an existing writer never blocks creation. Its execution deadline is managed independently by Claudex Workhouse; use get/wait to observe it without shortening that deadline.",createSchema,{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false},async input=>textResult(await bridge.create(source,input)));
  server.tool("managed_provider_task_get","Get a Claudex Workhouse-owned provider task in the current execution host and Workspace. The reference may be a Workhouse task ID, provider job ID, provider thread ID, or a schedule:<id> reference from a scheduled create.",{taskId:z.string().min(3).max(200)},{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},async input=>textResult(await bridge.get(source,input)));
  server.tool("managed_provider_task_wait","Observe a Claudex Workhouse-owned provider task in the current execution host and Workspace for up to two minutes. A running result only means this observation ended; it does not stop, fail, or shorten the persistent task.",{taskId:z.string().min(3).max(200),timeoutMs:z.number().int().min(1000).max(120_000).optional()},{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},async input=>textResult(await bridge.wait(source,input)));
  server.tool("managed_provider_task_schedule_list","List managed tasks scheduled with startAt in the current execution host and Workspace, soonest first. Each entry shows the schedule reference, startAt, schedule status, and the launched task once started.",{includeFinished:z.boolean().optional()},{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},async input=>textResult(await bridge.listSchedules(source,input)));
  server.tool("managed_provider_task_schedule_cancel","Cancel a managed task that was scheduled with startAt and has not started yet. Started tasks are unaffected.",{scheduleId:z.string().min(3).max(200)},{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false},async input=>textResult(await bridge.cancelSchedule(source,input)));
  server.tool("managed_provider_task_resume","Send a follow-up in the confirmed managed provider thread and keep the new turn under Claudex Workhouse ownership.",{taskId:z.string().min(3).max(200),prompt:z.string().trim().min(1).max(20_000),idempotencyKey:z.string().uuid()},{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false},async input=>textResult(await bridge.resume(source,input)));
  server.tool("workspace_instructions_read","Read the managed Markdown settings for the workspace assigned to the current task; the target workspace is fixed and cannot be selected. Activation, sources, and completion policy remain owner-only. Updates apply to the next task, while the current session snapshot remains unchanged.",{}, {readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},async()=>textResult(await bridge.readInstructions(source)));
  server.tool("workspace_instructions_update","Update only the managed Markdown for the workspace assigned to the current task; the target workspace is fixed and cannot be selected. Activation, sources, completion policy, and agent edit permission remain owner-only. The change applies to the next task, while the current session snapshot remains unchanged.",workspaceInstructionsUpdateToolSchema,{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false},async input=>textResult(await bridge.updateInstructions(source,input)));
}

/** Handles a request a Worker passed on for a task on its computer. */
export function managedProviderRemoteHandler(bridge:ManagedProviderBridge,dataRoot?:string,more?:(server:McpServer,source:DeckTask)=>void){
  return async(hostId:string,taskId:string,level:AutomationLevel,body:Record<string,unknown>)=>{
    const source=await bridge.remoteSource(hostId,taskId,level),server=new McpServer({name:"claudex-workhouse-managed-provider",version:"1.0.0"});
    registerManagedTools(server,bridge,source,dataRoot);more?.(server,source);
    return answerManagedRequest(server,body);
  };
}

export function registerManagedProviderMcp(app:FastifyInstance,bridge:ManagedProviderBridge,extension?:unknown,dataRoot?:string){
  // Test doubles may stand in for the bridge without a scheduler.
  if(typeof bridge.startScheduler==="function"){bridge.startScheduler();app.addHook("onClose",async()=>{await bridge.stopScheduler();});registerManagedScheduleRoutes(app,bridge);}
  const assertLocal=(ip:string|undefined,headers:Record<string,unknown>)=>{if(headers["cf-ray"]||!isLoopbackAddress(ip))throw Object.assign(new Error("The managed provider MCP endpoint is local-only."),{statusCode:403});};
  const handleManagedProvider=async(request:any,reply:any)=>{
    assertLocal(request.ip,request.headers as Record<string,unknown>);
    const authorization=typeof request.headers.authorization==="string"?request.headers.authorization:"",token=authorization.startsWith("Bearer ")?authorization.slice(7):undefined;
    const taskHeader=request.headers["x-claudex-workhouse-task-id"];
    const source=await bridge.authenticate(typeof taskHeader==="string"?taskHeader:undefined,token);
    const server=new McpServer({name:"claudex-workhouse-managed-provider",version:"1.0.0"});
    let extensionOnly=false;
    if(!extensionOnly)registerManagedTools(server,bridge,source,dataRoot);
    const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});await server.connect(transport);reply.hijack();await transport.handleRequest(request.raw,reply.raw,request.body);reply.raw.on("close",()=>{void transport.close();void server.close();});
  };
  const routeOptions={config:{rateLimit:{max:30,timeWindow:"1 minute"}}};
  app.post("/mcp/claudex-workhouse",routeOptions,handleManagedProvider);
  app.get("/mcp/claudex-workhouse",async(request,reply)=>{assertLocal(request.ip,request.headers as Record<string,unknown>);return reply.code(405).send({error:"Method Not Allowed. Use POST."});});
}
