import {staleRemoteReport,withLatestRemoteTurn} from "./remote-turns.js";
import crypto from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type WebSocket from "ws";
import { z } from "zod";
import type { DeckDatabase } from "./db/client.js";
import { readStreamEvents, StreamSpool } from "./stream-events.js";
import type { ProviderId } from "./types.js";
import type { AutomationLevel } from "./automation-level.js";
import { EVENT_RECEIPTS_FEATURE, MANAGED_SESSIONS_FEATURE, WORKER_COMMANDS, WORKER_MAX_MESSAGE_BYTES, WORKER_PROTOCOL_VERSION, type WorkerCommand, type WorkerRequestMessage, workerHelloSchema, workerMessageSchema } from "./worker-protocol.js";
import { PROMPT_COMMANDS } from "./host-attachments.js";
import { sanitizeSensitiveObject, sanitizeSensitiveText } from "./sensitive-data.js";
import{isLoopbackAddress}from"./security/auth.js";

type Pairing = {id:string;codeHash:string;createdAt:number;expiresAt:number;usedAt:number|null;status:"waiting"|"paired"|"expired";hostId:string|null;displayName:string|null};
type Connection = {hostId:string;socket:WebSocket;generation:string;ready:boolean;sequenceIn:number;sequenceOut:number;lastSeen:number;rateWindow:number;rateCount:number;commandCount:number;reports:Map<string,{text:string;at:number}>;pending:Map<string,{command:WorkerCommand;resolve(value:unknown):void;reject(error:Error):void;timer:NodeJS.Timeout}>};
type ManagedHandler=(hostId:string,taskId:string,level:AutomationLevel,body:Record<string,unknown>)=>Promise<unknown>;
const PAIR_TTL_MS=10*60*1000;
const COMMAND_TIMEOUT_MS=30_000;
const OWNER_TTL_MS=30_000;
const REPORT_REPEAT_MS=30_000;
const FLOOD_PER_MINUTE=60_000;
const base32="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function pairingCode(){const bytes=crypto.randomBytes(12);let out="";for(const byte of bytes)out+=base32[byte%base32.length];return `${out.slice(0,4)}-${out.slice(4,8)}-${out.slice(8,12)}`;}
function digest(value:string){return crypto.createHash("sha256").update(value).digest("hex");}
function responseFor(keyHex:string,challenge:string){return crypto.createHmac("sha256",Buffer.from(keyHex,"hex")).update(challenge).digest("hex");}
function now(){return new Date().toISOString();}
export function workerConnectionOriginAllowed(hostId:string,address:string){return hostId!=="local"||isLoopbackAddress(address);}

export class WorkerHub {
  private pairings=new Map<string,Pairing>();
  private connections=new Map<string,Connection>();
  private eventIds=new Map<string,Map<string,number>>();
  private pendingEvents=new Map<string,Array<{hostId:string;eventId:string;event:Record<string,unknown>}>>();
  private owners=new Map<string,{hostId:string;provider:ProviderId;at:number}>();
  private eventLines=new Map<string,Promise<void>>();
  private closed=false;
  private totalAttempts=new Map<string,{count:number;reset:number}>();
  private reaper:NodeJS.Timeout;
  private hostOfflineHandler:((hostId:string)=>void|Promise<void>)|null=null;
  private promptPreparer:((hostId:string,payload:unknown)=>Promise<unknown>)|null=null;
  constructor(private db:DeckDatabase,private root:string){this.reaper=setInterval(()=>{void this.reap().catch(()=>{});},10_000);this.reaper.unref?.();}

