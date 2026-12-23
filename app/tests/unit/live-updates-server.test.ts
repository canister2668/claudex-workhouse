import Fastify,{type FastifyInstance} from "fastify";
import {afterEach,describe,expect,it,vi} from "vitest";
import {LiveStreams,LiveTopics,MAX_LIVE_STREAMS,parseLiveTopic,type LiveSource,type LiveTopic} from "../../src/server/live-updates.js";
import {registerRateLimits} from "../../src/server/rate-limit-policy.js";

const notFound=()=>Object.assign(new Error("Task not found."),{statusCode:404});
const source=(read:()=>unknown,extra:Partial<LiveSource>={}):LiveSource=>({read:async()=>read(),everyMs:()=>10_000,...extra});

describe("live topics",()=>{
  afterEach(()=>{vi.useRealTimers();});
  const wait=(ms:number)=>vi.advanceTimersByTimeAsync(ms);

  it("reads once for every screen and reports only changes",async()=>{
    vi.useFakeTimers();let value={n:1,checkedAt:0};
    const read=vi.fn(()=>({...value,checkedAt:Date.now()})),topics=new LiveTopics(),item=source(read,{signature:({checkedAt:_at,...rest}:any)=>rest});
    const one=vi.fn(),two=vi.fn(),stops=[topics.watch("t",item,one,vi.fn()),topics.watch("t",item,two,vi.fn())];
    await wait(1_000);const first=read.mock.calls.length;expect(first).toBeLessThanOrEqual(2);
    expect(one).toHaveBeenCalledTimes(1);expect(two).toHaveBeenCalledTimes(1);
    await wait(60_000);expect(read.mock.calls.length-first).toBe(6);expect(one).toHaveBeenCalledTimes(1);
    value={n:2,checkedAt:0};topics.changed(()=>true);await wait(60);
    expect(one).toHaveBeenLastCalledWith(expect.objectContaining({n:2}));expect(two).toHaveBeenCalledTimes(2);
    stops.forEach(stop=>stop());expect(topics.size).toBe(0);
    const after=read.mock.calls.length;await wait(60_000);expect(read).toHaveBeenCalledTimes(after);
  });

  it("gives a joining screen the current value without repeating it to the others",async()=>{
    vi.useFakeTimers();const topics=new LiveTopics(),item=source(()=>7),one=vi.fn(),two=vi.fn();
    topics.watch("t",item,one,vi.fn());await wait(5_000);topics.watch("t",item,two,vi.fn());await wait(1);
    expect(one).toHaveBeenCalledTimes(1);expect(two).toHaveBeenCalledWith(7);
  });

  it("looks at a burst of writes a few times, not once per write, and never misses the last",async()=>{
    vi.useFakeTimers();let n=0;const read=vi.fn(()=>n),topics=new LiveTopics(),seen=vi.fn();
    topics.watch("t",source(read),seen,vi.fn());await wait(1);
    for(let step=0;step<100;step++){n++;topics.changed(()=>true);await wait(20);}
    await wait(600);
    expect(read.mock.calls.length).toBeLessThanOrEqual(7);expect(seen).toHaveBeenLastCalledWith(100);
  });

  it("keeps trying after a passing failure and gives up on a missing task",async()=>{
    vi.useFakeTimers();let fail:unknown=new Error("database busy");const topics=new LiveTopics(),seen=vi.fn(),gone=vi.fn();
    topics.watch("t",source(()=>{if(fail)throw fail;return 1;}),seen,gone);
    await wait(1);expect(seen).not.toHaveBeenCalled();expect(gone).not.toHaveBeenCalled();
    fail=null;await wait(10_000);expect(seen).toHaveBeenCalledWith(1);
    fail=notFound();await wait(10_000);expect(gone).toHaveBeenCalledTimes(1);expect(topics.size).toBe(0);
  });

  it("does not deliver to a screen that left while its value was read",async()=>{
    vi.useFakeTimers();let finish=(_value:unknown)=>{};const topics=new LiveTopics(),seen=vi.fn();
    const stop=topics.watch("t",{read:()=>new Promise(resolve=>finish=resolve),everyMs:()=>1_000},seen,vi.fn());
    stop();finish(1);await wait(5_000);expect(seen).not.toHaveBeenCalled();expect(topics.size).toBe(0);
  });

  it("accepts only known topic names",()=>{
    expect(parseLiveTopic("queue:claude:abc-1")).toEqual({kind:"queue",provider:"claude",taskId:"abc-1"});
    expect(parseLiveTopic("input:claude:claude:external:1")).toEqual({kind:"input",provider:"claude",taskId:"claude:external:1"});
    for(const bad of ["","tasks","queue:claude","queue:claude:../x","files:claude:abc"])expect(parseLiveTopic(bad)).toBeNull();
  });
});

