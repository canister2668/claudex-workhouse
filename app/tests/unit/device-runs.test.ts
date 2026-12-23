import { describe, expect, it, vi } from "vitest";
import { DeviceRuns, normalizeDeviceRunState, RunError, type DeviceRunDependencies, type DeviceRunState, type StartProbe } from "../../src/server/device-runs.js";
import { SyncStop, type SyncProgress } from "../../src/server/folder-sync.js";

const nas={hostId:"local",workspaceId:"nas"},pc={hostId:"pc",workspaceId:"pcw"};
const lost=(code="WORKER_TIMEOUT")=>Object.assign(new Error("lost"),{code});

function fixture(options:{online?:boolean;wake?:Awaited<ReturnType<DeviceRunDependencies["wake"]>>;sync?:DeviceRunDependencies["sync"];signedIn?:boolean|null;start?:()=>Promise<any>;probe?:()=>StartProbe;commands?:string[];busy?:string[];state?:DeviceRunState;claim?:"claimed"|"gone"|"blocked";cameUp?:()=>{ok:true}|{ok:false;detail:string|null};save?:(state:DeviceRunState)=>void;askFails?:boolean}={}){
  let now=1_000_000,online=options.online??true,saved:DeviceRunState|null=null;
  const calls:string[]=[];
  const deps:DeviceRunDependencies={
    save:async state=>{options.save?.(state);saved=state;},deviceHostId:()=>"pc",online:()=>online,usesWorker:id=>id!=="local",
    ask:async()=>{if(options.askFails)throw lost();calls.push("ask");return{commands:options.commands??["workspace.sync.gone"],providers:null};},
    wake:async()=>{calls.push("wake");const result=options.wake??{ok:true as const};if(result.ok)online=true;return result;},
    signedIn:async()=>options.signedIn??null,sync:async(run,watch)=>{calls.push("sync");return options.sync?options.sync(run,watch):{to:run.to,copied:0,excluded:[]};},busy:async place=>Boolean(options.busy?.includes(place.workspaceId)),
    start:vi.fn(async(run,adopt)=>{calls.push(adopt===undefined?"start":"adopt");if(adopt===undefined&&options.start)return options.start();return{taskId:`t-${run.nativeId}`,truncated:false};}),
    probe:async()=>{calls.push("probe");return options.probe?.()??{state:"absent"};},
    cameUp:async()=>options.cameUp?.()??{ok:true},claimMessage:async()=>options.claim??"claimed",returnMessage:async()=>{calls.push("returned");},
    finished:async()=>{calls.push("finished");},stay:async()=>{calls.push("stay");return"here";},cancelled:async()=>{calls.push("cancelled");},changed:()=>{},
    now:()=>now,wait:async ms=>{now+=ms;await new Promise(resolve=>setImmediate(resolve));}
  };
  const runs=new DeviceRuns(deps,options.state);
  const base={provider:"claude",title:"t",prompt:"go",body:null,sourceTaskId:"s",threadId:"thread",queueId:null,linkId:"link"};
  return{runs,calls,deps,saved:()=>saved!,setOnline:(value:boolean)=>{online=value;},
    move:async(patch:object={})=>{const run=await runs.create({...base,kind:"move",from:nas,to:pc,...patch});await runs.settled(run.id);return run;},
    create:async()=>{const run=await runs.create({...base,kind:"create",body:{prompt:"go"},from:nas,to:pc,sourceTaskId:null,threadId:null});await runs.settled(run.id);return run;}};
}