  createPairing(){
    const id=crypto.randomUUID(),code=pairingCode(),timestamp=Date.now();
    this.pairings.set(id,{id,codeHash:digest(code.replaceAll("-","").toUpperCase()),createdAt:timestamp,expiresAt:timestamp+PAIR_TTL_MS,usedAt:null,status:"waiting",hostId:null,displayName:null});
    return{id,code,expiresAt:new Date(timestamp+PAIR_TTL_MS).toISOString()};
  }
  private buildHandler:((hostId:string,taskId:string,build:unknown)=>void)|null=null;
  /** Build progress is a passing state, so it is not kept in the event history. */
  onBuildProgress(handler:(hostId:string,taskId:string,build:unknown)=>void){this.buildHandler=handler;}
  /** Runs before every prompt leaves for a host, so no sender can forget it. */
  onPrompt(preparer:(hostId:string,payload:unknown)=>Promise<unknown>){this.promptPreparer=preparer;}
  private managedHandler:ManagedHandler|null=null;
  private managedRates=new Map<string,{at:number;count:number}>();
  /** Answers the managed-session tools for tasks that run on a Worker's computer. */
  onManagedRequest(handler:ManagedHandler){this.managedHandler=handler;}
  private async managedRequest(connection:Connection,message:{requestId:string;taskId:string;automationLevel:AutomationLevel;body:Record<string,unknown>&{id:string|number}}){
    const key=`${connection.hostId}:${message.taskId}`,rate=this.managedRates.get(key);let body:unknown;
    if(this.managedRates.size>500)for(const[name,value]of this.managedRates)if(Date.now()-value.at>60_000)this.managedRates.delete(name);
    const current=rate&&Date.now()-rate.at<60_000?rate:{at:Date.now(),count:0};current.count++;this.managedRates.set(key,current);
    try{
      if(!this.managedHandler)throw new Error("Managed sessions are unavailable on this server.");
      if(current.count>120)throw new Error("Too many managed session requests. Wait a minute and try again.");
      body=await this.managedHandler(connection.hostId,message.taskId,message.automationLevel,message.body);
      if(Buffer.byteLength(JSON.stringify(body))>WORKER_MAX_MESSAGE_BYTES-4096)throw new Error("The answer is too large to pass to this computer. Open the session in Workhouse to read it.");
    }catch(error){body={jsonrpc:"2.0",id:message.body.id,error:{code:-32000,message:sanitizeSensitiveText(error instanceof Error?error.message:String(error)).slice(0,1000)}};}
    if(this.connections.get(connection.hostId)===connection&&connection.socket.readyState===connection.socket.OPEN)connection.socket.send(JSON.stringify({type:"managed.response",generation:connection.generation,sequence:++connection.sequenceOut,requestId:message.requestId,body}));
  }
  onHostOffline(handler:(hostId:string)=>void|Promise<void>){this.hostOfflineHandler=handler;}
  pairingStatus(id:string){const attempt=this.pairings.get(id);if(!attempt)return null;if(attempt.expiresAt<Date.now()&&attempt.status==="waiting")attempt.status="expired";return{id:attempt.id,status:attempt.status,expiresAt:new Date(attempt.expiresAt).toISOString(),hostId:attempt.hostId,displayName:attempt.displayName};}

  async claimPairing(input:{code:string;displayName:string;platform:string;architecture:string;operatingSystemVersion?:string;workerVersion:string},ip:string){
    const rate=this.totalAttempts.get(ip)??{count:0,reset:Date.now()+10*60*1000};if(rate.reset<Date.now()){rate.count=0;rate.reset=Date.now()+10*60*1000;}rate.count++;this.totalAttempts.set(ip,rate);if(rate.count>20)throw Object.assign(new Error("Too many pairing attempts."),{statusCode:429});
    const codeHash=digest(input.code.replaceAll("-","").toUpperCase());
    const attempt=[...this.pairings.values()].find((item)=>item.status==="waiting"&&item.expiresAt>Date.now()&&crypto.timingSafeEqual(Buffer.from(item.codeHash,"hex"),Buffer.from(codeHash,"hex")));
    if(!attempt)throw Object.assign(new Error("Pairing code is invalid or expired."),{statusCode:401});
    attempt.status="paired";attempt.usedAt=Date.now();attempt.displayName=input.displayName;
    const hostId=crypto.randomUUID(),credential=crypto.randomBytes(32).toString("base64url"),credentialHash=digest(credential),timestamp=now();attempt.hostId=hostId;
    await this.db.upsertHost({id:hostId,type:"worker",name:`worker-${hostId.slice(0,8)}`,displayName:input.displayName,platform:input.platform,architecture:input.architecture,operatingSystemVersion:input.operatingSystemVersion??null,workerVersion:input.workerVersion,status:"connecting",capabilities:{},lastSeenAt:null,createdAt:timestamp,updatedAt:timestamp,disabledAt:null,revokedAt:null});
    await this.db.putWorkerCredential({hostId,credentialHash,credentialVersion:1,createdAt:timestamp});
    return{hostId,credential,credentialVersion:1,protocolVersion:WORKER_PROTOCOL_VERSION};
  }

