import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {LIVE_GRACE_MS,LIVE_SILENCE_MS,startLiveUpdates,stopLiveUpdates,watchLive} from "../../src/web/live-updates";
import {followBuilds,stopBuilds} from "../../src/web/builds";
import {resetPollingPause,startPolling} from "../../src/web/polling";

class FakeEventSource{
  static all:FakeEventSource[]=[];
  static get last(){return FakeEventSource.all.at(-1)!;}
  static get open(){return FakeEventSource.all.filter(item=>!item.closed);}
  listeners=new Map<string,Array<(event:any)=>void>>();closed=false;onerror:((event:any)=>void)|null=null;
  constructor(public url:string){FakeEventSource.all.push(this);}
  addEventListener(type:string,listener:(event:any)=>void){this.listeners.set(type,[...(this.listeners.get(type)??[]),listener]);}
  emit(type:string,data:any={}){for(const listener of this.listeners.get(type)??[])listener({data:JSON.stringify(data)});}
  fail(){this.onerror?.({});}
  close(){this.closed=true;}
  watched(){return new URL(this.url,"http://x").searchParams.getAll("watch");}
}
const page=Object.assign(new EventTarget(),{visibilityState:"visible"});
const show=(state:"visible"|"hidden")=>{page.visibilityState=state;page.dispatchEvent(new Event("visibilitychange"));};
const wait=(ms:number)=>vi.advanceTimersByTimeAsync(ms);
const deliver=(topic:string,value:unknown)=>{FakeEventSource.last.emit("open");FakeEventSource.last.emit("hello",{run:"r1"});FakeEventSource.last.emit("state",{topic,value});};
/** The way every live view uses it: a poller that rests while covered. */
function view(topic:string,everyMs=5_000){
  const read=vi.fn(async()=>{}),values:unknown[]=[];
  const live=watchLive(topic,value=>values.push(value),()=>poller.reschedule()),poller=startPolling(read,()=>live.covered()?null:everyMs);
  return{read,values,live,stop(){poller.stop();live.stop();}};
}

beforeEach(()=>{vi.useFakeTimers();FakeEventSource.all=[];page.visibilityState="visible";vi.stubGlobal("EventSource",FakeEventSource);vi.stubGlobal("document",page);vi.stubGlobal("window",new EventTarget());vi.stubGlobal("navigator",{onLine:true});vi.spyOn(Math,"random").mockReturnValue(0);resetPollingPause();});
afterEach(()=>{stopBuilds();stopLiveUpdates();vi.restoreAllMocks();vi.unstubAllGlobals();vi.useRealTimers();});

