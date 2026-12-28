import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { AsyncLocalStorage } from "node:async_hooks";
import type { DeckTask } from "../types.js";
import type { ExecutionHost, LogicalProject, WorkChain, WorkChainEvent, Workspace, WorkspaceRoot } from "../types.js";
import { sanitizeSensitiveObject, sanitizeSensitiveText, sanitizeSensitiveValue } from "../sensitive-data.js";

// A task row stores only the images it produced itself. Follow-up turns used
// to inherit every earlier turn's outputs (42,819 copied entries, 20.8MB of
// tasks.metadata_json on 2026-11-06); the session view now unions the thread's
// rows instead. Entries without a source task are kept as they are.
export function ownTaskImageOutputs(task:Pick<DeckTask,"id"|"hostTaskId">,value:unknown){
  if(!Array.isArray(value))return value;
  return value.filter(item=>{const source=item&&typeof item==="object"?(item as Record<string,unknown>).sourceTaskId:null;return source==null||source===task.id||(Boolean(task.hostTaskId)&&source===task.hostTaskId);});
}
export function sanitizeTaskForPersistence(task: DeckTask): DeckTask {
  const sourceOutput={preserveSourceIdentifiers:true} as const;
  if(task.metadata&&Array.isArray(task.metadata.imageOutputs))task={...task,metadata:{...task.metadata,imageOutputs:ownTaskImageOutputs(task,task.metadata.imageOutputs)}};
  // The character snapshot belongs to the session's first task, which stamps
  // it with sourceTaskId; a later turn that inherited it does not store a copy.
  const snapshotSource=(task.metadata?.characterSnapshot as Record<string,unknown>|undefined)?.sourceTaskId;
  if(typeof snapshotSource==="string"&&snapshotSource!==task.id&&snapshotSource!==task.hostTaskId){const{characterSnapshot:_inherited,...metadata}=task.metadata!;task={...task,metadata};}
  return {
    ...task,
    result: task.result === null ? null : sanitizeSensitiveText(task.result,sourceOutput),
    error: task.error === null ? null : sanitizeSensitiveText(task.error),
    log: sanitizeSensitiveText(task.log,sourceOutput),
    metadata: task.metadata ? sanitizeSensitiveObject(task.metadata,sourceOutput) : task.metadata,
    events: task.events ? sanitizeSensitiveObject(task.events,sourceOutput) : task.events
  };
}

export type DatabaseErrorKind = "timeout" | "overload" | "worker_unavailable";

export class DatabaseRequestError extends Error {
  readonly statusCode = 503;
  readonly code = "database_busy";
  constructor(readonly kind: DatabaseErrorKind, readonly operation: string, message: string) {
    super(message);
    this.name = "DatabaseRequestError";
  }
}

type PendingRequest = {
  operation:string;
  params:Record<string,unknown>;
  queueDepthAtEnqueue:number;
  enqueuedAt:number;
  startedAt:number|null;
  deadline:number|null;
  timeoutMs:number|undefined;
  timer:NodeJS.Timeout|null;
  trace?:DatabaseRequestTrace;
  resolve(value:unknown):void;
  reject(error:Error):void;
};

type OperationTimingInput=Pick<PendingRequest,"operation"|"startedAt"|"enqueuedAt"|"queueDepthAtEnqueue"|"trace">;
type DatabaseTimings={queueWaitMs?:number;roundTripMs?:number;workerMs?:number;responseBytes?:number;queueDepthAtEnqueue?:number};
type SlowOperation={operation:string;queueWaitMs:number;roundTripMs:number;workerMs?:number;responseBytes?:number;queueDepth:number;label:string};
export type DatabaseOperationTrace=DatabaseTimings&{operation:string;elapsedMs:number;outcome:"ok"|"error"|"timeout"|"worker_unavailable"};
export type DatabaseRequestTrace={operations:DatabaseOperationTrace[];totalMs:number;settings?:Map<string,Promise<{value:any;updatedAt:string}|null>>};
const databaseTraceStorage=new AsyncLocalStorage<DatabaseRequestTrace>();
export function runWithDatabaseRequestTrace<T>(trace:DatabaseRequestTrace,callback:()=>T):T{return databaseTraceStorage.run(trace,callback);}

export type DatabaseDiagnostics = {
  available:boolean;
  recovering:boolean;
  restartCount:number;
  consecutiveRestarts:number;
  lastRestartReason:string|null;
  lastRestartAt:string|null;
  queueDepth:number;
  waitingDepth:number;
  maxPending:number;
  defaultTimeoutMs:number;
  currentOperation:string|null;
  currentElapsedMs:number|null;
  nextRetryAt:string|null;
  lastWorkerStderr:string|null;
};

// After this many back-to-back failed restarts the client stops restarting
// immediately and retries on this schedule instead. It must never stop
// retrying: on 2026-11-06 three slow restarts in a row left the server alive
// but answering "Database worker is unavailable." for 75 minutes, and the
// supervisor only restarts a server that exits.
const IMMEDIATE_RESTART_LIMIT=3;
const DEFAULT_RECOVERY_BACKOFF_MS=[5_000,15_000,30_000,60_000];
// A replacement worker is started only after the previous one has exited, so
// one client never has two workers holding the same database. This is the
// upper bound for a process that ignores SIGKILL (uninterruptible I/O).
const DEFAULT_WORKER_EXIT_WAIT_MS=10_000;
const STDERR_TAIL_BYTES=16384;
const DEFAULT_HANG_DUMP_WAIT_MS=750;
export type DatabaseWorkerDiagnostic={label:string;reason:string;pid:number|null;kind:"python"|"node";operation:string|null;operationAgeMs:number|null;queued:number;workerAgeMs:number;processState:string|null;waitChannel:string|null;loadAverage:string|null;workerStderr:string|null};
const readProc=(file:string)=>{try{return fs.readFileSync(file,"utf8").trim()||null;}catch{return null;}};
// A request that passes its own timeout is failed back to the caller, but the
// worker is left to finish it. Only an operation that runs past this bound is
// treated as a hung worker and restarted. Restarting on the 8s request timeout
// threw away the whole queue and paid a fresh worker startup each time, which
// is what turned NAS load (builds, tests, backups -- the server is always up
// while those run) into the 2026-11-06 outages.
const DEFAULT_HANG_TIMEOUT_MS=60_000;

// Large reads that only feed background refreshes and list polls. They run on
// the second worker when there is one, so opening a session does not wait
// behind them. A read there still sees every write that was already answered.
const BACKGROUND_READS=new Set(["list_provider_task_refresh_rows","list_provider_task_ids","list_provider_quota_rows","proven_task_ids","list_codex_threads","list_collaboration_sessions","poll_collaboration_list"]);
// Leaves room in the second worker's queue for history searches.
const BACKGROUND_MAX_PENDING=4;