  async register(app:FastifyInstance){
    app.post("/worker/pair",{config:{rateLimit:{max:20,timeWindow:"10 minutes"}}},async(request,reply)=>{
      reply.header("Cache-Control","no-store");const body=z.object({code:z.string().min(8).max(32),displayName:z.string().trim().min(1).max(80),platform:z.enum(["win32","linux","darwin"]),architecture:z.string().min(1).max(30),operatingSystemVersion:z.string().max(120).optional(),workerVersion:z.string().min(1).max(40)}).strict().parse(request.body);
      return this.claimPairing(body,request.ip);
    });
    app.get("/worker/connect",{websocket:true},(socket:WebSocket,request:FastifyRequest)=>{void this.accept(socket,request).catch(()=>socket.close(1011,"connection setup failed"));});
  }

  /** Whether this host runs the task. Asked for every event, so a yes is kept for a short time. */
  private async ownsTask(hostId:string,taskId:string){
    const known=this.owners.get(taskId);if(known?.hostId===hostId&&Date.now()-known.at<OWNER_TTL_MS)return true;
    const task=await this.db.getTask(taskId);if(!task||task.executionHostId!==hostId)return false;
    this.owners.delete(taskId);this.owners.set(taskId,{hostId,provider:task.provider,at:Date.now()});
    if(this.owners.size>1000)this.owners.delete(this.owners.keys().next().value!);
    return true;
  }
  /** Stores each event once and in the given order. False: the task is not known here, or not yet. */
  private async storeEvents(hostId:string,taskId:string,events:Array<{eventId:string;event:Record<string,unknown>}>){
    if(!await this.ownsTask(hostId,taskId))return false;
    let seen=this.eventIds.get(hostId);if(!seen){seen=new Map();this.eventIds.set(hostId,seen);}
    const loaded=`__loaded__:${taskId}`,key=(eventId:string)=>`${taskId}\n${eventId}`;
    if(!seen.has(loaded)){for(const event of readStreamEvents(this.root,taskId,0,2000).events){const source=event.metadata?.sourceWorkerEventId;if(typeof source==="string")seen.set(key(source),Date.now());}seen.set(loaded,Date.now());}
    let spool:StreamSpool|null=null;
    for(const{eventId,event:rawEvent}of events){
      if(seen.has(key(eventId)))continue;
      const event=sanitizeSensitiveObject(rawEvent,{preserveSourceIdentifiers:true}) as any;spool??=new StreamSpool(this.root,taskId,this.owners.get(taskId)!.provider);
      const stored=spool.append({...event,metadata:{...(event.metadata??{}),sourceWorkerEventId:eventId,sourceHostId:hostId}});
      if("error" in stored)throw new Error("Worker event could not be stored.");
      seen.set(key(eventId),Date.now());
    }
    if(seen.size>20_000)for(const[id,at]of seen)if(Date.now()-at>24*60*60_000||seen.size>15_000)seen.delete(id);
    return true;
  }
  /** Events of one host are stored one after another, also across a reconnect. */
  private inOrder<T>(hostId:string,work:()=>Promise<T>):Promise<T>{
    const result=(this.eventLines.get(hostId)??Promise.resolve()).then(work);this.eventLines.set(hostId,result.then(()=>{},()=>{}));return result;
  }
  /** An older Worker never sends an event twice, so a busy database is waited for. */
  private async keepEvent(hostId:string,taskId:string,eventId:string,event:Record<string,unknown>){
    for(let attempt=0;;attempt++)try{
      if(await this.storeEvents(hostId,taskId,[{eventId,event}]))return;
      const queued=this.pendingEvents.get(taskId)??[];queued.push({hostId,eventId,event});this.pendingEvents.set(taskId,queued.slice(-200));if(this.pendingEvents.size>500)this.pendingEvents.delete(this.pendingEvents.keys().next().value!);return;
    }catch(error){if(attempt>=8||this.closed)throw error;await new Promise(resolve=>setTimeout(resolve,Math.min(5_000,100*2**attempt)));}
  }
  async taskRegistered(taskId:string){const pending=this.pendingEvents.get(taskId);if(!pending)return;this.pendingEvents.delete(taskId);for(const item of pending)await this.inOrder(item.hostId,()=>this.keepEvent(item.hostId,taskId,item.eventId,item.event));}

