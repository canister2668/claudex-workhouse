import crypto from "node:crypto";
import { SyncStop, type SyncCode, type SyncProgress } from "./folder-sync.js";

// Starts a session on the PC, or moves one between the server and the PC. Each
// run is followed here, so a closed page changes nothing. A run that cannot go
// on asks; it never picks the other computer itself.
/** The folder on the PC is made on the way, so its workspace can still be empty. */
export type RunPlace={hostId:string;workspaceId:string};
export type RunStep="waking"|"connecting"|"checking"|"copying"|"starting";
/** uncertain: the start was sent and nobody knows whether it arrived. Nothing may run elsewhere until that is known. */
export type RunState="running"|"asking"|"uncertain"|"done"|"stayed"|"cancelled";
export type RunCode=Exclude<SyncCode,"CANCELLED">|"SPACE_TAKEN"|"FOLDER_GONE"|"FOLDER_LIVE"|"FOLDER_CONTAINER"|"FOLDER_DOCKER_DENIED"|"FOLDER_DOCKER_UNKNOWN"|"FOLDER_NOT_ALLOWED"|"FOLDER_NOT_FOUND"|"PROVIDER_SIGNED_OUT"|"NO_DEVICE"|"WAKE_FAILED"|"WAKE_UNCONFIGURED"|"DEVICE_BUSY"|"WORKER_OFFLINE"|"WORKER_OUTDATED"|"PROVIDER_UNAVAILABLE"|"SOURCE_BUSY"|"TARGET_BUSY"|"MESSAGE_GONE"|"MESSAGE_BLOCKED"|"START_FAILED"|"START_UNKNOWN"|"INTERRUPTED";
export type RunAnswer="stay"|"retry"|"cancel";
export type DeviceRun={
  id:string;kind:"create"|"move";state:RunState;step:RunStep|null;code:RunCode|null;detail:string|null;files:string[];
  provider:string;title:string;prompt:string;body:Record<string,unknown>|null;
  from:RunPlace;to:RunPlace;
  sourceTaskId:string|null;threadId:string|null;queueId:string|null;
  /** Fixed before the start is sent, so a lost answer can be looked up. */
  nativeId:string;taskId:string|null;startSentAt:number|null;
  linkId:string;progress:SyncProgress|null;
  /** All folders this run takes, when there are several, and those that go along for reading. */
  links?:string[];reads?:string[];
  /** For reading, but could not go. */
  missing?:string[];
  copied:number;excluded:string[];truncated:boolean;
  createdAt:string;updatedAt:string;
};
export type SessionMove={provider:string;threadId:string;fromTaskId:string;toTaskId:string;at:string;carried:boolean};
export type DeviceRunState={version:1;runs:DeviceRun[];moves:SessionMove[];
  /** Where a session goes with its next request. Kept here because status reports rewrite task rows. */
  next:Record<string,RunPlace>};
export type StartProbe={state:"started";value:unknown}|{state:"absent"|"unknown"};
export class RunError extends Error{constructor(readonly code:RunCode,readonly files:string[]=[],readonly detail:string|null=null){super(code);}}

