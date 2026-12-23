import { afterEach,describe,expect,it,vi } from "vitest";
import { TASK_STREAM_LINGER_MS,TASK_STREAM_STABLE_MS,resetTaskStreamsForTests,subscribeTaskStream,taskStreamCountForTests,taskStreamRetryDelay } from "../../src/web/task-stream.js";

import { createStreamEndCheck } from "../../src/server/stream-events.js";

class FakeEventSource{
  static instances:FakeEventSource[]=[];
  listeners=new Map<string,Array<(event:any)=>void>>();
  closed=false;
  onerror:((event:any)=>void)|null=null;
  constructor(readonly url:string){FakeEventSource.instances.push(this);}
  addEventListener(type:string,listener:(event:any)=>void){this.listeners.set(type,[...(this.listeners.get(type)??[]),listener]);}
  emit(type:string,data?:unknown){const event=data===undefined?{}:{data:JSON.stringify(data)};for(const listener of this.listeners.get(type)??[])listener(event);if(type==="error")this.onerror?.(event);}
  close(){this.closed=true;}
}

describe("shared task stream broker",()=>{
  afterEach(()=>{resetTaskStreamsForTests();FakeEventSource.instances=[];vi.useRealTimers();vi.unstubAllGlobals();});

  it.each(["completed","failed","stopped"])("ends an empty tail for %s after checking the current row",async status=>{
    vi.useFakeTimers();
    const finish=vi.fn(),read=vi.fn().mockResolvedValue(status);
    const check=createStreamEndCheck(status,read,finish);
    check.poll();expect(read).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);await check.poll();expect(finish).toHaveBeenCalledOnce();
  });

  it("keeps a resumed task open across stale terminals and throttles idle lookups",async()=>{
    vi.useFakeTimers();
    const finish=vi.fn(),read=vi.fn().mockResolvedValue("running");
    const check=createStreamEndCheck("completed",read,finish);
    check.terminal();vi.advanceTimersByTime(2000);await check.poll();
    vi.advanceTimersByTime(250);await check.poll();expect(read).toHaveBeenCalledOnce();
    read.mockResolvedValue("completed");vi.advanceTimersByTime(5000);await check.poll();
    expect(finish).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);await check.poll();expect(finish).toHaveBeenCalledOnce();
  });

  it("uses one EventSource for multiple subscribers and closes soon after the last one left",()=>{
    vi.useFakeTimers();    vi.stubGlobal("EventSource",FakeEventSource);
    const first:any[]=[],second:any[]=[];
    const stopFirst=subscribeTaskStream({provider:"codex",taskId:"task-1",onEvent:event=>first.push(event)});
    const stopSecond=subscribeTaskStream({provider:"codex",taskId:"task-1",onEvent:event=>second.push(event)});
    expect(FakeEventSource.instances).toHaveLength(1);
    FakeEventSource.instances[0].emit("agent-event",{type:"message_completed",content:"한 번",sequence:1,eventId:"event:1"});
    expect(first).toHaveLength(1);expect(second).toHaveLength(1);
    stopFirst();expect(FakeEventSource.instances[0].closed).toBe(false);
    stopSecond();vi.advanceTimersByTime(TASK_STREAM_LINGER_MS);expect(FakeEventSource.instances[0].closed).toBe(true);expect(taskStreamCountForTests()).toBe(0);
  });

  it("delivers trailing events and ends retries for just the completed task",()=>{
    vi.useFakeTimers();vi.stubGlobal("EventSource",FakeEventSource);
    const onEvent=vi.fn();
    const onStatus=vi.fn();
    subscribeTaskStream({provider:"codex",taskId:"finished",onEvent,onStatus});
    const source=FakeEventSource.instances[0];
    source.emit("agent-event",{sequence:1,terminal:true});
    source.emit("agent-event",{sequence:2});
    source.emit("stream-end");source.emit("error");vi.advanceTimersByTime(30000);
    expect(onStatus).toHaveBeenLastCalledWith("ended");
    expect(onEvent).toHaveBeenCalledTimes(2);expect(source.closed).toBe(true);
    expect(FakeEventSource.instances).toHaveLength(1);
    subscribeTaskStream({provider:"codex",taskId:"next",onEvent});
    expect(FakeEventSource.instances[1].url).toContain("/next/");
  });

  it("reconnects with exponential backoff and the broker-owned cursor",()=>{
    vi.useFakeTimers();vi.stubGlobal("EventSource",FakeEventSource);
    const stop=subscribeTaskStream({provider:"claude",taskId:"task-2",after:3,onEvent:()=>{}});
    FakeEventSource.instances[0].emit("agent-event",{type:"tool_completed",content:"done",terminal:true,sequence:4,eventId:"event:4"});
    FakeEventSource.instances[0].emit("error");
    expect(FakeEventSource.instances).toHaveLength(1);
    vi.advanceTimersByTime(taskStreamRetryDelay(0));
    expect(FakeEventSource.instances).toHaveLength(2);
    expect(FakeEventSource.instances[1].url).toContain("after=4");
    stop();
  });

  it("starts status-only subscribers at the live tail without replaying history",()=>{
    vi.stubGlobal("EventSource",FakeEventSource);
    const stop=subscribeTaskStream({provider:"codex",taskId:"task-tail",replay:false,onEvent:()=>{}});
    expect(FakeEventSource.instances[0].url).toContain("tail=1");
    stop();
  });

  it("does not rewind a shared source for a late tail-only subscriber",()=>{
    vi.stubGlobal("EventSource",FakeEventSource);
    const first=subscribeTaskStream({provider:"codex",taskId:"task-live",after:5,onEvent:()=>{}});
    FakeEventSource.instances[0].emit("agent-event",{type:"message_delta",content:"live",sequence:6,eventId:"event:6"});
    const tail=subscribeTaskStream({provider:"codex",taskId:"task-live",replay:false,onEvent:()=>{}});
    expect(FakeEventSource.instances).toHaveLength(1);
    expect(FakeEventSource.instances[0].closed).toBe(false);
    first();tail();
  });

  it("switches a tail-only source to replay when a detail subscriber joins",()=>{
    vi.stubGlobal("EventSource",FakeEventSource);
    const tail=subscribeTaskStream({provider:"codex",taskId:"task-switch",replay:false,onEvent:()=>{}});
    FakeEventSource.instances[0].emit("stream-end");
    const detail=subscribeTaskStream({provider:"codex",taskId:"task-switch",after:0,onEvent:()=>{}});
    expect(FakeEventSource.instances).toHaveLength(2);
    expect(FakeEventSource.instances[0].closed).toBe(true);
    expect(FakeEventSource.instances[1].url).toContain("after=0");
    tail();detail();
  });

  it("rewinds the shared source when a late detail subscriber cannot replay an avatar cursor",()=>{
    vi.useFakeTimers();vi.stubGlobal("EventSource",FakeEventSource);
    const stopInitial=subscribeTaskStream({provider:"codex",taskId:"task-shared",onEvent:()=>{}});
    FakeEventSource.instances[0].emit("agent-event",{type:"message_delta",content:"먼저 소비됨",sequence:7,eventId:"event:7"});
    stopInitial();vi.advanceTimersByTime(TASK_STREAM_LINGER_MS);

    const avatarEvents:any[]=[];
    const stopAvatar=subscribeTaskStream({provider:"codex",taskId:"task-shared",after:7,onEvent:event=>avatarEvents.push(event)});
    FakeEventSource.instances[1].emit("agent-event",{type:"message_delta",content:"서버 재전송",sequence:7,eventId:"event:7"});
    expect(avatarEvents).toHaveLength(0);

    const detailEvents:any[]=[];
    const stopDetail=subscribeTaskStream({provider:"codex",taskId:"task-shared",after:0,onEvent:event=>detailEvents.push(event)});
    expect(FakeEventSource.instances).toHaveLength(3);
    expect(FakeEventSource.instances[1].closed).toBe(true);
    expect(FakeEventSource.instances[2].url).toContain("after=0");

    FakeEventSource.instances[2].emit("agent-event",{type:"message_delta",content:"상세 화면 복구",sequence:7,eventId:"event:7"});
    expect(avatarEvents).toHaveLength(0);
    expect(detailEvents).toEqual([expect.objectContaining({content:"상세 화면 복구",sequence:7})]);
    stopAvatar();stopDetail();
  });

  it("leaves HTTP/1 connections for input and prioritizes detail over avatars and list cards",()=>{
    vi.stubGlobal("EventSource",FakeEventSource);
    vi.stubGlobal("performance",{getEntriesByType:()=>[{nextHopProtocol:"http/1.1"}]});
    const open=()=>FakeEventSource.instances.filter(source=>!source.closed).map(source=>source.url);
    const subscribe=(taskId:string,replay=false,onResync?:()=>void)=>subscribeTaskStream({
      provider:"codex",taskId,replay,onEvent:()=>{},onResync
    });
    const cards=Array.from({length:10},(_,index)=>subscribe("card-"+index));
    expect(open()).toHaveLength(1);
    const avatar=subscribe("avatar",false,()=>{});
    expect(open()).toEqual([expect.stringContaining("/avatar/events/stream?tail=1")]);
    const detail=subscribe("detail",true);
    expect(open()).toEqual([expect.stringContaining("/detail/events/stream?after=0")]);
    detail();
    expect(open()).toEqual([expect.stringContaining("/avatar/events/stream?tail=1")]);
    avatar();
    expect(open()).toHaveLength(1);
    cards.forEach(stop=>stop());
    expect(open()).toHaveLength(0);
  });

  it("keeps its connections while the avatar dock alternates between running tasks",()=>{
    vi.useFakeTimers();vi.stubGlobal("EventSource",FakeEventSource);
    let stop=()=>{};
    for(let turn=0;turn<20;turn++){stop();stop=subscribeTaskStream({provider:"claude",taskId:turn%2?"b":"a",replay:false,onEvent:()=>{}});vi.advanceTimersByTime(3_000);}
    expect(FakeEventSource.instances).toHaveLength(2);
    stop();vi.advanceTimersByTime(TASK_STREAM_LINGER_MS);
    expect(FakeEventSource.instances.every(source=>source.closed)).toBe(true);expect(taskStreamCountForTests()).toBe(0);
  });

  it("lets a detail view join a tail that starts where its history ends",()=>{
    vi.stubGlobal("EventSource",FakeEventSource);
    subscribeTaskStream({provider:"claude",taskId:"t",replay:false,onEvent:()=>{}});
    FakeEventSource.instances[0].emit("position",{latestSequence:40});
    const seen:any[]=[];subscribeTaskStream({provider:"claude",taskId:"t",after:40,onEvent:event=>seen.push(event.sequence)});
    FakeEventSource.instances[0].emit("agent-event",{type:"message_delta",content:"",sequence:41});
    expect(FakeEventSource.instances).toHaveLength(1);expect(seen).toEqual([41]);
    // History that ends earlier has a gap only a replay can fill.
    subscribeTaskStream({provider:"claude",taskId:"t",after:30,onEvent:()=>{}});
    expect(FakeEventSource.instances).toHaveLength(2);expect(FakeEventSource.instances[1].url).toContain("after=30");
  });

  it("backs off further when connections open and drop at once, and starts over after a stable one",()=>{
    vi.useFakeTimers();vi.stubGlobal("EventSource",FakeEventSource);
    subscribeTaskStream({provider:"claude",taskId:"t",onEvent:()=>{}});
    for(let second=0;second<60;second++){const source=FakeEventSource.instances.at(-1)!;if(!source.closed){source.emit("open");source.emit("error");}vi.advanceTimersByTime(1_000);}
    expect(FakeEventSource.instances.length).toBeLessThanOrEqual(7);
    vi.advanceTimersByTime(30_000);const stable=FakeEventSource.instances.at(-1)!,count=FakeEventSource.instances.length;
    stable.emit("open");vi.advanceTimersByTime(TASK_STREAM_STABLE_MS);stable.emit("error");vi.advanceTimersByTime(1_000);
    expect(FakeEventSource.instances).toHaveLength(count+1);
  });

  it("does not swap equal streams when one of them reconnects",()=>{
    vi.useFakeTimers();vi.stubGlobal("EventSource",FakeEventSource);
    vi.stubGlobal("performance",{getEntriesByType:()=>[{nextHopProtocol:"http/1.1"}]});
    for(const taskId of ["a","b"])subscribeTaskStream({provider:"claude",taskId,replay:false,onEvent:()=>{}});
    FakeEventSource.instances[0].emit("error");vi.advanceTimersByTime(60_000);
    expect(FakeEventSource.instances).toHaveLength(2);expect(FakeEventSource.instances[1].closed).toBe(false);
  });

  it("does not skip another subscriber's pending events when joining from a newer snapshot",()=>{
    vi.stubGlobal("EventSource",FakeEventSource);
    const onEvent=vi.fn(),second=vi.fn();
    subscribeTaskStream({provider:"codex",taskId:"running",after:3,onEvent});
    subscribeTaskStream({provider:"codex",taskId:"running",after:7,onEvent:second});
    FakeEventSource.instances[0].emit("agent-event",{type:"message_delta",content:"a",sequence:4});
    expect(onEvent).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
  });
});