describe("live update connections",()=>{
  let app:FastifyInstance|null=null;const aborts:AbortController[]=[];
  afterEach(async()=>{aborts.splice(0).forEach(item=>item.abort());await app?.close();app=null;});
  const values:Record<string,unknown>={"mine-1":{items:["a"]},"mine-2":{items:["b"]}};
  async function serve(){
    const topics=new LiveTopics(),opened:LiveTopic[]=[];
    const streams=new LiveStreams({
      topics,present:value=>JSON.parse(JSON.stringify(value).replaceAll("/home/secret","~")),
      open:async topic=>{opened.push(topic);if(topic.kind!=="builds"&&!(topic.taskId in values))throw notFound();return source(()=>topic.kind==="builds"?{builds:[{cwd:"/home/secret"}]}:values[topic.taskId]);},
      originAllowed:origin=>origin==="http://ok.test",
      notices:{"runtime-update":(after,listener)=>{for(const sequence of [1,2,3])if(sequence>after)listener({name:"runtime-update",sequence,data:{sequence}});return()=>{};}}
    });
    app=Fastify();
    app.addHook("onRequest",async request=>{if(request.headers["x-user"]!=="owner")throw Object.assign(new Error("Sign in."),{statusCode:401});(request as any).actor="owner";});
    await registerRateLimits(app);
    app.get("/api/live-updates/stream",{config:{rateLimit:{max:120,timeWindow:"1 minute"}}},(request,reply)=>streams.handle(request,reply));
    const base=await app.listen({port:0,host:"127.0.0.1"});
    const connect=async(query:string,headers:Record<string,string>={"x-user":"owner"})=>{
      const abort=new AbortController();aborts.push(abort);
      const response=await fetch(`${base}/api/live-updates/stream${query}`,{headers,signal:abort.signal}),events:Array<{event:string;data:any}>=[];
      if(response.ok)void (async()=>{let text="";const decoder=new TextDecoder();try{for await(const chunk of response.body as any){text+=decoder.decode(chunk,{stream:true});const parts=text.split("\n\n");text=parts.pop()!;for(const part of parts){const event=/^event: (.*)$/m.exec(part)?.[1],data=/^data: (.*)$/m.exec(part)?.[1];if(event)events.push({event,data:JSON.parse(data!)});}}}catch{}})();
      return{status:response.status,events,abort};
    };
    return{streams,topics,opened,connect};
  }
  const states=(events:Array<{event:string;data:any}>)=>events.filter(item=>item.event==="state").map(item=>item.data);

  it("sends every watched topic on connecting and again on reconnecting",async()=>{
    const {connect,topics,streams}=await serve(),query="?watch=builds&watch=queue:claude:mine-1";
    const first=await connect(query);
    await vi.waitFor(()=>expect(states(first.events)).toHaveLength(2));
    // Paths are hidden here exactly as the GET routes hide them.
    expect(states(first.events)).toContainEqual({topic:"builds",value:{builds:[{cwd:"~"}]}});
    first.abort.abort();await vi.waitFor(()=>expect(streams.connections).toBe(0));expect(topics.size).toBe(0);
    values["mine-1"]={items:["changed while away"]};
    const second=await connect(query);
    await vi.waitFor(()=>expect(states(second.events)).toContainEqual({topic:"queue:claude:mine-1",value:{items:["changed while away"]}}));
  });

  it("sends a change once, to the screens that watch that task only",async()=>{
    const {connect,topics}=await serve(),one=await connect("?watch=queue:claude:mine-1"),two=await connect("?watch=queue:claude:mine-2");
    await vi.waitFor(()=>{expect(states(one.events)).toHaveLength(1);expect(states(two.events)).toHaveLength(1);});
    values["mine-1"]={items:["new"]};topics.changed(()=>true);
    await vi.waitFor(()=>expect(states(one.events)).toHaveLength(2),{timeout:3_000});
    await new Promise(resolve=>setTimeout(resolve,200));
    expect(states(two.events)).toEqual([{topic:"queue:claude:mine-2",value:{items:["b"]}}]);
  });

  it("refuses strangers before reading anything and says which topics it cannot give",async()=>{
    const {connect,opened,streams}=await serve();
    expect((await connect("?watch=builds",{})).status).toBe(401);
    expect((await connect("?watch=builds",{"x-user":"owner",origin:"http://evil.test"})).status).toBe(403);
    expect((await connect("?watch=nonsense")).status).toBe(400);
    expect((await connect(`?${Array.from({length:25},(_,index)=>`watch=queue:claude:task-${index}`).join("&")}`)).status).toBe(400);
    expect(opened).toEqual([]);expect(streams.connections).toBe(0);
    const mixed=await connect("?watch=queue:claude:other-1&watch=queue:claude:mine-2",{"x-user":"owner",origin:"http://ok.test"});
    await vi.waitFor(()=>expect(mixed.events).toContainEqual({event:"unavailable",data:{topic:"queue:claude:other-1"}}));
    await vi.waitFor(()=>expect(states(mixed.events)).toHaveLength(1));
  });

  it("repeats a notice only to a screen of another server run",async()=>{
    const {connect,streams}=await serve(),numbers=(events:Array<{event:string;data:any}>)=>events.filter(item=>item.event==="notice").map(item=>item.data.sequence);
    const same=await connect(`?run=${streams.run}&runtime-update=2`),other=await connect("?run=before-restart&runtime-update=2");
    await vi.waitFor(()=>expect(numbers(same.events)).toEqual([3]));
    await vi.waitFor(()=>expect(numbers(other.events)).toEqual([1,2,3]));
  });

  it("caps the open connections and frees them again",async()=>{
    const {connect,streams}=await serve(),open=[];
    for(let index=0;index<MAX_LIVE_STREAMS;index++)open.push(await connect(""));
    expect((await connect("")).status).toBe(429);
    open.forEach(item=>item.abort.abort());await vi.waitFor(()=>expect(streams.connections).toBe(0));
    expect((await connect("")).status).toBe(200);
  });
});