export type DeviceRunDependencies={
  save(state:DeviceRunState):Promise<void>;
  deviceHostId():string|null;
  online(hostId:string):boolean;
  /** A light question; the answer names the commands this Worker knows. */
  ask(hostId:string):Promise<{commands:string[];providers:Array<{provider:string;runnable:boolean}>|null}>;
  wake():Promise<{ok:true}|{ok:false;code:RunCode;detail:string|null}>;
  /** Null when the CLI could not say. */
  signedIn(hostId:string,provider:string):Promise<boolean|null>;
  /** Makes both folders equal, and gives the folder this run goes to. */
  sync(run:DeviceRun,watch:{signal:AbortSignal;progress(value:SyncProgress):void}):Promise<{to:RunPlace;copied:number;excluded:string[];missing?:string[]}>;
  busy(place:RunPlace,exceptTaskId:string|null,linkId:string):Promise<boolean>;
  usesWorker(hostId:string):boolean;
  /** Throws when the start failed. `adopt` holds what the probe found, so nothing is started twice. */
  start(run:DeviceRun,adopt?:unknown):Promise<{taskId:string;truncated:boolean}>;
  probe(run:DeviceRun):Promise<StartProbe>;
  /** Waits for the first sign of life. A session that dies at its start must not replace the old one. */
  cameUp(run:DeviceRun):Promise<{ok:true}|{ok:false;detail:string|null}>;
  /** Gone: removed in the meantime. Blocked: an earlier message is still open. Also takes over its latest text. */
  claimMessage(run:DeviceRun):Promise<"claimed"|"gone"|"blocked">;
  returnMessage(run:DeviceRun):Promise<void>;
  finished(run:DeviceRun):Promise<void>;
  stay(run:DeviceRun):Promise<string|null>;
  cancelled(run:DeviceRun):Promise<void>;
  changed():void;
  log?(run:DeviceRun):void;
  now?:()=>number;wait?:(ms:number)=>Promise<void>;
};

const CONNECT_LIMIT_MS=2*60_000,ASK_EVERY_MS=2_000,PROBE_EVERY_MS=5_000,START_SETTLES_MS=2*60_000,PROBE_LIMIT_MS=150_000,SHOW_EVERY_MS=500,CLOSED_KEPT_MS=24*60*60_000,CLOSED_KEPT=20,MOVES_KEPT=2_000;
/** Every folder whose files belong to the run. */
export const runLinks=(run:Pick<DeviceRun,"linkId"|"links">)=>run.links?.length?run.links:[run.linkId];
const open=(run:DeviceRun)=>run.state==="running"||run.state==="asking"||run.state==="uncertain";
const working=(run:DeviceRun)=>run.state==="running"||run.state==="uncertain";
const session=(provider:string,threadId:string)=>`${provider}:${threadId}`;
const unanswered=(error:unknown)=>["HOST_OFFLINE","WORKER_TIMEOUT"].includes(String((error as {code?:unknown}|null)?.code??""));
export const emptyDeviceRunState=():DeviceRunState=>({version:1,runs:[],moves:[],next:{}});
export function normalizeDeviceRunState(value:unknown):DeviceRunState{
  const state=value as Partial<DeviceRunState>|null;
  if(state?.version!==1||!Array.isArray(state.runs)||!Array.isArray(state.moves))return emptyDeviceRunState();
  return{version:1,runs:state.runs,moves:state.moves,next:state.next&&typeof state.next==="object"?state.next:{}};
}

export class DeviceRuns{
  private readonly now:()=>number;private readonly wait:(ms:number)=>Promise<void>;
  private readonly work=new Map<string,Promise<void>>();private readonly stopping=new Set<string>();private readonly aborts=new Map<string,AbortController>();
  private saving:Promise<unknown>=Promise.resolve();
  constructor(private readonly deps:DeviceRunDependencies,private readonly state:DeviceRunState=emptyDeviceRunState()){
    this.now=deps.now??Date.now;this.wait=deps.wait??(ms=>new Promise(resolve=>setTimeout(resolve,ms)));
  }

  list(){return this.state.runs;}
  moves(){return this.state.moves;}
  get(id:string){return this.state.runs.find(run=>run.id===id)??null;}
  /** While true, the session belongs to a run and no turn may start on it. */
  holds(provider:string,threadId:string|null|undefined){return Boolean(threadId)&&this.state.runs.some(run=>run.kind==="move"&&open(run)&&run.provider===provider&&run.threadId===threadId);}
  movedTo(provider:string,threadId:string|null|undefined){return threadId?this.state.moves.find(move=>move.provider===provider&&move.threadId===threadId)?.toTaskId??null:null;}
  next(provider:string,threadId:string|null|undefined){return threadId?this.state.next[session(provider,threadId)]??null:null;}
  async reserve(provider:string,threadId:string,place:RunPlace|null){
    if(place)this.state.next[session(provider,threadId)]=place;else delete this.state.next[session(provider,threadId)];
    await this.save(null);
  }
  /** Whether a session goes to this place with its next request. */
  reserved(workspaceId:string){return Object.values(this.state.next).some(place=>place.workspaceId===workspaceId);}
  /** The PC must not be put to sleep during these. */
  active(){return this.state.runs.filter(working).length;}
  /** While true, the files of this folder belong to a run. */
  moving(linkId:string){return this.state.runs.some(run=>working(run)&&runLinks(run).includes(linkId));}
  settled(id:string){return this.work.get(id)??Promise.resolve();}