export type DatabaseWorkerLaunch={command:string;args:string[];kind:"python"|"node"};
export function databaseWorkerLaunch(workerPath:string,dbPath:string,options:{platform?:NodeJS.Platform;nodeBinary?:string;nodeWorkerPath?:string;pythonBinary?:string}={}):DatabaseWorkerLaunch{
  const platform=options.platform??process.platform;
  if(platform==="win32"){
    const nodeWorkerPath=options.nodeWorkerPath??workerPath.replace(/\.py$/i,".mjs");
    if(!path.win32.isAbsolute(nodeWorkerPath)&&!path.isAbsolute(nodeWorkerPath))throw new Error("Windows SQLite worker path must be absolute.");
    return{command:options.nodeBinary??process.execPath,args:[nodeWorkerPath,dbPath],kind:"node"};
  }
  // `/bin/python3` only exists where /bin is merged into /usr/bin. A Node
  // install put the server on hosts without that symlink, where the hardcoded
  // path failed before the interpreter was ever consulted. Resolve through
  // PATH, and keep PYTHON_BIN as the explicit override, matching how
  // sqliteMaintenanceInvocation already picks its interpreter.
  return{command:options.pythonBinary??process.env.PYTHON_BIN??"python3",args:[workerPath,dbPath],kind:"python"};
}

export class DeckDatabase {
  private child!: ChildProcessWithoutNullStreams;
  private childKind:"python"|"node"="python";
  private childStartedAt=0;
  private readonly workerPath:string;
  private readonly dbPath:string;
  private nextId = 1;
  private pending = new Map<number, PendingRequest>();
  private outstanding = new Map<number, OperationTimingInput>();
  private queue:number[]=[];
  private activeId:number|null=null;
  private available = false;
  private recovering=false;
  private restartCount=0;
  private consecutiveRestarts=0;
  private lastRestartReason:string|null=null;
  private lastRestartAt:string|null=null;
  private workerFirstRequest=true;
  private closed=false;
  private closing:Promise<void>|null=null;
  private retryTimer:NodeJS.Timeout|null=null;
  private nextRetryAt:string|null=null;
  private stderrTail="";
  private lastWorkerStderr:string|null=null;
  private abandonedId:number|null=null;
  private hangTimer:NodeJS.Timeout|null=null;
  private backgroundReader:DeckDatabase|null=null;
  private sharedSettings=new Map<string,{value:any;updatedAt:string}>();

  constructor(workerPath: string, dbPath: string, private options: {/** Runs after every successful operation, reads included. */onApplied?:(operation:string,params:Record<string,unknown>)=>void;defaultTimeoutMs?:number;maxPending?:number;platform?:NodeJS.Platform;nodeBinary?:string;nodeWorkerPath?:string;pythonBinary?:string;hangTimeoutMs?:number;recoveryBackoffMs?:number[];workerExitWaitMs?:number;label?:string;slowOperationMs?:number;onSlowOperation?:(event:SlowOperation)=>void;onRecoveryEvent?:(event:{label:string;reason:string;restartCount:number;consecutiveRestarts:number;nextRetryAt:string|null;workerStderr:string|null})=>void;onWorkerDiagnostic?:(event:DatabaseWorkerDiagnostic)=>void;hangDumpWaitMs?:number} = {}) {
    this.workerPath=workerPath;this.dbPath=dbPath;this.startWorker();
  }

  private record(item:OperationTimingInput,outcome:DatabaseOperationTrace["outcome"],receivedAt=Date.now(),line?:string,workerMs?:number){
    const roundTripMs=line===undefined||item.startedAt===null?undefined:Math.max(0,receivedAt-item.startedAt);
    const slow=roundTripMs!==undefined&&roundTripMs>=(this.options.slowOperationMs??250)&&this.options.onSlowOperation;
    const traced=item.trace&&item.trace.operations.length<100;
    if(!slow&&!traced)return;
    const queueWaitMs=Math.max(0,(item.startedAt??receivedAt)-item.enqueuedAt);
    const responseBytes=line===undefined?undefined:Buffer.byteLength(line);
    if(slow&&roundTripMs!==undefined){
      try{slow({operation:item.operation,queueWaitMs,roundTripMs,workerMs,responseBytes,queueDepth:item.queueDepthAtEnqueue,label:this.options.label??"database"});}catch{}
    }
    if(!traced||!item.trace)return;
    const elapsedMs=Math.max(0,receivedAt-item.enqueuedAt);
    item.trace.operations.push({operation:item.operation,elapsedMs,outcome,queueWaitMs,roundTripMs,workerMs,responseBytes,queueDepthAtEnqueue:item.queueDepthAtEnqueue});
    item.trace.totalMs+=elapsedMs;
  }

  private startWorker(){
    const forcedNode=process.env.CLAUDEX_WORKHOUSE_DB_WORKER==="node";
    const launch=databaseWorkerLaunch(this.workerPath,this.dbPath,{...this.options,platform:this.options.platform??(forcedNode?"win32":process.platform),nodeWorkerPath:this.options.nodeWorkerPath??process.env.CLAUDEX_WORKHOUSE_NODE_DB_WORKER});
    const child=spawn(launch.command,launch.args,{cwd:path.dirname(this.dbPath),shell:false,windowsHide:true,stdio:["pipe","pipe","pipe"]});
    this.child=child;this.childKind=launch.kind;this.childStartedAt=Date.now();this.available=true;this.workerFirstRequest=true;this.stderrTail="";
    // Keep the tail of stderr: a worker that dies during startup migrations
    // otherwise leaves no trace of why, and an unread pipe can fill and stall it.
    child.stderr.on("data",(chunk:Buffer)=>{if(child!==this.child)return;this.stderrTail=(this.stderrTail+chunk.toString("utf8")).slice(-STDERR_TAIL_BYTES);});
    const lines = readline.createInterface({ input: child.stdout });
    lines.on("line", (line) => {
      // readline flushes a terminated worker's half-written response when its
      // pipe closes, after the replacement has started. Parsing that as the
      // replacement's answer restarted a healthy worker.
      if(child!==this.child||!this.available)return;
      const receivedAt=Date.now();
      let response:{id:number;ok:boolean;workerMs?:number;result?:unknown;error?:string};
      try{response=JSON.parse(line);}catch(error){const detail=error instanceof Error?error.message.slice(0,160):"parse error";this.stderrTail=`${this.stderrTail}\n[client] invalid response bytes=${Buffer.byteLength(line)} op=${this.activeId===null?"none":(this.outstanding.get(this.activeId)?.operation??"unknown")} ${sanitizeSensitiveText(detail)}`.slice(-STDERR_TAIL_BYTES);this.recoverWorker("Database worker returned an invalid response.");return;}
      if(this.abandonedId===response.id){
        const abandoned=this.outstanding.get(response.id);
        if(abandoned)this.record(abandoned,response.ok?"ok":"error",receivedAt,line,response.workerMs);
        this.clearHangTimer();
      }
      this.outstanding.delete(response.id);
      if(this.activeId===response.id)this.activeId=null;
      const item = this.pending.get(response.id);
      if (!item){this.dispatchNext();return;}
      this.pending.delete(response.id);
      if(item.timer)clearTimeout(item.timer);
      this.record(item,response.ok?"ok":"error",receivedAt,line,response.workerMs);
      this.consecutiveRestarts=0;
      if (response.ok){item.resolve(response.result);if(this.options.onApplied)try{this.options.onApplied(item.operation,item.params);}catch{}}
      // Name the operation: a worker-side failure otherwise surfaces as a bare
      // SQL message with no application frames, which says nothing about which
      // call produced it.
      else item.reject(Object.assign(new Error(`${sanitizeSensitiveText(response.error ?? "Database worker error")} (${item.operation})`),{operation:item.operation}));
      this.dispatchNext();
    });
    child.once("exit", (code) => {
      if(child!==this.child||this.recovering||this.closed)return;
      this.recoverWorker(`Database worker exited (${code})`);
    });
    child.once("error",()=>{if(child===this.child&&!this.closed)this.recoverWorker("Database worker could not be started.");});
    child.stdin.on("error",()=>{if(child===this.child&&!this.closed)this.recoverWorker("Database worker input is unavailable.");});
  }