  private async accept(socket:WebSocket,request:FastifyRequest){
    const query=z.object({hostId:z.union([z.string().uuid(),z.literal("local")])}).safeParse(request.query);if(!query.success){socket.close(1008,"invalid host");return;}
    if(!workerConnectionOriginAllowed(query.data.hostId,request.ip||(request.raw.socket.remoteAddress??""))){socket.close(1008,"managed local worker requires loopback");return;}
    const hostId=query.data.hostId,[registeredHost,credential]=await Promise.all([this.db.getHost(hostId),this.db.getWorkerCredential(hostId)]);if(!credential||credential.revokedAt){socket.close(1008,"revoked");return;}if(!registeredHost||registeredHost.status==="disabled"||registeredHost.disabledAt){socket.close(1008,"disabled");return;}
    const challengeId=crypto.randomUUID(),challenge=crypto.randomBytes(32).toString("base64url");socket.send(JSON.stringify({type:"auth.challenge",challengeId,challenge,protocolVersion:WORKER_PROTOCOL_VERSION}));
    const timer=setTimeout(()=>socket.close(1008,"auth timeout"),10_000);let authenticated=false;
    const authenticate=async(raw:WebSocket.RawData)=>{
      if(authenticated)return;let parsed:unknown;try{if(Buffer.byteLength(raw as any)>WORKER_MAX_MESSAGE_BYTES)throw new Error();parsed=JSON.parse(raw.toString());}catch{socket.close(1009,"invalid message");return;}
      const hello=workerHelloSchema.safeParse(parsed);const expected=responseFor(credential.credentialHash,challenge);
      if(!hello.success||hello.data.hostId!==hostId||hello.data.challengeId!==challengeId||!crypto.timingSafeEqual(Buffer.from(hello.data.response,"hex"),Buffer.from(expected,"hex"))){socket.close(1008,"auth failed");return;}
      authenticated=true;clearTimeout(timer);socket.off("message",onFirst);
      const generation=crypto.randomUUID();const previous=this.connections.get(hostId);if(previous){previous.socket.close(4001,"replaced");this.rejectPending(previous,new Error("Worker connection replaced."));}
      const connection:Connection={hostId,socket,generation,ready:false,sequenceIn:1,sequenceOut:0,lastSeen:Date.now(),rateWindow:Date.now(),rateCount:0,commandCount:0,reports:new Map(),pending:new Map()};this.connections.set(hostId,connection);
      socket.on("message",raw=>{void this.message(connection,raw).catch(()=>{if(this.connections.get(hostId)===connection)socket.close(1011,"message handling failed");});});
      socket.once("close",()=>{void this.disconnected(connection).catch(()=>{});});socket.once("error",()=>{void this.disconnected(connection).catch(()=>{});});
      const timestamp=now();const host=await this.db.getHost(hostId);if(host)await this.db.upsertHost({...host,workerVersion:hello.data.workerVersion,status:"online",lastSeenAt:timestamp,updatedAt:timestamp,capabilities:{...host.capabilities,protocolVersion:WORKER_PROTOCOL_VERSION,updaterProtocolVersion:hello.data.updaterProtocolVersion,packageSha256:hello.data.packageSha256}});
      if(this.connections.get(hostId)===connection&&socket.readyState===socket.OPEN){connection.ready=true;socket.send(JSON.stringify({type:"auth.accepted",generation,features:[EVENT_RECEIPTS_FEATURE,...(this.managedHandler?[MANAGED_SESSIONS_FEATURE]:[])],heartbeatIntervalMs:10_000,maxMessageBytes:WORKER_MAX_MESSAGE_BYTES}));}
    };
    const onFirst=(raw:WebSocket.RawData)=>{void authenticate(raw).catch(()=>socket.close(1011,"authentication failed"));};
    socket.on("message",onFirst);
  }