  async create(input:Pick<DeviceRun,"kind"|"provider"|"title"|"prompt"|"body"|"from"|"to"|"sourceTaskId"|"threadId"|"queueId"|"linkId"|"links"|"reads">):Promise<DeviceRun>{
    if(input.kind==="move"&&(!input.threadId||this.holds(input.provider,input.threadId)))throw Object.assign(new Error("This session is already being moved."),{statusCode:409,code:"SESSION_MOVING"});
    const at=new Date(this.now()).toISOString();
    const run:DeviceRun={...input,id:crypto.randomUUID(),state:"running",step:null,code:null,detail:null,files:[],nativeId:crypto.randomUUID(),taskId:null,startSentAt:null,progress:null,copied:0,excluded:[],truncated:false,createdAt:at,updatedAt:at};
    this.state.runs.push(run);this.prune();await this.save(run);this.launch(run);return run;
  }

  async answer(id:string,answer:RunAnswer):Promise<DeviceRun>{
    const run=this.get(id);
    if(!run)throw Object.assign(new Error("The run could not be found."),{statusCode:404,code:"DEVICE_RUN_NOT_FOUND"});
    const refuse=()=>Object.assign(new Error("This cannot be done at this point."),{statusCode:409,code:"DEVICE_RUN_STATE"});
    if(run.state==="running"&&answer==="cancel"&&run.step!=="starting"){this.stopping.add(id);this.aborts.get(id)?.abort();return run;}
    if(run.state==="uncertain"){if(answer!=="retry")throw refuse();run.state="running";run.step="starting";run.code=null;await this.save(run);this.launch(run);return run;}
    if(run.state!=="asking")throw refuse();
    if(answer==="retry"){Object.assign(run,{state:"running",step:null,code:null,detail:null,files:[],nativeId:crypto.randomUUID(),startSentAt:null});await this.save(run);this.launch(run);return run;}
    if(answer==="cancel"){await this.cancel(run);return run;}
    this.release(run);
    // Closed first: the session has to be free again before it can take the message.
    run.state="stayed";await this.save(run);
    try{run.taskId=await this.deps.stay(run);}
    catch(error){run.state="asking";run.code="START_FAILED";run.detail=error instanceof Error?error.message.slice(0,500):null;await this.save(run);return run;}
    await this.save(run);return run;
  }

  /** After a restart of the server. Nothing is started by itself, only looked up. */
  async recover(){
    for(const run of this.state.runs)if(working(run)){
      if(run.startSentAt!==null){run.state="running";this.launch(run,true);}
      else this.track(run,async()=>{await this.ask(run,new RunError("INTERRUPTED"));});
    }
  }

  /** Queued messages follow once the new session has its thread. */
  async carry(run:(move:SessionMove)=>Promise<boolean>){
    for(const move of this.state.moves)if(!move.carried&&await run(move)){move.carried=true;await this.save(null);}
  }

  private track(run:DeviceRun,job:()=>Promise<void>){
    const promise=job().catch(error=>this.ask(run,error)).catch(()=>{}).finally(()=>{if(this.work.get(run.id)===promise)this.work.delete(run.id);this.stopping.delete(run.id);this.aborts.delete(run.id);});
    this.work.set(run.id,promise);
  }
  private launch(run:DeviceRun,lookUp=false){this.track(run,()=>lookUp||run.startSentAt!==null?this.lookUp(run,false):this.go(run));}
  private async step(run:DeviceRun,step:RunStep){if(this.stopping.has(run.id))throw new Stopped();run.step=step;await this.save(run);}

