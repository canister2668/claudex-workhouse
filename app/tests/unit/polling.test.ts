import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {pausePolling,resetPollingPause,startPolling,type Poller} from "../../src/web/polling";

const refusal=(retryAfterMs:number|null)=>Object.assign(new Error("limited"),{status:429,retryAfterMs});
let page:{visibilityState:string}&EventTarget,pollers:Poller[]=[];
const start=(...args:Parameters<typeof startPolling>)=>{const poller=startPolling(...args);pollers.push(poller);return poller;};
const show=(state:"visible"|"hidden")=>{page.visibilityState=state;page.dispatchEvent(new Event("visibilitychange"));};
const wait=(ms:number)=>vi.advanceTimersByTimeAsync(ms);

beforeEach(()=>{vi.useFakeTimers();vi.spyOn(Math,"random").mockReturnValue(0);page=Object.assign(new EventTarget(),{visibilityState:"visible"});vi.stubGlobal("document",page);resetPollingPause();});
afterEach(()=>{for(const poller of pollers)poller.stop();pollers=[];vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();});

describe("background polling",()=>{
  it("repeats on its interval and never overlaps a slow answer",async()=>{
    let release=()=>{};const run=vi.fn(()=>new Promise<void>(resolve=>release=resolve));start(run,1_000);
    await wait(5_000);expect(run).toHaveBeenCalledTimes(1);
    release();await wait(999);expect(run).toHaveBeenCalledTimes(1);await wait(1);expect(run).toHaveBeenCalledTimes(2);
  });
  it("sends nothing while hidden and reads exactly once on return",async()=>{
    const reasons:string[]=[];start(reason=>{reasons.push(reason);},1_000,{immediate:false});
    show("hidden");await wait(60_000);expect(reasons).toEqual([]);
    show("visible");await wait(0);expect(reasons).toEqual(["show"]);
    await wait(1_000);expect(reasons).toEqual(["show","timer"]);
  });
  it("keeps a request made while hidden until the page returns, even with no interval",async()=>{
    const run=vi.fn();const poller=start(run,()=>null,{immediate:false});
    show("hidden");void poller.now();await wait(60_000);expect(run).not.toHaveBeenCalled();
    show("visible");await wait(60_000);expect(run).toHaveBeenCalledTimes(1);
  });
  it("waits for Retry-After, plus a little chance, before the next request",async()=>{
    vi.mocked(Math.random).mockReturnValue(1);
    const run=vi.fn().mockRejectedValueOnce(refusal(20_000)).mockResolvedValue(undefined);start(run,1_000);
    await wait(20_000);expect(run).toHaveBeenCalledTimes(1);
    await wait(5_000);expect(run).toHaveBeenCalledTimes(2);
    await wait(1_000);expect(run).toHaveBeenCalledTimes(3);
  });
  it("backs off further each time when the server names no wait",async()=>{
    const at:number[]=[],began=Date.now();start(()=>{at.push(Date.now()-began);throw refusal(null);},1_000);
    await wait(200_000);
    expect(at.slice(0,7)).toEqual([0,2_000,6_000,14_000,30_000,62_000,122_000]);
  });
  it("lets neither a return to the page nor a nudge cut a pause short",async()=>{
    const run=vi.fn().mockRejectedValueOnce(refusal(30_000)).mockResolvedValue(undefined);const poller=start(run,1_000);
    await wait(1_000);show("hidden");show("visible");void poller.now();await wait(28_000);expect(run).toHaveBeenCalledTimes(1);
    await wait(1_500);expect(run).toHaveBeenCalledTimes(2);
  });
  it("makes every poller wait when a shared limit was hit",async()=>{
    const first=vi.fn(),second=vi.fn();start(first,1_000,{immediate:false});start(second,3_000,{immediate:false});
    pausePolling(10_000);await wait(9_999);expect(first).not.toHaveBeenCalled();expect(second).not.toHaveBeenCalled();
    await wait(1_000);expect(first).toHaveBeenCalled();expect(second).toHaveBeenCalled();
  });
  it("runs once more for a nudge that arrives during a request",async()=>{
    let release=()=>{};const run=vi.fn(()=>new Promise<void>(resolve=>release=resolve));const poller=start(run,()=>null);
    void poller.now();void poller.now();release();await wait(1);expect(run).toHaveBeenCalledTimes(2);
  });
  it("survives an ordinary failure at its normal interval and stops for good",async()=>{
    const run=vi.fn().mockRejectedValue(new Error("down"));const poller=start(run,1_000);
    await wait(3_000);expect(run).toHaveBeenCalledTimes(4);poller.stop();show("visible");await wait(60_000);expect(run).toHaveBeenCalledTimes(4);
  });
});