  private async message(connection:Connection,raw:WebSocket.RawData){
    if(this.connections.get(connection.hostId)!==connection)return;
    const timestamp=Date.now();if(timestamp-connection.rateWindow>=60_000){connection.rateWindow=timestamp;connection.rateCount=0;connection.commandCount=0;}if(++connection.rateCount>FLOOD_PER_MINUTE){connection.socket.close(1008,"worker rate limit");return;}
    let value:unknown;try{if(Buffer.byteLength(raw as any)>WORKER_MAX_MESSAGE_BYTES)throw new Error();value=JSON.parse(raw.toString());}catch{connection.socket.close(1009,"invalid message");return;}
    const parsed=workerMessageSchema.safeParse(value);if(!parsed.success||parsed.data.generation!==connection.generation||parsed.data.sequence<=connection.sequenceIn){connection.socket.close(1008,"invalid sequence");return;}
    connection.sequenceIn=parsed.data.sequence;connection.lastSeen=Date.now();const message=parsed.data;
    // Output comes in bursts, most of all after a break. Closing the connection
    // for it threw away everything still on the way.
    if(message.type!=="event"&&++connection.commandCount>1200){connection.socket.close(1008,"worker rate limit");return;}
    if(message.type==="heartbeat"){
      const host=await this.db.getHost(connection.hostId);if(host)await this.db.upsertHost({...host,status:"online",lastSeenAt:now(),updatedAt:now(),capabilities:message.snapshot??host.capabilities});return;
    }
    if(message.type==="response"){
      const pending=connection.pending.get(message.requestId);if(!pending)return;connection.pending.delete(message.requestId);clearTimeout(pending.timer);
      // An answer this server asked for is not flooding; a page of large images needs hundreds.
      connection.commandCount--;
      if(message.ok)pending.resolve(message.result);else{const code=message.error?.code,statusCode=code==="FILE_VERSION_CONFLICT"||code==="PROVIDER_RUNTIME_NOT_FOUND"||code==="SOURCE_TASK_WORKSPACE_MISMATCH"||code==="FILE_PATH_UNRESOLVED"||code==="WORKSPACE_FILE_ID_MISMATCH"||code==="APPROVAL_NOT_PENDING"||code==="APPROVAL_EXPIRED"||code==="APPROVAL_ALREADY_ANSWERED"?409:code==="WORKSPACE_FILE_NOT_FOUND"?404:code==="WORKSPACE_FILE_EDIT_TOO_LARGE"||code==="WORKSPACE_DOWNLOAD_TOO_LARGE"?413:code==="WORKSPACE_FILE_INVALID_UTF8"||code==="WORKSPACE_FILE_CONTROL_CHARACTERS"||code==="WORKSPACE_FILE_MIXED_LINE_ENDINGS"?415:code==="INVALID_WORKSPACE_FILE_PATH"||code==="WORKSPACE_FILE_EXPECTED"||code==="APPROVAL_DECISION_UNSUPPORTED"||code==="APPROVAL_SCOPE_UNSUPPORTED"?400:code==="WORKSPACE_FILE_PATH_ESCAPE"||code==="WORKSPACE_FILE_SYMLINK"||code==="GIT_METADATA_EDIT_BLOCKED"||code==="SYMLINK_EDIT_BLOCKED"||code==="WORKSPACE_FILE_NOT_EDITABLE"?403:500;pending.reject(Object.assign(new Error(sanitizeSensitiveText(message.error?.message??"Worker command failed.")),{code,statusCode,...(message.error?.params?{errorParams:message.error.params}:{})}));}return;
    }
    // Not awaited: a wait may take two minutes, and other messages go on meanwhile.
    if(message.type==="managed.request"){void this.managedRequest(connection,message);return;}
    if(message.type==="event"){
      if(message.event.type==="build_progress"){this.buildHandler?.(connection.hostId,message.taskId,(message.event.metadata as any)?.build);return;}
      void this.inOrder(connection.hostId,()=>this.keepEvent(connection.hostId,message.taskId,message.eventId,message.event)).catch(()=>{});return;
    }
    if(message.type==="events"){
      // The next group comes only after this answer, so groups pace themselves.
      connection.commandCount--;
      const stored=await this.inOrder(connection.hostId,()=>this.storeEvents(connection.hostId,message.taskId,message.events)).catch(()=>false);
      if(connection.socket.readyState===connection.socket.OPEN)connection.socket.send(JSON.stringify({type:"events.stored",generation:connection.generation,sequence:++connection.sequenceOut,groupId:message.groupId,stored}));return;
    }
    if(message.type==="snapshot"){
      // A state must not overtake the output that led to it.
      await this.inOrder(connection.hostId,async()=>{});
      if(this.connections.get(connection.hostId)!==connection)return;
      const host=await this.db.getHost(connection.hostId);if(host)await this.db.upsertHost({...host,status:"online",lastSeenAt:now(),updatedAt:now(),capabilities:message.capabilities});
      for(const rawTask of message.tasks)await this.applyReport(connection,rawTask);
    }
  }
  private async applyReport(connection:Connection,rawTask:Record<string,unknown>){
    const id=typeof rawTask.id==="string"?rawTask.id:null;if(!id)return;
    // An older Worker repeats every session with each report.
    const text=JSON.stringify(rawTask),applied=connection.reports.get(id);if(applied?.text===text&&Date.now()-applied.at<REPORT_REPEAT_MS)return;
    const stored=await this.db.getTask(id),task=stored?withLatestRemoteTurn(stored):null;
    if(!task||task.executionHostId!==connection.hostId||staleRemoteReport(task,rawTask))return;
    const interruptionCause=typeof rawTask.interruptionCause==="string"?rawTask.interruptionCause:null,interruptionDetectedAt=typeof rawTask.interruptionDetectedAt==="string"?rawTask.interruptionDetectedAt:null;
    await this.db.upsertTask({...task,status:(rawTask.status as any)??task.status,updatedAt:typeof rawTask.updatedAt==="string"?rawTask.updatedAt:now(),threadId:typeof rawTask.threadId==="string"?rawTask.threadId:task.threadId,result:typeof rawTask.result==="string"?rawTask.result:task.result,error:typeof rawTask.error==="string"?rawTask.error:null,metadata:{...task.metadata,...(interruptionCause?{interruptionCause,interruptionDetectedAt,recoveryState:"eligible"}:{})}});
    connection.reports.set(id,{text,at:Date.now()});
  }