  private async go(run:DeviceRun){
    const{deps}=this,device=deps.deviceHostId();
    if(!device||run.from.hostId!==device&&run.to.hostId!==device)throw new RunError("NO_DEVICE");
    if(!deps.online(device)){
      await this.step(run,"waking");const woken=await this.wake(run);
      if(!woken.ok&&!deps.online(device))throw new RunError(woken.code,[],woken.detail);
    }
    await this.step(run,"connecting");
    const known=await this.connect(run,device);
    if(!known.commands.includes("workspace.sync.gone"))throw new RunError("WORKER_OUTDATED");
    if(run.to.hostId===device){
      if(known.providers?.some(item=>item.provider===run.provider&&!item.runnable))throw new RunError("PROVIDER_UNAVAILABLE");
      // Known before gigabytes travel, not after.
      if(await deps.signedIn(device,run.provider).catch(()=>null)===false)throw new RunError("PROVIDER_SIGNED_OUT");
    }

    await this.step(run,"checking");
    for(const id of runLinks(run)){
      if(await deps.busy(run.from,run.sourceTaskId,id))throw new RunError("SOURCE_BUSY");
      if(await deps.busy(run.to,run.sourceTaskId,id)||this.state.runs.some(other=>other!==run&&working(other)&&runLinks(other).includes(id)))throw new RunError("TARGET_BUSY");
    }
    const abort=new AbortController();this.aborts.set(run.id,abort);if(this.stopping.has(run.id))throw new Stopped();
    let shown=0;
    const synced=await deps.sync(run,{signal:abort.signal,progress:value=>{
      run.progress=value;if(value.phase==="copying"&&value.totalFiles)run.step="copying";
      if(this.now()-shown>SHOW_EVERY_MS){shown=this.now();deps.changed();}
    }});
    run.to=synced.to;run.copied=synced.copied;run.excluded=synced.excluded;run.missing=synced.missing??[];run.progress=null;

    await this.step(run,"starting");
    if(run.queueId){const claim=await deps.claimMessage(run);if(claim!=="claimed")throw new RunError(claim==="gone"?"MESSAGE_GONE":"MESSAGE_BLOCKED");}
    run.startSentAt=this.now();await this.save(run);
    let started:{taskId:string;truncated:boolean};
    try{started=await deps.start(run);}
    catch(error){return this.lookUp(run,!unanswered(error),error);}
    await this.finish(run,started);
  }

  /** Waking takes minutes; a cancel must not wait for it. */
  private async wake(run:DeviceRun){
    let result:Awaited<ReturnType<DeviceRunDependencies["wake"]>>|null=null;
    const waking=this.deps.wake().then(value=>{result=value;},()=>{result={ok:false,code:"WAKE_FAILED",detail:null};});
    while(!result){if(this.stopping.has(run.id))throw new Stopped();await Promise.race([waking,this.wait(1_000)]);}
    return result as Awaited<ReturnType<DeviceRunDependencies["wake"]>>;
  }

  private async connect(run:DeviceRun,device:string){
    const until=this.now()+CONNECT_LIMIT_MS;
    for(;;){
      if(this.stopping.has(run.id))throw new Stopped();
      if(this.deps.online(device))try{return await this.deps.ask(device);}catch{}
      if(this.now()>=until)throw new RunError("WORKER_OFFLINE");
      await this.wait(ASK_EVERY_MS);
    }
  }

  /** The start failed or its answer was lost. Only a clear "not here" allows anything else to run. */
  private async lookUp(run:DeviceRun,answered:boolean,error?:unknown){
    const until=this.now()+PROBE_LIMIT_MS;run.step="starting";
    for(;;){
      const found=await this.deps.probe(run).catch(():StartProbe=>({state:"unknown"}));
      if(found.state==="started")return this.finish(run,await this.deps.start(run,found.value));
      // A request that was on its way may still begin; after this time it cannot.
      if(found.state==="absent"&&(answered||this.now()-run.startSentAt!>=START_SETTLES_MS)){
        run.startSentAt=null;
        throw new RunError("START_FAILED",[],error instanceof Error&&answered?error.message.slice(0,500):null);
      }
      if(this.now()>=until){run.state="uncertain";run.code="START_UNKNOWN";await this.save(run);return;}
      await this.wait(PROBE_EVERY_MS);
    }
  }