  private failUnavailable(message:string) {
    this.available=false;
    for(const item of this.pending.values()){if(item.timer)clearTimeout(item.timer);this.record(item,"worker_unavailable");item.reject(new DatabaseRequestError("worker_unavailable",item.operation,message));}
    this.pending.clear();this.outstanding.clear();this.queue=[];this.activeId=null;
  }

  private dispatchNext(){
    if(!this.available||this.recovering||this.closed||this.activeId!==null)return;
    let id:number|undefined,item:PendingRequest|undefined;
    while((id=this.queue.shift())!==undefined){item=this.pending.get(id);if(item)break;}
    if(id===undefined||!item)return;
    const requestTimeoutMs=item.timeoutMs??this.options.defaultTimeoutMs??(this.workerFirstRequest?60_000:8_000);
    this.workerFirstRequest=false;item.startedAt=Date.now();item.deadline=item.startedAt+requestTimeoutMs;this.activeId=id;
    this.outstanding.set(id,{operation:item.operation,startedAt:item.startedAt,enqueuedAt:item.enqueuedAt,queueDepthAtEnqueue:item.queueDepthAtEnqueue});
    const hangTimeoutMs=Math.max(requestTimeoutMs,this.options.hangTimeoutMs??DEFAULT_HANG_TIMEOUT_MS);
    item.timer=setTimeout(()=>{
      const active=this.pending.get(id!);if(!active||this.activeId!==id)return;
      this.pending.delete(id!);this.record(active,"timeout");
      active.reject(new DatabaseRequestError("timeout",active.operation,`Database operation ${active.operation} timed out.`));
      if(hangTimeoutMs<=requestTimeoutMs){this.outstanding.delete(id!);this.activeId=null;this.recoverWorker(`Database operation ${active.operation} exceeded its ${requestTimeoutMs}ms watchdog.`,{operation:active.operation,startedAt:active.startedAt??Date.now()});return;}
      // Slow, not necessarily hung: keep the worker and the queue behind it.
      this.abandonedId=id!;
      this.hangTimer=setTimeout(()=>{
        this.hangTimer=null;if(this.abandonedId!==id||this.activeId!==id)return;
        this.abandonedId=null;this.outstanding.delete(id!);this.activeId=null;
        this.recoverWorker(`Database operation ${active.operation} exceeded its ${hangTimeoutMs}ms hang watchdog.`,{operation:active.operation,startedAt:active.startedAt??Date.now()});
      },hangTimeoutMs-requestTimeoutMs);this.hangTimer.unref?.();
    },requestTimeoutMs);item.timer.unref?.();
    this.child.stdin.write(`${JSON.stringify({id,op:item.operation,params:item.params})}\n`,error=>{
      if(!error)return;const active=this.pending.get(id!);if(!active)return;
      if(active.timer)clearTimeout(active.timer);this.pending.delete(id!);this.outstanding.delete(id!);this.activeId=null;
      this.record(active,"worker_unavailable");active.reject(new DatabaseRequestError("worker_unavailable",active.operation,"Database worker input is unavailable."));
      this.recoverWorker("Database worker input is unavailable.");
    });
  }

  private clearHangTimer(){if(this.hangTimer)clearTimeout(this.hangTimer);this.hangTimer=null;this.abandonedId=null;}

  // Snapshot what the stuck worker was doing before recovery clears the queue:
  // which operation, how long, and whether the process is runnable (R), in an
  // uninterruptible disk wait (D), or sleeping on a lock or pipe (S).
  private hangSnapshot(reason:string,active?:{operation:string;startedAt:number}){
    const old=this.child,pid=old?.pid??null;
    const stat=pid?readProc(`/proc/${pid}/stat`):null;
    return{label:this.options.label??"database",reason,pid,kind:this.childKind,operation:active?.operation??null,operationAgeMs:active?Date.now()-active.startedAt:null,queued:this.queue.length,workerAgeMs:Date.now()-this.childStartedAt,processState:stat?stat.slice(stat.lastIndexOf(")")+2).split(" ")[0]??null:null,waitChannel:pid?readProc(`/proc/${pid}/wchan`):null,loadAverage:readProc("/proc/loadavg"),workerStderr:null as string|null};
  }

  private recoverWorker(reason:string,active?:{operation:string;startedAt:number}){
    if(this.recovering||this.closed)return;
    const snapshot=active?this.hangSnapshot(reason,active):null;
    this.clearHangTimer();
    this.recovering=true;this.available=false;this.restartCount++;this.consecutiveRestarts++;this.lastRestartReason=reason;this.lastRestartAt=new Date().toISOString();
    const stderr=sanitizeSensitiveText(this.stderrTail.trim());if(stderr)this.lastWorkerStderr=stderr;
    const backoff=this.options.recoveryBackoffMs??DEFAULT_RECOVERY_BACKOFF_MS;
    const delayMs=this.consecutiveRestarts>IMMEDIATE_RESTART_LIMIT?backoff[Math.min(backoff.length-1,this.consecutiveRestarts-IMMEDIATE_RESTART_LIMIT-1)]??60_000:0;
    this.nextRetryAt=delayMs>0?new Date(Date.now()+delayMs).toISOString():null;
    this.failUnavailable(delayMs>0?`${reason} Database worker recovery limit reached; retrying at ${this.nextRetryAt}.`:`${reason} Restarting the database worker.`);
    try{this.options.onRecoveryEvent?.({label:this.options.label??"database",reason,restartCount:this.restartCount,consecutiveRestarts:this.consecutiveRestarts,nextRetryAt:this.nextRetryAt,workerStderr:stderr||null});}catch{}
    const restart=()=>{
      if(this.closed)return;
      if(delayMs<=0){this.startWorker();this.recovering=false;return;}
      // Not "recovering" while waiting: health then reports the outage as a
      // failure instead of a transient warning.
      this.recovering=false;
      this.retryTimer=setTimeout(()=>{this.retryTimer=null;this.nextRetryAt=null;if(this.closed)return;this.startWorker();},delayMs);this.retryTimer.unref?.();
    };
    const old=this.child;
    if(old.pid===undefined||old.exitCode!==null||old.signalCode!==null){if(snapshot)this.emitDiagnostic(snapshot);restart();return;}
    const dumpWaitMs=this.options.hangDumpWaitMs??DEFAULT_HANG_DUMP_WAIT_MS;
    if(snapshot&&this.childKind==="python"&&process.platform!=="win32"&&dumpWaitMs>0){
      // The Python worker registers faulthandler on SIGUSR1; give it a moment to
      // write every thread's stack before it is terminated.
      let proceeded=false;
      const proceed=()=>{if(proceeded)return;proceeded=true;clearTimeout(dumpTimer);old.off("exit",proceed);this.emitDiagnostic(snapshot);this.terminateWorker(old,restart);};
      const dumpTimer=setTimeout(proceed,dumpWaitMs);dumpTimer.unref?.();
      // A worker without the handler dies on SIGUSR1; do not wait out the timer then.
      old.once("exit",proceed);
      try{old.kill("SIGUSR1");}catch{proceed();}
      return;
    }
    if(snapshot)this.emitDiagnostic(snapshot);
    this.terminateWorker(old,restart);
  }