describe("live updates",()=>{
  it("serves every view of a screen over one connection and silences their polling",async()=>{
    startLiveUpdates(()=>{});const queue=view("queue:claude:t"),input=view("input:claude:t");
    await wait(200);expect(FakeEventSource.open).toHaveLength(1);
    expect(FakeEventSource.last.watched()).toEqual(["queue:claude:t","input:claude:t"]);
    deliver("queue:claude:t",{n:1});queue.read.mockClear();input.read.mockClear();
    await wait(30_000);FakeEventSource.last.emit("alive");await wait(30_000);
    expect(queue.values).toEqual([{n:1}]);expect(queue.read).not.toHaveBeenCalled();
    // Never delivered, so it keeps asking for itself.
    expect(input.read.mock.calls.length).toBeGreaterThanOrEqual(11);
    queue.stop();input.stop();
  });

  it("falls back to polling when the connection is lost, and catches up when it returns",async()=>{
    startLiveUpdates(()=>{});const queue=view("queue:claude:t");await wait(200);deliver("queue:claude:t",{n:1});queue.read.mockClear();
    const drop=async()=>{FakeEventSource.last.fail();await wait(1);};
    await drop();for(let index=0;index<4;index++){await wait(8_000);if(!FakeEventSource.last.closed)await drop();}
    expect(queue.read.mock.calls.length).toBeGreaterThanOrEqual(5);expect(queue.read.mock.calls.length).toBeLessThanOrEqual(7);
    await vi.waitFor(async()=>{await wait(1_000);expect(FakeEventSource.last.closed).toBe(false);});
    deliver("queue:claude:t",{n:2});queue.read.mockClear();
    expect(queue.values).toEqual([{n:1},{n:2}]);await wait(20_000);expect(queue.read).not.toHaveBeenCalled();
    queue.stop();
  });

  it("does not poll at all through a short drop",async()=>{
    startLiveUpdates(()=>{});const queue=view("queue:claude:t");await wait(200);deliver("queue:claude:t",1);queue.read.mockClear();
    await wait(20_000);FakeEventSource.last.fail();await wait(1_500);deliver("queue:claude:t",2);await wait(LIVE_GRACE_MS+5_000);
    expect(queue.read).not.toHaveBeenCalled();expect(queue.values).toEqual([1,2]);queue.stop();
  });

  it("replaces a connection that went silent",async()=>{
    startLiveUpdates(()=>{});const queue=view("queue:claude:t");await wait(200);deliver("queue:claude:t",1);queue.read.mockClear();
    const silent=FakeEventSource.last;await wait(LIVE_SILENCE_MS+10);
    expect(silent.closed).toBe(true);expect(FakeEventSource.open).toHaveLength(1);
    await wait(LIVE_GRACE_MS+100);expect(queue.read).toHaveBeenCalledTimes(1);queue.stop();
  });

  it("closes while hidden and catches up with one connection instead of a round of reads",async()=>{
    startLiveUpdates(()=>{});const queue=view("queue:claude:t"),builds=view("builds");await wait(200);
    deliver("queue:claude:t",1);deliver("builds",1);show("hidden");expect(FakeEventSource.open).toHaveLength(0);
    queue.read.mockClear();builds.read.mockClear();await wait(600_000);show("visible");
    expect(FakeEventSource.open).toHaveLength(1);deliver("queue:claude:t",2);deliver("builds",2);await wait(10_000);
    expect(queue.values).toEqual([1,2]);expect(queue.read).not.toHaveBeenCalled();expect(builds.read).not.toHaveBeenCalled();
    queue.stop();builds.stop();
  });

  it("moves to another session with one new connection and no gap for what stays",async()=>{
    startLiveUpdates(()=>{});const builds=view("builds"),first=[view("queue:claude:a"),view("input:claude:a"),view("activity:claude:a")];await wait(200);
    deliver("builds",1);builds.read.mockClear();const before=FakeEventSource.all.length;
    first.forEach(item=>item.stop());const second=[view("queue:claude:b"),view("input:claude:b"),view("activity:claude:b")];await wait(200);
    expect(FakeEventSource.all.length-before).toBe(1);expect(FakeEventSource.last.watched()).toEqual(["builds","queue:claude:b","input:claude:b","activity:claude:b"]);
    deliver("builds",1);await wait(5_000);expect(builds.read).not.toHaveBeenCalled();
    second.forEach(item=>item.stop());builds.stop();
  });

  it("polls a topic the server cannot give and asks for no more than the server takes",async()=>{
    startLiveUpdates(()=>{});const views=Array.from({length:30},(_,index)=>view(`input:claude:task-${index}`));await wait(200);
    expect(FakeEventSource.last.watched()).toHaveLength(24);
    deliver("input:claude:task-0",1);views[0].read.mockClear();FakeEventSource.last.emit("unavailable",{topic:"input:claude:task-0"});await wait(11_000);
    expect(views[0].read.mock.calls.length).toBeGreaterThanOrEqual(2);views.forEach(item=>item.stop());
  });

  it("asks for missed notices only from the same server run",async()=>{
    const notices=vi.fn();startLiveUpdates(notices);await wait(200);
    FakeEventSource.last.emit("hello",{run:"r1"});FakeEventSource.last.emit("notice",{name:"runtime-update",sequence:4,data:{provider:"codex"}});
    expect(notices).toHaveBeenCalledWith({name:"runtime-update",data:{provider:"codex"}});
    FakeEventSource.last.fail();await wait(1_500);expect(FakeEventSource.last.url).toContain("run=r1&runtime-update=4");
    FakeEventSource.last.emit("hello",{run:"r2"});FakeEventSource.last.fail();await wait(4_000);
    expect(FakeEventSource.last.url).toContain("run=r2");expect(FakeEventSource.last.url).not.toContain("runtime-update=");
  });

  it("lets a pushed build win over an older answer still on its way",async()=>{
    let answer=(_value:unknown)=>{};const api=vi.fn(()=>new Promise(resolve=>answer=resolve)),{builds}=await import("../../src/web/builds");let rows:any={};const stop=builds.subscribe(value=>rows=value);
    startLiveUpdates(()=>{});followBuilds(api,true);await wait(200);
    deliver("builds",{builds:[{taskId:"t",status:"running",percent:50,stages:[]}]});answer({builds:[]});await wait(1);
    expect(rows.t.percent).toBe(50);api.mockClear();await wait(30_000);expect(api).not.toHaveBeenCalled();stop();
  });
});