  private async finish(run:DeviceRun,started:{taskId:string;truncated:boolean}){
    run.taskId=started.taskId;run.truncated=started.truncated;
    if(run.kind==="move"){
      await this.save(run);
      const up=await this.deps.cameUp(run);
      if(!up.ok){run.startSentAt=null;run.taskId=null;throw new RunError("START_FAILED",[],up.detail);}
    }
    if(run.kind==="move"&&run.threadId&&run.sourceTaskId&&!this.movedTo(run.provider,run.threadId)){
      this.state.moves.push({provider:run.provider,threadId:run.threadId,fromTaskId:run.sourceTaskId,toTaskId:run.taskId,at:new Date(this.now()).toISOString(),carried:false});
      this.state.moves.splice(0,Math.max(0,this.state.moves.length-MOVES_KEPT));
    }
    // The session is closed on the old side in the same write that opens it on the new one.
    this.release(run);run.state="done";run.step=null;run.code=null;await this.save(run);
    await this.deps.finished(run);this.deps.changed();
  }

  private async ask(run:DeviceRun,error:unknown){
    // Never while something may be running there: the files belong to it.
    if(run.startSentAt!==null&&!(error instanceof RunError&&error.code==="MESSAGE_GONE")){run.state="uncertain";run.code="START_UNKNOWN";await this.save(run);return;}
    run.progress=null;
    if(run.queueId)await this.deps.returnMessage(run).catch(()=>{});
    if(error instanceof Stopped||error instanceof SyncStop&&error.code==="CANCELLED"||error instanceof RunError&&error.code==="MESSAGE_GONE"){await this.cancel(run);return;}
    run.state="asking";
    if(error instanceof RunError||error instanceof SyncStop){run.code=error.code as RunCode;run.files=error.files.slice(0,50);run.detail=error instanceof RunError?error.detail:null;}
    else{run.code=unanswered(error)?"WORKER_OFFLINE":"FAILED";run.detail=null;}
    await this.save(run);
  }
  private release(run:DeviceRun){if(run.threadId)delete this.state.next[session(run.provider,run.threadId)];}
  private async cancel(run:DeviceRun){
    // The queued message is set aside while the session is still held, or the queue would send it.
    await this.deps.cancelled(run);
    this.release(run);run.state="cancelled";run.step=null;await this.save(run);
  }

  private prune(){
    const closed=this.state.runs.filter(run=>!open(run)),old=this.now()-CLOSED_KEPT_MS;
    const drop=new Set(closed.filter((run,index)=>index<closed.length-CLOSED_KEPT||Date.parse(run.updatedAt)<old));
    this.state.runs=this.state.runs.filter(run=>!drop.has(run));
  }
  private save(run:DeviceRun|null){
    if(run){run.updatedAt=new Date(this.now()).toISOString();this.deps.log?.(run);}
    const copy=structuredClone(this.state);
    // A state that could not be written must stop the run before the next step.
    const saved=this.saving.catch(()=>{}).then(()=>this.deps.save(copy));this.saving=saved;
    this.deps.changed();return saved;
  }
}
class Stopped extends Error{}

/** What the browser needs to follow and answer a run. */
export function deviceRunView(run:DeviceRun){
  const{id,kind,state,step,code,detail,files:names,provider,title,from,to,sourceTaskId,threadId,queueId,taskId,copied,excluded,truncated,linkId,progress,createdAt,updatedAt}=run;
  return{id,kind,state,step,code,detail,files:names,provider,title,from,to,sourceTaskId,threadId,taskId,copied,excluded,truncated,linkId:linkId??null,links:runLinks(run),progress:progress??null,createdAt,updatedAt,queued:Boolean(queueId),prompt:queueId?null:run.prompt};
}