  private emitDiagnostic(snapshot:DatabaseWorkerDiagnostic){
    snapshot.workerStderr=sanitizeSensitiveText(this.stderrTail.trim())||null;
    try{this.options.onWorkerDiagnostic?.(snapshot);}catch{}
  }

  private terminateWorker(old:ChildProcessWithoutNullStreams,restart:()=>void){
    if(old.pid===undefined||old.exitCode!==null||old.signalCode!==null){restart();return;}
    let finished=false,killTimer:NodeJS.Timeout|undefined,fallbackTimer:NodeJS.Timeout|undefined;
    const finish=()=>{
      if(finished)return;finished=true;if(killTimer)clearTimeout(killTimer);if(fallbackTimer)clearTimeout(fallbackTimer);
      restart();
    };
    old.once("exit",finish);
    try{old.kill("SIGTERM");}catch{finish();return;}
    killTimer=setTimeout(()=>{try{old.kill("SIGKILL");}catch{}},1000);killTimer.unref?.();
    fallbackTimer=setTimeout(finish,this.options.workerExitWaitMs??DEFAULT_WORKER_EXIT_WAIT_MS);fallbackTimer.unref?.();
  }

  useBackgroundReader(reader:DeckDatabase){this.backgroundReader=reader;}

  request<T>(op: string, params: Record<string, unknown> = {}, timeoutMs?:number): Promise<T> {
    const reader=this.backgroundReader;
    if(!this.closed&&reader?.available&&BACKGROUND_READS.has(op)&&reader.pending.size<BACKGROUND_MAX_PENDING)
      return reader.request<T>(op,params,timeoutMs).catch(error=>{
        if(error instanceof DatabaseRequestError&&error.kind==="worker_unavailable")return this.requestHere<T>(op,params,timeoutMs);
        throw error;
      });
    return this.requestHere<T>(op,params,timeoutMs);
  }

