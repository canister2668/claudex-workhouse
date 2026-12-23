import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe,expect,it,vi } from "vitest";
import { DeckDatabase,databaseWorkerLaunch,runWithDatabaseRequestTrace,type DatabaseRequestTrace } from "../../src/server/db/client.js";

describe("DeckDatabase request isolation",()=>{
  const worker=path.resolve("tests/fixtures/fake-sqlite-worker.py");
  async function waitForRecovery(db:DeckDatabase){for(let attempt=0;attempt<100;attempt++){if(db.diagnostics().available&&!db.diagnostics().recovering)return;await new Promise(resolve=>setTimeout(resolve,10));}throw new Error("database worker did not recover");}

  it("selects Python on Linux and the bundled Node worker on Windows",()=>{
    expect(databaseWorkerLaunch("/srv/app/sqlite-worker.py","/srv/data/deck.sqlite",{platform:"linux"})).toEqual({command:"python3",args:["/srv/app/sqlite-worker.py","/srv/data/deck.sqlite"],kind:"python"});
    expect(databaseWorkerLaunch("C:\\Workhouse\\app\\sqlite-worker.py","C:\\Data\\deck.sqlite",{platform:"win32",nodeBinary:"C:\\Workhouse\\node.exe",nodeWorkerPath:"C:\\Workhouse\\app\\sqlite-worker.mjs"})).toEqual({command:"C:\\Workhouse\\node.exe",args:["C:\\Workhouse\\app\\sqlite-worker.mjs","C:\\Data\\deck.sqlite"],kind:"node"});
  });

  it("takes the Python interpreter from the caller, then PYTHON_BIN, then PATH",()=>{
    const launch=()=>databaseWorkerLaunch("/srv/app/sqlite-worker.py","/srv/data/deck.sqlite",{platform:"linux"});
    const previous=process.env.PYTHON_BIN;
    try{
      delete process.env.PYTHON_BIN;
      expect(launch().command).toBe("python3");
      process.env.PYTHON_BIN="/opt/python/bin/python3.12";
      expect(launch().command).toBe("/opt/python/bin/python3.12");
      expect(databaseWorkerLaunch("/srv/app/sqlite-worker.py","/srv/data/deck.sqlite",{platform:"linux",pythonBinary:"/usr/local/bin/python3"}).command).toBe("/usr/local/bin/python3");
    }finally{
      if(previous===undefined)delete process.env.PYTHON_BIN;else process.env.PYTHON_BIN=previous;
    }
  });

  it("lets only the caller widen the startup ping watchdog",async()=>{
    const db=Object.create(DeckDatabase.prototype) as DeckDatabase;
    const request=vi.fn().mockResolvedValue({journalMode:"wal",synchronous:2,walAutocheckpoint:1000});
    Object.defineProperty(db,"request",{value:request});
    await db.ping(60_000);
    expect(request).toHaveBeenCalledWith("ping",{},60_000);
  });

  it("times out an unresponsive request, clears the queue, and replaces the worker",async()=>{
    const db=new DeckDatabase(worker,"/tmp/fake.sqlite",{defaultTimeoutMs:3000,maxPending:4,hangTimeoutMs:60});
    await db.request("ready");
    await expect(db.request("hang",{},30)).rejects.toMatchObject({name:"DatabaseRequestError",kind:"timeout",code:"database_busy",statusCode:503});
    for(let attempt=0;attempt<200&&db.diagnostics().restartCount<1;attempt++)await new Promise(resolve=>setTimeout(resolve,10));
    await waitForRecovery(db);
    expect(db.diagnostics()).toMatchObject({available:true,recovering:false,restartCount:1,queueDepth:0,waitingDepth:0,currentOperation:null});
    await expect(db.request<{operation:string}>("after",{},1000)).resolves.toEqual({operation:"after"});
    await db.close();
  });

  it("fails a slow request back to its caller but keeps the worker and the queue behind it",async()=>{
    const onSlowOperation=vi.fn();
    const db=new DeckDatabase(worker,"/tmp/fake.sqlite",{defaultTimeoutMs:3000,maxPending:4,slowOperationMs:100,onSlowOperation});
    await db.request("ready");
    const delayed=db.request("delayed",{seconds:0.2},20);
    const queued=db.request<{operation:string}>("after",{},1000);
    await expect(delayed).rejects.toMatchObject({kind:"timeout"});
    expect(db.diagnostics()).toMatchObject({available:true,restartCount:0,currentOperation:"delayed"});
    await expect(queued).resolves.toEqual({operation:"after"});
    const reports=onSlowOperation.mock.calls.filter(([event])=>event.operation==="delayed");
    expect(reports).toHaveLength(1);
    expect(reports[0][0].roundTripMs).toBeGreaterThanOrEqual(190);
    expect(db.diagnostics()).toMatchObject({available:true,restartCount:0,queueDepth:0,currentOperation:null});
    await db.close();
  });

  it("restarts the worker only when an abandoned operation passes the hang watchdog",async()=>{
    const db=new DeckDatabase(worker,"/tmp/fake.sqlite",{defaultTimeoutMs:3000,maxPending:4,hangTimeoutMs:150});
    await db.request("ready");
    const hung=db.request("hang",{},20);
    const queued=db.request("after",{},1000);
    await expect(hung).rejects.toMatchObject({kind:"timeout"});
    expect(db.diagnostics().restartCount).toBe(0);
    await expect(queued).rejects.toMatchObject({kind:"worker_unavailable"});
    expect(db.diagnostics().lastRestartReason).toContain("hang watchdog");
    await waitForRecovery(db);
    await expect(db.request<{operation:string}>("after",{},1000)).resolves.toEqual({operation:"after"});
    await db.close();
  });

  it("logs the stuck operation, process state and worker stack before replacing a hung worker",async()=>{
    const diagnostics:any[]=[];
    const db=new DeckDatabase(path.resolve("tests/fixtures/hang-dump-sqlite-worker.py"),"/tmp/fake.sqlite",{defaultTimeoutMs:3000,maxPending:4,hangTimeoutMs:150,label:"primary",onWorkerDiagnostic:event=>diagnostics.push(event)});
    await db.request("ready");
    await expect(db.request("hang",{},20)).rejects.toMatchObject({kind:"timeout"});
    for(let attempt=0;attempt<300&&!diagnostics.length;attempt++)await new Promise(resolve=>setTimeout(resolve,10));
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({label:"primary",kind:"python",operation:"hang",queued:0});
    expect(diagnostics[0].reason).toContain("hang watchdog");
    expect(diagnostics[0].operationAgeMs).toBeGreaterThanOrEqual(140);
    expect(diagnostics[0].workerStderr).toContain("stuck_in_hang_operation");
    if(process.platform==="linux")expect(diagnostics[0].processState).toMatch(/^[RSD]$/);
    await waitForRecovery(db);
    await expect(db.request<{operation:string}>("after",{},1000)).resolves.toEqual({operation:"after"});
    await db.close();
  });

  // A helper keeps the old worker's stdout open, so its last output always
  // arrives after the replacement worker has started.
  async function lateOutput(helper:string,during:(db:DeckDatabase)=>Promise<void>){
    const directory=fs.mkdtempSync(path.join(os.tmpdir(),"claudex-workhouse-late-worker-")),script=path.join(directory,"worker.py");
    fs.writeFileSync(script,`import json,subprocess,sys,time
for line in sys.stdin:
    request=json.loads(line)
    if request["op"]=="hang":
        subprocess.Popen([sys.executable,"-c",${JSON.stringify(helper)}],stdin=subprocess.DEVNULL)
        time.sleep(60)
    if request["op"]=="slow": time.sleep(1.2)
    print(json.dumps({"id":request["id"],"ok":True,"result":{"operation":request["op"]}}),flush=True)
`);
    const db=new DeckDatabase(script,path.join(directory,"fake.sqlite"),{defaultTimeoutMs:5000,hangTimeoutMs:60});
    try{
      await db.request("ready");
      await expect(db.request("hang",{},30)).rejects.toMatchObject({kind:"timeout"});
      for(let attempt=0;attempt<200&&db.diagnostics().restartCount<1;attempt++)await new Promise(resolve=>setTimeout(resolve,10));
      await waitForRecovery(db);
      await during(db);
      expect(db.diagnostics()).toMatchObject({available:true,restartCount:1});
    }finally{await db.close();fs.rmSync(directory,{recursive:true,force:true});}
  }

  it("ignores a replaced worker's half-written response",async()=>{
    await lateOutput(`import sys,time;sys.stdout.write('{"id":2,"ok":tr');sys.stdout.flush();time.sleep(1)`,async db=>{
      await expect(db.request("slow")).resolves.toEqual({operation:"slow"});
    });
  });

  it("does not take a replaced worker's late response for the new worker's answer",async()=>{
    await lateOutput(`import time;time.sleep(.8);print('{"id":3,"ok":true,"result":"stale"}',flush=True)`,async db=>{
      await expect(db.request("slow")).resolves.toEqual({operation:"slow"});
    });
  });

  it("starts the watchdog when queued work begins executing",async()=>{
    const db=new DeckDatabase(worker,"/tmp/fake.sqlite",{defaultTimeoutMs:3000,maxPending:4});
    await db.request("ready");
    const first=db.request("delayed",{seconds:0.08},500);
    const queued=db.request<{operation:string}>("after",{},30);
    expect(db.diagnostics()).toMatchObject({queueDepth:2,waitingDepth:1,currentOperation:"delayed"});
    await first;
    await expect(queued).resolves.toEqual({operation:"after"});
    expect(db.diagnostics()).toMatchObject({queueDepth:0,waitingDepth:0,restartCount:0});
    await db.close();
  });

  it("rejects queue overflow separately from timeout",async()=>{
    const db=new DeckDatabase(worker,"/tmp/fake.sqlite",{defaultTimeoutMs:3000,maxPending:1});
    await db.request("ready");
    const first=db.request("delayed",{seconds:0.08});
    await expect(db.request("overflow")).rejects.toMatchObject({name:"DatabaseRequestError",kind:"overload",code:"database_busy"});
    expect(db.diagnostics()).toMatchObject({queueDepth:1,currentOperation:"delayed",maxPending:1});
    await first;
    await db.close();
  });

  it("reports background worker occupancy separately from the next caller's queue wait",async()=>{
    const onSlowOperation=vi.fn(),trace:DatabaseRequestTrace={operations:[],totalMs:0};
    const db=new DeckDatabase(worker,"/tmp/fake.sqlite",{slowOperationMs:25,label:"history",onSlowOperation});
    try{
      const background=db.request("delayed",{seconds:0.08});
      const queued=runWithDatabaseRequestTrace(trace,()=>db.request("after"));
      await Promise.all([background,queued]);
      expect(onSlowOperation.mock.calls[0][0]).toEqual({label:"history",operation:"delayed",queueDepth:0,queueWaitMs:expect.any(Number),roundTripMs:expect.any(Number),responseBytes:expect.any(Number),workerMs:undefined});
      const metric=trace.operations[0];
      expect(metric.queueDepthAtEnqueue).toBe(1);
      expect(metric.queueWaitMs).toBeGreaterThanOrEqual(70);
      expect(metric.elapsedMs).toBe(metric.queueWaitMs!+metric.roundTripMs!);
    }finally{await db.close();}
  });

  it("records database operation names and elapsed time in the request trace",async()=>{
    const db=new DeckDatabase(worker,"/tmp/fake.sqlite",{defaultTimeoutMs:3000,maxPending:4}),trace:DatabaseRequestTrace={operations:[],totalMs:0};
    await runWithDatabaseRequestTrace(trace,()=>db.request("delayed",{seconds:0.02}));
    expect(trace.operations).toEqual([expect.objectContaining({operation:"delayed",outcome:"ok",elapsedMs:expect.any(Number)})]);
    expect(trace.totalMs).toBeGreaterThanOrEqual(10);
    await db.close();
  });

  it("reports a worker that exits as unavailable",async()=>{
    const db=new DeckDatabase(path.resolve("tests/fixtures/exiting-sqlite-worker.py"),"/tmp/fake.sqlite",{defaultTimeoutMs:3000});
    await expect(db.request("ping")).rejects.toMatchObject({name:"DatabaseRequestError",kind:"worker_unavailable",code:"database_busy",statusCode:503});
    for(let attempt=0;attempt<800&&(db.diagnostics().available||db.diagnostics().recovering||db.diagnostics().restartCount<4);attempt++)await new Promise(resolve=>setTimeout(resolve,10));
    expect(db.diagnostics()).toMatchObject({available:false,recovering:false,restartCount:4,consecutiveRestarts:4,nextRetryAt:expect.any(String)});
    await db.close();
  });

  it("bounds restart attempts for a failing Node worker without falling back to Python",async()=>{
    const nodeWorker=path.resolve("tests/fixtures/exiting-sqlite-worker.mjs");
    const db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),"/tmp/fake-node.sqlite",{platform:"win32",nodeBinary:process.execPath,nodeWorkerPath:nodeWorker,defaultTimeoutMs:3000});
    await expect(db.request("ping")).rejects.toMatchObject({name:"DatabaseRequestError",kind:"worker_unavailable",code:"database_busy",statusCode:503});
    for(let attempt=0;attempt<800&&(db.diagnostics().available||db.diagnostics().recovering||db.diagnostics().restartCount<4);attempt++)await new Promise(resolve=>setTimeout(resolve,10));
    expect(db.diagnostics()).toMatchObject({available:false,recovering:false,restartCount:4,consecutiveRestarts:4,nextRetryAt:expect.any(String)});
    await db.close();
  });

  it("keeps retrying on a backoff after the immediate restarts fail, and recovers",async()=>{
    const fs=await import("node:fs"),os=await import("node:os");
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),"db-flaky-")),dbPath=path.join(dir,"deck.sqlite"),events:Array<{reason:string;nextRetryAt:string|null;workerStderr:string|null}>=[];
    const db=new DeckDatabase(path.resolve("tests/fixtures/flaky-sqlite-worker.py"),dbPath,{defaultTimeoutMs:3000,recoveryBackoffMs:[40],onRecoveryEvent:event=>events.push(event)});
    try{
      for(let attempt=0;attempt<300&&db.diagnostics().restartCount<5;attempt++)await new Promise(resolve=>setTimeout(resolve,10));
      expect(db.diagnostics().restartCount).toBeGreaterThanOrEqual(5);
      expect(events.some(event=>event.nextRetryAt!==null)).toBe(true);
      expect(events.some(event=>event.workerStderr?.includes("database is locked"))).toBe(true);
      fs.writeFileSync(`${dbPath}.ready`,"");
      let result:unknown=null;
      for(let attempt=0;attempt<300&&!result;attempt++){result=await db.request("ping",{},500).catch(()=>null);if(!result)await new Promise(resolve=>setTimeout(resolve,10));}
      expect(result).toMatchObject({operation:"ping"});
      expect(db.diagnostics()).toMatchObject({available:true,consecutiveRestarts:0,nextRetryAt:null});
    }finally{await db.close();fs.rmSync(dir,{recursive:true,force:true});}
  });

  it("does not start a replacement worker while the previous one is still alive",async()=>{
    const fs=await import("node:fs"),os=await import("node:os");
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),"db-stubborn-")),dbPath=path.join(dir,"deck.sqlite");
    // No SIGUSR1 stack dump here: the fixture has no handler, so it would die on it
    // and the test could not observe a worker that outlives SIGTERM.
    const db=new DeckDatabase(path.resolve("tests/fixtures/stubborn-sqlite-worker.py"),dbPath,{defaultTimeoutMs:3000,hangTimeoutMs:60,hangDumpWaitMs:0});
    try{
      const first=await db.request<{pid:number}>("ready");
      await expect(db.request("hang",{},30)).rejects.toMatchObject({kind:"timeout"});
      // SIGTERM is ignored; SIGKILL follows after 1s. Until then no second worker may exist.
      await new Promise(resolve=>setTimeout(resolve,600));
      expect(fs.readFileSync(`${dbPath}.pids`,"utf8").trim().split("\n")).toEqual([String(first.pid)]);
      await waitForRecovery(db);
      const second=await db.request<{pid:number}>("after",{},2000);
      expect(second.pid).not.toBe(first.pid);
      expect(()=>process.kill(first.pid,0)).toThrow();
    }finally{await db.close();fs.rmSync(dir,{recursive:true,force:true});}
  });
});