describe("starting on the PC",()=>{
  it("wakes the PC, waits for its Worker, and starts there",async()=>{
    const item=fixture({online:false}),run=await item.create();
    expect(run).toMatchObject({state:"done",taskId:`t-${run.nativeId}`,copied:0});expect(item.calls).toEqual(["wake","ask","sync","start","finished"]);
  });
  it("asks when the PC does not wake, and starts nothing on the server by itself",async()=>{
    const item=fixture({online:false,wake:{ok:false,code:"WAKE_FAILED",detail:"wakeNoAnswer"}}),run=await item.create();
    expect(run).toMatchObject({state:"asking",code:"WAKE_FAILED"});expect(item.calls).toEqual(["wake"]);
    await item.runs.answer(run.id,"stay");expect(run).toMatchObject({state:"stayed",taskId:"here"});expect(item.deps.start).not.toHaveBeenCalled();
  });
  it("gives up on a Worker that never answers",async()=>{expect(await fixture({askFails:true}).create()).toMatchObject({state:"asking",code:"WORKER_OFFLINE"});});
  it("stops at files that changed on both sides, busy folders, a missing sign-in, or an old Worker, and starts nothing",async()=>{
    for(const [options,code] of [
      [{sync:async()=>{throw new SyncStop("CONFLICT",["a.txt"]);}},"CONFLICT"],[{sync:async()=>{throw new RunError("SPACE_TAKEN");}},"SPACE_TAKEN"],[{busy:["nas"]},"SOURCE_BUSY"],[{busy:["pcw"]},"TARGET_BUSY"],
      [{signedIn:false},"PROVIDER_SIGNED_OUT"],[{commands:["workspace.transfer.apply"]},"WORKER_OUTDATED"]
    ] as const){const item=fixture(options as any),run=await item.create();expect(run).toMatchObject({state:"asking",code});expect(item.calls).not.toContain("start");if(code==="CONFLICT")expect(run.files).toEqual(["a.txt"]);}
  });
  it("shows how far the copy is, takes the folder made on the way, and stops copying on cancel",async()=>{
    const at=(files:number):SyncProgress=>({phase:"copying",files,totalFiles:10,bytes:files,totalBytes:10,to:"device"});let seen:unknown;
    const item=fixture({sync:async(run,watch)=>{watch.progress(at(3));seen={step:run.step,progress:run.progress};return{to:{hostId:"pc",workspaceId:"made"},copied:10,excluded:[".env"]};}}),run=await item.create();
    expect(seen).toEqual({step:"copying",progress:at(3)});expect(run).toMatchObject({state:"done",to:{workspaceId:"made"},copied:10,excluded:[".env"],progress:null});
    const slow=fixture({sync:(_run,watch)=>new Promise((_,reject)=>watch.signal.addEventListener("abort",()=>reject(new SyncStop("CANCELLED"))))});
    const second=await slow.runs.create({kind:"create",provider:"claude",title:"t",prompt:"go",body:{},from:nas,to:pc,sourceTaskId:null,threadId:null,queueId:null,linkId:"link"});
    await vi.waitFor(()=>expect(slow.calls).toContain("sync"));expect(slow.runs.moving("link")).toBe(true);await slow.runs.answer(second.id,"cancel");await slow.runs.settled(second.id);expect(second.state).toBe("cancelled");expect(slow.runs.moving("link")).toBe(false);
  });
  it("can be cancelled while the PC wakes up",async()=>{
    const item=fixture({online:false});item.deps.wake=()=>new Promise(()=>{});
    const run=await item.runs.create({kind:"create",provider:"claude",title:"t",prompt:"go",body:{},from:nas,to:pc,sourceTaskId:null,threadId:null,queueId:null,linkId:"link"});
    await item.runs.answer(run.id,"cancel");await item.runs.settled(run.id);expect(run.state).toBe("cancelled");expect(item.calls).toEqual(["cancelled"]);
  });
});

describe("moving a session",()=>{
  it("holds the session until the move is over and then points to the new one",async()=>{
    let held=false;const item=fixture({sync:async run=>({to:run.to,copied:1,excluded:[".env"]}),start:async()=>{held=item.runs.holds("claude","thread")&&item.runs.active()===1;return{taskId:"new",truncated:true};}});
    await item.runs.reserve("claude","thread",pc);const run=await item.move();
    expect(held).toBe(true);expect(run).toMatchObject({state:"done",copied:1,excluded:[".env"],truncated:true});
    expect(item.runs.holds("claude","thread")).toBe(false);expect(item.runs.movedTo("claude","thread")).toBe("new");expect(item.runs.next("claude","thread")).toBeNull();expect(item.runs.active()).toBe(0);
    // One write closes the old side and opens the new one.
    expect(item.saved().runs[0]!.state).toBe("done");expect(item.saved().moves[0]).toMatchObject({toTaskId:"new"});
  });
  it("keeps the session where it was when the start fails",async()=>{
    const item=fixture({start:async()=>{throw new Error("no login");}}),run=await item.move({queueId:"q"});
    expect(run).toMatchObject({state:"asking",code:"START_FAILED",detail:"no login"});
    expect(item.calls).toEqual(["ask","sync","start","probe","returned"]);expect(item.runs.movedTo("claude","thread")).toBeNull();expect(item.runs.holds("claude","thread")).toBe(true);
    await item.runs.answer(run.id,"cancel");expect(item.runs.holds("claude","thread")).toBe(false);
  });
  it("drops the move when its queued message was removed",async()=>{
    const item=fixture({claim:"gone"}),run=await item.move({queueId:"q"});expect(run.state).toBe("cancelled");expect(item.calls).not.toContain("start");
  });
  it("keeps the old session when the new one dies at its start",async()=>{
    let up=false;const item=fixture({cameUp:()=>up?{ok:true}:{ok:false,detail:"sign in again"}}),run=await item.move();
    expect(run).toMatchObject({state:"asking",code:"START_FAILED",detail:"sign in again",taskId:null});
    expect(item.runs.movedTo("claude","thread")).toBeNull();
    up=true;await item.runs.answer(run.id,"retry");await item.runs.settled(run.id);expect(run.state).toBe("done");
  });
  it("asks when an earlier message is still open",async()=>{
    const item=fixture({claim:"blocked"}),run=await item.move({queueId:"q"});expect(run).toMatchObject({state:"asking",code:"MESSAGE_BLOCKED"});expect(item.runs.holds("claude","thread")).toBe(true);
  });
  it("sets the queued message aside before the session is free again",async()=>{
    const item=fixture({busy:["pcw"]}),run=await item.move({queueId:"q"});let held=false;item.deps.cancelled=async()=>{held=item.runs.holds("claude","thread");};
    await item.runs.answer(run.id,"cancel");expect(held).toBe(true);expect(item.runs.holds("claude","thread")).toBe(false);
  });
  it("refuses a second move of the same session",async()=>{
    const item=fixture({busy:["nas"]});await item.move();await expect(item.runs.create({kind:"move",provider:"claude",title:"t",prompt:"x",body:null,from:nas,to:pc,sourceTaskId:"s",threadId:"thread",queueId:null,linkId:"link"})).rejects.toMatchObject({code:"SESSION_MOVING"});
  });
});