  async request(hostId:string,command:WorkerCommand,payload:unknown,idempotencyKey=crypto.randomUUID(),timeoutMs=COMMAND_TIMEOUT_MS){
    if(!WORKER_COMMANDS.includes(command))throw new Error("Unsupported worker command.");
    if(this.promptPreparer&&PROMPT_COMMANDS.has(command))payload=await this.promptPreparer(hostId,payload);
    const connection=this.connections.get(hostId);if(!connection||!connection.ready||connection.socket.readyState!==connection.socket.OPEN)throw Object.assign(new Error("Worker is offline."),{statusCode:503,code:"HOST_OFFLINE"});
    const requestId=crypto.randomUUID();const message:WorkerRequestMessage={type:"request",generation:connection.generation,sequence:++connection.sequenceOut,requestId,command,payload,idempotencyKey};
    return new Promise<unknown>((resolve,reject)=>{const timer=setTimeout(()=>{connection.pending.delete(requestId);reject(Object.assign(new Error("Worker command timed out."),{statusCode:504,code:"WORKER_TIMEOUT"}));},timeoutMs);timer.unref?.();connection.pending.set(requestId,{command,resolve,reject,timer});connection.socket.send(JSON.stringify(message));});
  }
  isOnline(hostId:string){const connection=this.connections.get(hostId);return connection?.ready===true&&connection.socket.readyState===1;}
  hasOnlineConnection(){for(const connection of this.connections.values())if(connection.ready===true&&connection.socket.readyState===1)return true;return false;}
  private async disconnected(connection:Connection){
    if(this.connections.get(connection.hostId)!==connection)return;
    this.connections.delete(connection.hostId);this.rejectPending(connection,new Error("Worker went offline."));
    const host=await this.db.getHost(connection.hostId);
    if(host&&!this.connections.has(connection.hostId))await this.db.upsertHost({...host,status:"offline",updatedAt:now()});
    // A replacement connection may authenticate while the asynchronous DB
    // update above is in flight. Make the currently authenticated generation
    // authoritative so a stale close cannot leave an online Worker marked off.
    if(this.connections.has(connection.hostId)){const current=await this.db.getHost(connection.hostId);if(current)await this.db.upsertHost({...current,status:"online",lastSeenAt:now(),updatedAt:now()});}
    else void this.hostOfflineHandler?.(connection.hostId);
  }
  private rejectPending(connection:Connection,error:Error){for(const pending of connection.pending.values()){clearTimeout(pending.timer);pending.reject(Object.assign(new Error(`${error.message} (${pending.command})`),{code:(error as any).code??"HOST_OFFLINE",statusCode:503}));}connection.pending.clear();}
  private async reap(){const timestamp=Date.now();for(const pairing of this.pairings.values())if(pairing.status==="waiting"&&pairing.expiresAt<timestamp)pairing.status="expired";for(const connection of this.connections.values())if(timestamp-connection.lastSeen>45_000){connection.socket.close(4000,"heartbeat timeout");await this.disconnected(connection);}}
  async revoke(hostId:string){const timestamp=now();await this.db.revokeWorkerCredential(hostId,timestamp);const connection=this.connections.get(hostId);connection?.socket.close(4003,"revoked");const host=await this.db.getHost(hostId);if(host)await this.db.upsertHost({...host,status:"disabled",revokedAt:timestamp,updatedAt:timestamp});}
  disconnectDisabled(hostId:string){const connection=this.connections.get(hostId);if(connection){connection.ready=false;connection.socket.close(4004,"host disabled");}}
  reconnectAfterCredentialRotation(hostId:string){this.connections.get(hostId)?.socket.close(4002,"credential rotated");}
  shutdown(){this.closed=true;clearInterval(this.reaper);for(const connection of this.connections.values())connection.socket.close(1001,"server shutdown");this.connections.clear();this.pairings.clear();this.eventIds.clear();this.pendingEvents.clear();}
}