  private requestHere<T>(op:string,params:Record<string,unknown>,timeoutMs?:number):Promise<T>{
    if(!this.available)return Promise.reject(new DatabaseRequestError("worker_unavailable",op,"Database worker is unavailable."));
    const maxPending=this.options.maxPending??256;
    if(this.pending.size>=maxPending)return Promise.reject(new DatabaseRequestError("overload",op,"Database request queue is full."));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id,{operation:op,params,queueDepthAtEnqueue:this.queue.length+Number(this.activeId!==null),enqueuedAt:Date.now(),startedAt:null,deadline:null,timeoutMs,timer:null,trace:databaseTraceStorage.getStore(),resolve:resolve as (value:unknown)=>void,reject});
      this.queue.push(id);this.dispatchNext();
    });
  }

  diagnostics(now=Date.now()):DatabaseDiagnostics {
    const current=this.outstanding.values().next().value as {operation:string;startedAt:number}|undefined;
    return {available:this.available,recovering:this.recovering,restartCount:this.restartCount,consecutiveRestarts:this.consecutiveRestarts,lastRestartReason:this.lastRestartReason,lastRestartAt:this.lastRestartAt,queueDepth:this.pending.size,waitingDepth:Math.max(0,this.pending.size-this.outstanding.size),maxPending:this.options.maxPending??256,defaultTimeoutMs:this.options.defaultTimeoutMs??8000,currentOperation:current?.operation??null,currentElapsedMs:current?Math.max(0,now-current.startedAt):null,nextRetryAt:this.nextRetryAt,lastWorkerStderr:this.lastWorkerStderr};
  }

  ping(timeoutMs?:number) {
    return timeoutMs===undefined
      ? this.request<{ journalMode: string; synchronous:number; walAutocheckpoint:number }>("ping")
      : this.request<{ journalMode: string; synchronous:number; walAutocheckpoint:number }>("ping",{},timeoutMs);
  }
  listTasks() { return this.request<DeckTask[]>("list_tasks"); }
  listTasksByWorkChainIds(chainIds:string[]) { return this.request<DeckTask[]>("list_tasks_by_work_chain_ids",{chainIds:chainIds.slice(0,200)}); }
  searchHistoryTasks(params:{query:string;provider?:string;workspaceId?:string;status?:string;from?:string;to?:string;cursorUpdatedAt?:string;cursorId?:string;limit?:number;maxScan?:number}){
    return this.request<{results:Array<Record<string,unknown>>;nextCursor:{updatedAt:string;id:string}|null;scanned:number;exhausted:boolean}>("search_history_tasks",params);
  }
  searchHistoryLocal(params:{query:string;provider?:string;workspaceId?:string;status?:string;from?:string;to?:string;cursorUpdatedAt?:string;cursorKey?:string;limit?:number}){
    return this.request<{results:Array<Record<string,unknown>>;nextCursor:{updatedAt:string;id:string}|null}>("search_history_local",params);
  }
  listPushTasks(taskIds:string[]=[]){return this.request<Array<Pick<DeckTask,"id"|"provider"|"status"|"executionHostId"|"updatedAt">>>("list_push_tasks",{taskIds:taskIds.slice(0,1000)});}
  // Full provider snapshots include large prompt/result/log fields. Mature
  // installations can legitimately need longer than the normal 8s watchdog
  // even with the provider/update index, especially during cold startup.
  listProviderTasks(provider: string, limit = 5000) { return this.request<DeckTask[]>("list_provider_tasks", { provider, limit }, 60_000); }
  // One session's rows via tasks_thread_idx. A full provider listing carries
  // every prompt/result/log and can outlast the request timeout on its own.
  recentOwnedTurns(provider:string,threadId:string,limit:12|36){
    return this.request<DeckTask[]>("list_provider_tasks",{provider,threadId,recentOwned:true,limit});
  }
  listThreadTasks(provider:string,threadId:string){return this.request<DeckTask[]>("list_provider_tasks",{provider,threadId});}
  listThreadImageOutputs(provider:string,threadId:string){return this.request<unknown[][]>("list_thread_image_outputs",{provider,threadId});}
  listProviderTaskLinksByThreads(provider:string,threadIds:string[]){return this.request<any[]>("list_provider_task_links_by_threads",{provider,threadIds:threadIds.slice(0,100)});}
  // Rows updated after `since`, for callers that keep their own snapshot and
  // only need the delta. Pair with listProviderTaskIds to notice deletions.
  // Newest-first keyset pages, so a whole-provider walk never sends one
  // tens-of-MB response that holds the serialized worker for its duration.
  listProviderTasksPage(provider:string,cursor:{updatedAt:string;id:string}|null,limit=200){return this.request<DeckTask[]>("list_provider_tasks",{provider,page:true,limit,...(cursor?{cursorUpdatedAt:cursor.updatedAt,cursorId:cursor.id}:{})});}
  async *walkProviderTasks(provider:string,maxRows=5000,pageSize=200){let cursor:{updatedAt:string;id:string}|null=null,seen=0;for(;;){const page=await this.listProviderTasksPage(provider,cursor,Math.min(pageSize,maxRows-seen));for(const task of page)yield task;seen+=page.length;if(page.length<pageSize||seen>=maxRows)return;const last=page[page.length-1];cursor={updatedAt:last.updatedAt,id:last.id};}}
  listProviderTasksSince(provider: string, since: string, limit = 5000) { return this.request<DeckTask[]>("list_provider_tasks", { provider, since, limit }); }
  listProviderTaskIds(provider: string) { return this.request<string[]>("list_provider_task_ids", { provider }); }
  listProviderTaskRefreshRows(provider:string,ids?:string[]){return this.request<(Pick<DeckTask,"id"|"threadId"|"updatedAt"|"status">&Partial<Pick<DeckTask,"title"|"providerSessionId"|"ownership"|"owned">>)[]>("list_provider_task_refresh_rows",{provider,ids});}
  listActiveTasks() { return this.request<DeckTask[]>("list_active_tasks"); }
  getTask(id: string) { return this.request<DeckTask | null>("get_task", { id }); }
  getManagedTaskByReference(reference:string,executionHostId:string,workspaceId:string){return this.request<DeckTask|null>("get_managed_task_by_reference",{reference,executionHostId,workspaceId});}
  getNativeTask(provider: string, nativeId: string) { return this.request<DeckTask | null>("get_native_task", { provider, nativeId }); }
  upsertTask(task: DeckTask) { return this.request<DeckTask>("upsert_task", { task:sanitizeTaskForPersistence(task) }); }
  deleteExternalTaskMirror(provider:string,id:string,threadId:string){return this.request<boolean>("delete_external_task_mirror",{provider,id,threadId});}
  /** For a task that ended before it got a session; a task with one goes through deleteTaskSession. */
  deleteTaskRecord(provider:string,id:string){return this.request<number>("delete_task_record",{provider,id});}
  /** Removes only one task row (for rolling back a failed move startup without touching sibling turns or queued messages). */
  deleteTaskById(provider:string,id:string){return this.request<number>("delete_task_by_id",{provider,id});}
  deleteTaskSession(provider:string,threadId:string){return this.request<number>("delete_task_session",{provider,threadId});}
  enqueueSessionMessage(item:Record<string,unknown>){return this.request<any>("enqueue_session_message",{item});}
  updateSessionMessage(id:string,prompt:string,updatedAt:string){return this.request<any|null>("update_session_message",{id,prompt,updatedAt});}
  listSessionMessages(provider:string,threadId:string){return this.request<any[]>("list_session_messages",{provider,threadId});}
  listQueuedSessionMessages(limit=100,keysOnly=false){return this.request<any[]>("list_queued_session_messages",{limit,keysOnly});}
  taskStreamStatus(id:string){return this.request<string|null>("get_task",{id,statusOnly:true}).then(status=>status??undefined);}
  listCreditWaitingSessionMessages(limit=100){return this.request<any[]>("list_credit_waiting_session_messages",{limit});}
  deferSessionMessageCredit(id:string,error:string,updatedAt:string){return this.request<any>("defer_session_message_credit",{id,error:sanitizeSensitiveText(error),updatedAt});}
  clearSessionMessageCreditWait(id:string,updatedAt:string){return this.request<any>("clear_session_message_credit_wait",{id,updatedAt});}
  getSessionMessage(id:string){return this.request<any|null>("get_session_message",{id});}
  claimSessionMessage(id:string,updatedAt:string){return this.request<any|null>("claim_session_message",{id,updatedAt});}
  finishSessionMessage(id:string,status:"queued"|"delivery-uncertain"|"sent"|"failed",updatedAt:string,dispatchedTaskId?:string|null,error?:string|null){return this.request<any>("finish_session_message",{id,status,updatedAt,dispatchedTaskId,error:error==null?error:sanitizeSensitiveText(error)});}
  retrySessionMessage(id:string,updatedAt:string){return this.request<any>("retry_session_message",{id,updatedAt});}
  resolveSessionMessageSent(id:string,updatedAt:string){return this.request<any>("resolve_session_message_sent",{id,updatedAt});}
  deleteSessionMessage(id:string){return this.request<boolean>("delete_session_message",{id});}
  recoverSessionMessages(updatedAt:string){return this.request<number>("recover_session_messages",{updatedAt});}
  createQuotaTaskReservation(item:Record<string,unknown>){return this.request<any>("create_quota_task_reservation",{item});}
  getQuotaTaskReservation(id:string){return this.request<any|null>("get_quota_task_reservation",{id});}
  listQuotaTaskReservations(params:{includeTerminal?:boolean;includeFailed?:boolean;provider?:string;limit?:number}={}){return this.request<any[]>("list_quota_task_reservations",params);}
  listDueQuotaTaskReservations(now:string,limit=100){return this.request<any[]>("list_due_quota_task_reservations",{now,limit});}
  claimQuotaTaskReservation(id:string,now:string,quotaStatus:string){return this.request<any|null>("claim_quota_task_reservation",{id,now,quotaStatus});}
  rescheduleQuotaTaskReservation(id:string,now:string,fields:Record<string,unknown>){return this.request<any|null>("reschedule_quota_task_reservation",{id,now,...fields});}
  markQuotaTaskReservationStarting(id:string,now:string,taskId:string){return this.request<any|null>("mark_quota_task_reservation_starting",{id,now,taskId});}
  markQuotaTaskReservationStarted(id:string,now:string,taskId:string){return this.request<any|null>("mark_quota_task_reservation_started",{id,now,taskId});}
  failQuotaTaskReservation(id:string,now:string,error:string){return this.request<any|null>("fail_quota_task_reservation",{id,now,error});}
  retryQuotaTaskReservation(id:string,now:string){return this.request<any|null>("retry_quota_task_reservation",{id,now});}
  cancelQuotaTaskReservation(id:string,now:string){return this.request<any|null>("cancel_quota_task_reservation",{id,now});}
  recoverQuotaTaskReservations(now:string,staleBefore?:string){return this.request<any[]>("recover_quota_task_reservations",{now,staleBefore});}
  getTaskRecoveryAttempt(sourceTaskId:string){return this.request<any|null>("get_task_recovery_attempt",{sourceTaskId});}
  claimTaskRecovery(params:{sourceTaskId:string;attemptId:string;promptHash:string;now:string}){return this.request<{claimed:boolean;attempt:any}>("claim_task_recovery",params);}
  finishTaskRecovery(params:{sourceTaskId:string;attemptId:string;status:"started"|"failed";now:string;resumedTaskId?:string|null;error?:string|null}){return this.request<any|null>("finish_task_recovery",params);}
  releaseTaskRecoveryClaim(params:{sourceTaskId:string;attemptId:string}){return this.request<boolean>("release_task_recovery_claim",params);}
  recoverTaskRecoveryAttempts(now:string){return this.request<any[]>("recover_task_recovery_attempts",{now});}
  latestThreadTask(provider:string,threadId:string){return this.request<DeckTask|null>("latest_thread_task",{provider,threadId});}
  claimIdempotency(params: Record<string, unknown>) { return this.request<{ claimed: boolean; state: string; requestHash: string; response: unknown }>("claim_idempotency", params); }
  getIdempotency(key:string){return this.request<{state:string;response:unknown;ownerToken:string|null}|null>("get_idempotency",{key});}
  finishIdempotency(params: Record<string, unknown>) { return this.request<boolean>("finish_idempotency", params); }
  async appendAudit(params: Record<string, unknown>) {
    const safeParams=sanitizeSensitiveObject(params);
    try{return await this.request<boolean>("append_audit",safeParams);}
    catch(error){if(!(error instanceof DatabaseRequestError))throw error;const retry=setTimeout(()=>{void this.request<boolean>("append_audit",safeParams).catch(()=>{});},1000);retry.unref?.();return true;}
  }
  provenTaskIds(ids?:string[]) { return this.request<string[]>("proven_task_ids",{ids}); }
  upsertCodexThread(thread: Record<string, unknown>) { return this.request<any>("upsert_codex_thread", { thread:sanitizeSensitiveObject(thread,{preserveSourceIdentifiers:true}) }); }
  applyTaskThreadSettings(tasks:DeckTask[],thread:Record<string,unknown>){return this.request<{tasks:DeckTask[];thread:any}>("apply_task_thread_settings",{tasks:tasks.map(sanitizeTaskForPersistence),thread:sanitizeSensitiveObject(thread,{preserveSourceIdentifiers:true})});}
  getCodexThread(threadId: string) { return this.request<any | null>("get_codex_thread", { threadId }); }
  listCodexThreads(archived = false, limit = 100) { return this.request<any[]>("list_codex_threads", { archived, limit }); }
  listCodexThreadsByIds(threadIds:string[]){return this.request<any[]>("list_codex_threads_by_ids",{threadIds:threadIds.slice(0,100)});}
  deleteCodexThread(threadId: string) { return this.request<boolean>("delete_codex_thread", { threadId }); }
  putCache(key: string, value: unknown, fetchedAt: string, expiresAt: string, version?: string) { return this.request<boolean>("put_cache", { key, value:sanitizeSensitiveValue(value), fetchedAt, expiresAt, version }); }
  getCache(key: string) { return this.request<{value:unknown;fetchedAt:string;expiresAt:string;version?:string} | null>("get_cache", { key }); }
  listPushSubscriptions(){return this.request<any[]>("list_push_subscriptions");}
  upsertPushSubscription(subscription:Record<string,unknown>){return this.request<boolean>("upsert_push_subscription",{subscription});}
  disablePushSubscription(params:Record<string,unknown>){return this.request<boolean>("disable_push_subscription",params);}
  disableAllPushSubscriptions(disabledAt:string){return this.request<boolean>("disable_all_push_subscriptions",{disabledAt});}
  // Settings are read once per HTTP request: a single MCP call used to read the
  // same settings rows ~7 times through the serialized worker. Scope is the
  // request only (no TTL), any write in the request drops the memo, and every
  // caller gets its own copy so a mutation cannot leak to another caller.
  private forgetRequestSettings(){databaseTraceStorage.getStore()?.settings?.clear();}
  putSystemSetting(key:string,value:unknown,updatedAt:string){this.forgetRequestSettings();return this.request<boolean>("put_system_setting",{key,value,updatedAt}).finally(()=>this.forgetRequestSettings());}
  putSystemSettingIfUpdated(key:string,value:unknown,updatedAt:string,expectedUpdatedAt:string|null){this.forgetRequestSettings();return this.request<{updated:boolean;current:{value:any;updatedAt:string}|null}>("put_system_setting_if_updated",{key,value,updatedAt,expectedUpdatedAt}).finally(()=>this.forgetRequestSettings());}
  getSystemSetting(key:string):Promise<{value:any;updatedAt:string}|null>{
    const trace=databaseTraceStorage.getStore();
    // Ownership/claim state is security-sensitive and written by dedicated ops; never memoize it.
    if(!trace||key.startsWith("owner."))return this.request<{value:any;updatedAt:string}|null>("get_system_setting",{key});
    const memo=trace.settings??=new Map();
    let pending=memo.get(key);
    if(!pending){pending=this.request<{value:any;updatedAt:string}|null>("get_system_setting",{key});memo.set(key,pending);pending.catch(()=>{if(memo.get(key)===pending)memo.delete(key);});}
    return pending.then((value:{value:any;updatedAt:string}|null)=>value===null?null:structuredClone(value));
  }
  // For settings of about a megabyte that are read far more often than written.
  // The worker sends the value only when it changed, and every caller gets the
  // same object, so callers must copy it before changing anything. Writers of
  // such a key must give every write a newer updatedAt.
  async getSharedSystemSetting(key:string):Promise<{value:any;updatedAt:string}|null>{
    const known=this.sharedSettings.get(key);
    const stored=await this.request<{value:any;updatedAt:string}|{unchanged:true}|null>("get_system_setting",{key,...(known?{knownUpdatedAt:known.updatedAt}:{})});
    if(stored&&"unchanged" in stored)return known!;
    if(stored)this.sharedSettings.set(key,stored);else this.sharedSettings.delete(key);
    return stored;
  }
  listExternalAccessProfiles(){return this.request<any[]>("list_external_access_profiles");}
  getExternalAccessProfile(id:string){return this.request<any|null>("get_external_access_profile",{id});}
  upsertExternalAccessProfile(profile:Record<string,unknown>,expectedRevision?:number){return this.request<{updated:boolean;current:any}>("upsert_external_access_profile",{profile,expectedRevision});}
  deleteExternalAccessProfile(id:string,revision:number){return this.request<boolean>("delete_external_access_profile",{id,revision});}
  createExternalAccessOperation(operation:Record<string,unknown>){return this.request<any>("create_external_access_operation",{operation});}
  updateExternalAccessOperation(operation:Record<string,unknown>){return this.request<any>("update_external_access_operation",{operation});}
  getExternalAccessOperation(id:string){return this.request<any|null>("get_external_access_operation",{id});}
  listExternalAccessChecks(operationId:string){return this.request<any[]>("list_external_access_checks",{operationId});}
  appendExternalAccessCheck(check:Record<string,unknown>){return this.request<boolean>("append_external_access_check",{check});}
  reconcileExternalAccessOperations(now:string){return this.request<number>("reconcile_external_access_operations",{now});}
  createProtonUploadOperation(operation:Record<string,unknown>){return this.request<any>("create_proton_upload_operation",{operation:sanitizeSensitiveObject(operation,{preserveSourceIdentifiers:true})});}
  updateProtonUploadOperation(operation:Record<string,unknown>){return this.request<any>("update_proton_upload_operation",{operation:sanitizeSensitiveObject(operation,{preserveSourceIdentifiers:true})});}
  getProtonUploadOperation(id:string){return this.request<any|null>("get_proton_upload_operation",{id});}
  listProtonUploadOperations(limit=50){return this.request<any[]>("list_proton_upload_operations",{limit});}
  reconcileProtonUploadOperations(now:string){return this.request<number>("reconcile_proton_upload_operations",{now});}
  createApplicationUpdateAttempt(attempt:any){return this.request<any>("create_application_update_attempt",{attempt:sanitizeSensitiveObject(attempt)});}
  updateApplicationUpdateAttempt(attempt:any){return this.request<any>("update_application_update_attempt",{attempt:sanitizeSensitiveObject(attempt)});}
  getActiveApplicationUpdateAttempt(){return this.request<any|null>("get_active_application_update_attempt",{});}
  getApplicationUpdateAttempt(id:string){return this.request<any|null>("get_application_update_attempt",{id});}
  listApplicationUpdateAttempts(limit=10){return this.request<any[]>("list_application_update_attempts",{limit});}
  acceptReleaseState(state:object,updatedAt:string){this.forgetRequestSettings();return this.request<{accepted:boolean;reused?:boolean;reason?:"downgrade"|"equivocation"|"channel-mismatch"|"invalid-state";current:any|null}>("accept_release_state",{state,updatedAt});}
  upsertSnapshot(snapshot:Record<string,unknown>){return this.request<any>("upsert_snapshot",{snapshot:sanitizeSensitiveObject(snapshot)});}
  getSnapshot(id:string){return this.request<any|null>("get_snapshot",{id});}
  listSnapshots(){return this.request<any[]>("list_snapshots");}
  listHosts() { return this.request<ExecutionHost[]>("list_hosts"); }
  getHost(id: string) { return this.request<ExecutionHost | null>("get_host", { id }); }
  upsertHost(host: Partial<ExecutionHost> & { id:string }) { return this.request<ExecutionHost>("upsert_host", { host:sanitizeSensitiveObject(host) }); }
  putWorkerCredential(params: Record<string,unknown>) { return this.request<boolean>("put_worker_credential", params); }
  getWorkerCredential(hostId: string) { return this.request<any | null>("get_worker_credential", { hostId }); }
  revokeWorkerCredential(hostId: string, revokedAt: string) { return this.request<boolean>("revoke_worker_credential", { hostId, revokedAt }); }
  createBootstrapEnrollment(enrollment:Record<string,unknown>){return this.request<any>("create_bootstrap_enrollment",{enrollment});}
  replaceBootstrapEnrollment(enrollment:Record<string,unknown>){return this.request<any>("replace_bootstrap_enrollment",{enrollment});}
  getBootstrapEnrollment(id:string){return this.request<any|null>("get_bootstrap_enrollment",{id});}
  getActiveBootstrapEnrollment(scope:"server-owner"|"worker",now:string){return this.request<any|null>("get_active_bootstrap_enrollment",{scope,now});}
  consumeOwnerBootstrapEnrollment(params:{id:string;tokenHash:string;now:string;owner:Record<string,unknown>}){return this.request<any|null>("consume_owner_bootstrap_enrollment",params);}
  recoverOwnerBootstrapEnrollment(params:{enrollment:Record<string,unknown>;recovery:Record<string,unknown>}){return this.request<any>("recover_owner_bootstrap_enrollment",params);}
  listWorkspaceRoots(hostId?: string) { return this.request<WorkspaceRoot[]>("list_workspace_roots", { hostId }); }
  upsertWorkspaceRoot(root: Partial<WorkspaceRoot> & {id:string}) { return this.request<WorkspaceRoot>("upsert_workspace_root", { root }); }
  listProjects() { return this.request<LogicalProject[]>("list_projects"); }
  upsertProject(project: Partial<LogicalProject> & {id:string}) { return this.request<LogicalProject>("upsert_project", { project }); }
  listWorkspaces(params: {hostId?:string;projectId?:string;includeArchived?:boolean} = {}) { return this.request<Workspace[]>("list_workspaces", params); }
  getWorkspace(id: string) { return this.request<Workspace | null>("get_workspace", { id }); }
  upsertWorkspace(workspace: Partial<Workspace> & {id:string}) { return this.request<Workspace>("upsert_workspace", { workspace }); }
  archiveWorkspace(id: string, archivedAt: string) { return this.request<boolean>("archive_workspace", { id, archivedAt }); }
  createWorkChain(chain: Partial<WorkChain> & Pick<WorkChain,"id"|"projectId"|"title"|"createdAt"|"updatedAt">) { return this.request<WorkChain>("upsert_work_chain", { chain }); }
  getWorkChain(id: string) { return this.request<WorkChain | null>("get_work_chain", { id }); }
  listBoardCards(filters:{projectId?:string;workspaceId?:string;includeArchived?:boolean}={}) { return this.request<WorkChain[]>("list_board_cards",filters); }
  updateBoardCard(card:Partial<WorkChain>&Pick<WorkChain,"id"|"title"|"description"|"boardStatus"|"priority"|"roles"|"updatedAt">,expectedRevision:number) { return this.request<{updated:boolean;current:WorkChain|null}>("update_board_card",{card,expectedRevision}); }
  appendWorkChainEvent(event:WorkChainEvent) { return this.request<{inserted:boolean;event:WorkChainEvent}>("append_work_chain_event",{event}); }
  listWorkChainEvents(chainId:string,limit=200) { return this.request<WorkChainEvent[]>("list_work_chain_events",{chainId,limit}); }
  attachBoardSession(input:{chainId:string;taskId?:string;collaborationSessionId?:string;event?:WorkChainEvent}) { return this.request<{attached:boolean;reason?:"not-found"|"conflict";chain:WorkChain|null;event?:WorkChainEvent}>("attach_board_session",input); }
  listChainLinks(chainId: string) { return this.request<any[]>("list_session_links", { chainId }); }
  upsertSessionLink(link: Record<string,unknown>) { return this.request<any>("upsert_session_link", { link }); }
  upsertHandoffArtifact(artifact: Record<string,unknown>) { return this.request<any>("upsert_handoff_artifact", { artifact }); }
  getHandoffArtifact(id: string) { return this.request<any | null>("get_handoff_artifact", { id }); }
  upsertManagedArtifact(artifact:Record<string,unknown>){return this.request<any>("upsert_managed_artifact",{artifact});}
  upsertManagedArtifacts(artifacts:Array<Record<string,unknown>>){return this.request<number>("upsert_managed_artifacts",{artifacts:artifacts.slice(0,10000)});}
  listManagedArtifacts(limit=5000){return this.request<any[]>("list_managed_artifacts",{limit});}
  listExpiredManagedArtifacts(now:string,after:{expiresAt:string;id:string}|null=null,limit=50){return this.request<any[]>("list_expired_managed_artifacts",{now,after,limit});}
  managedArtifactUsage(ids:string[]){return this.request<any[]>("managed_artifact_usage",{ids});}
  listWorkspaceLeases(workspaceId: string) { return this.request<any[]>("list_workspace_leases", { workspaceId }); }
  upsertWorkspaceLease(lease: Record<string,unknown>) { return this.request<any>("upsert_workspace_lease", { lease }); }
  releaseWorkspaceLease(id: string, releasedAt: string) { return this.request<boolean>("release_workspace_lease", { id, releasedAt }); }
  upsertCollaborationSession(session: Record<string,unknown>) { return this.request<any>("upsert_collaboration_session", { session:sanitizeSensitiveObject(session,{preserveSourceIdentifiers:true}) }); }
  getCollaborationSession(id: string) { return this.request<any | null>("get_collaboration_session", { id }); }
  getCollaborationDetailSnapshot(id:string){return this.request<{session:any|null;participants:any[];runs:any[];messages:any[];avatarStates:any[]}>("get_collaboration_detail_snapshot",{id});}
  listConversationDocumentSessions() { return this.request<any[]>("list_conversation_document_sessions", {}); }
  listCreditWaitingSessions() { return this.request<any[]>("list_credit_waiting_sessions"); }
  listUpdateBlockerRows() { return this.request<{tasks:{id:string;status:string}[];sessions:{id:string;status:string}[]}>("list_update_blocker_rows"); }
  listProviderQuotaRows(provider:string,since:string,includeSignals=false) { return this.request<Pick<DeckTask,"id"|"threadId"|"updatedAt"|"status"|"metadata"|"error"|"log">[]>("list_provider_quota_rows",{provider,since,includeSignals}); }
  pollCollaborationList(includeArchived:boolean,version?:string){return this.request<{unchanged:true}|{version:string;collaborations:any[];assists:any[]}>("poll_collaboration_list",{includeArchived,version});}
  collaborationListVersion(includeArchived:boolean){return this.request<string>("collaboration_list_version",{includeArchived});}
  listAssistIndex(includeArchived:boolean){return this.request<any[]>("list_assist_index",{includeArchived});}
  listCollaborationSessions(includeArchived = false, options:{summary?:boolean;excludeAssist?:boolean}={}) { return this.request<any[]>("list_collaboration_sessions", { includeArchived, excludeAssist:options.excludeAssist===true, summary:options.summary===true }); }
  listCollaborationSessionsByWorkChainIds(chainIds:string[],includeArchived=false) { return this.request<any[]>("list_collaboration_sessions_by_work_chain_ids",{chainIds:chainIds.slice(0,200),includeArchived}); }
  deleteCollaborationSession(id: string) { return this.request<{deleted:boolean;artifactPaths:string[]}>("delete_collaboration_session", { id }); }
  upsertCollaborationParticipant(participant: Record<string,unknown>) { return this.request<any>("upsert_collaboration_participant", { participant }); }
  listCollaborationParticipants(collaborationSessionId: string) { return this.request<any[]>("list_collaboration_participants", { collaborationSessionId }); }
  upsertCollaborationRun(run: Record<string,unknown>) { return this.request<any>("upsert_collaboration_run", { run:sanitizeSensitiveObject(run,{preserveSourceIdentifiers:true}) }); }
  createCollaborationRun(run: Record<string,unknown>) { return this.request<any>("create_collaboration_run", { run:sanitizeSensitiveObject(run,{preserveSourceIdentifiers:true}) }); }
  getCollaborationRun(id: string) { return this.request<any | null>("get_collaboration_run", { id }); }
  listCollaborationRuns(collaborationSessionId: string) { return this.request<any[]>("list_collaboration_runs", { collaborationSessionId }); }
  insertCollaborationMessage(message: object) { return this.request<any>("insert_collaboration_message", { message }); }
  listCollaborationMessages(collaborationSessionId: string) { return this.request<any[]>("list_collaboration_messages", { collaborationSessionId }); }
  insertRelayArtifact(artifact: Record<string,unknown>) { return this.request<any>("insert_relay_artifact", { artifact }); }
  getRelayArtifact(id: string) { return this.request<any | null>("get_relay_artifact", { id }); }
  updateRelayArtifactStatus(id: string, status: string, deliveredAt?: string | null) { return this.request<any>("update_relay_artifact_status", { id, status, deliveredAt }); }
  upsertCollaborationAvatarState(state: object) { return this.request<any>("upsert_collaboration_avatar_state", { state }); }
  listCollaborationAvatarStates(collaborationSessionId: string) { return this.request<any[]>("list_collaboration_avatar_states", { collaborationSessionId }); }
  acquireCollaborationLease(lease: Record<string,unknown>) { return this.request<any>("acquire_collaboration_lease", { lease }); }
  heartbeatCollaborationLease(params: Record<string,unknown>) { return this.request<boolean>("heartbeat_collaboration_lease", params); }
  releaseCollaborationLeases(params: Record<string,unknown>) { return this.request<number>("release_collaboration_leases", params); }
  listCollaborationLeases(workspaceId?: string) { return this.request<any[]>("list_collaboration_leases", { workspaceId }); }
  backfillLocalAssignments(params: Record<string,unknown>) { return this.request<Record<string,number>>("backfill_local_assignments", params); }
  listUnassignedLocations() { return this.request<Array<{projectId:string|null;cwd:string|null}>>("list_unassigned_locations"); }
  backfillLocalLocations(params: Record<string,unknown>) { return this.request<Record<string,number>>("backfill_local_locations", params); }

  async close() {
    if(this.closing)return this.closing;
    this.closing=(async()=>{
      this.closed=true;this.available=false;
      if(this.retryTimer){clearTimeout(this.retryTimer);this.retryTimer=null;}
      this.clearHangTimer();
      if(this.child.exitCode!==null)return;
      this.child.stdin.end();
      await Promise.race([new Promise<void>(resolve=>this.child.once("exit",()=>resolve())),new Promise<void>(resolve=>{const timer=setTimeout(()=>{this.child.kill("SIGTERM");resolve();},2000);timer.unref?.();})]);
    })();
    return this.closing;
  }
}