describe("a start whose answer was lost",()=>{
  it("takes over the session that did start, without a second start",async()=>{
    const item=fixture({start:async()=>{throw lost();},probe:()=>({state:"started",value:{status:"running"}})}),run=await item.move();
    expect(run.state).toBe("done");expect(item.calls.filter(call=>call==="start")).toHaveLength(1);expect(item.calls).toContain("adopt");
  });
  it("waits before it believes that nothing started",async()=>{
    const item=fixture({start:async()=>{throw lost();}}),run=await item.move();
    expect(run).toMatchObject({state:"asking",code:"START_FAILED"});expect(item.calls.filter(call=>call==="probe").length).toBeGreaterThan(20);
  });
  it("offers nothing but another look while nobody knows",async()=>{
    let answer:StartProbe={state:"unknown"};const item=fixture({start:async()=>{throw lost("HOST_OFFLINE");},probe:()=>answer}),run=await item.move();
    expect(run).toMatchObject({state:"uncertain",code:"START_UNKNOWN"});expect(item.runs.active()).toBe(1);expect(item.runs.holds("claude","thread")).toBe(true);
    for(const choice of ["stay","cancel"] as const)await expect(item.runs.answer(run.id,choice)).rejects.toMatchObject({code:"DEVICE_RUN_STATE"});
    answer={state:"started",value:{}};await item.runs.answer(run.id,"retry");await item.runs.settled(run.id);expect(run.state).toBe("done");
  });
});

describe("a restart of the server",()=>{
  it("asks after a copy that was cut off, and starts nothing",async()=>{
    let half:DeviceRunState|null=null;const first=fixture({sync:async(run,watch)=>{watch.progress({phase:"copying",files:1,totalFiles:2,bytes:1,totalBytes:2,to:"device"});half=structuredClone({version:1,runs:[run],moves:[],next:{}});return{to:run.to,copied:2,excluded:[]};}});await first.move();
    const item=fixture({state:normalizeDeviceRunState(half)}),run=item.runs.list()[0]!;await item.runs.recover();await item.runs.settled(run.id);
    expect(run).toMatchObject({state:"asking",code:"INTERRUPTED",progress:null});expect(item.calls).toEqual([]);
    await item.runs.answer(run.id,"retry");await item.runs.settled(run.id);expect(run.state).toBe("done");
  });
  it("looks up a start that was already sent",async()=>{
    let sent:DeviceRunState|null=null;const first=fixture({save:state=>{if(state.runs[0]?.startSentAt&&state.runs[0].state==="running")sent=structuredClone(state);}});await first.move();
    const item=fixture({state:normalizeDeviceRunState(sent),probe:()=>({state:"started",value:{}})}),run=item.runs.list()[0]!;await item.runs.recover();await item.runs.settled(run.id);
    expect(run.state).toBe("done");expect(item.calls).toEqual(["probe","adopt","finished"]);
  });
  it("starts nothing when the state cannot be written",async()=>{
    let fail=false;const item=fixture({save:state=>{if(fail||state.runs[0]?.step==="starting"){fail=true;throw new Error("disk");}}});await item.move().catch(()=>{});expect(item.calls).not.toContain("start");
  });
  it("ignores a state it does not know",()=>{expect(normalizeDeviceRunState({version:9,runs:1})).toMatchObject({runs:[],moves:[]});expect(new RunError("NO_DEVICE").code).toBe("NO_DEVICE");});
});
