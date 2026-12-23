import Fastify from "fastify";
import { randomUUID } from "node:crypto";
import { afterEach,describe,expect,it } from "vitest";
import { bypassGlobalRateLimit,globalRateLimitKey,RATE_LIMITS,registerRateLimits } from "../../src/server/rate-limit-policy.js";

describe("global rate-limit policy",()=>{
  it("never rate-limits the app document, assets, or health probes",()=>{
    expect(bypassGlobalRateLimit({url:"/",ip:"127.0.0.1"})).toBe(true);
    expect(bypassGlobalRateLimit({url:"/assets/app.js",ip:"127.0.0.1"})).toBe(true);
    expect(bypassGlobalRateLimit({url:"/api/health/live",ip:"127.0.0.1"})).toBe(true);
    expect(bypassGlobalRateLimit({url:"/api/tasks",ip:"127.0.0.1"})).toBe(false);
  });
  it("uses the authenticated actor instead of a shared reverse-proxy IP",()=>{
    expect(globalRateLimitKey({url:"/api/tasks",ip:"127.0.0.1",actor:"user-a@example.com"})).toBe("user-a@example.com");
    expect(globalRateLimitKey({url:"/api/tasks",ip:"127.0.0.1"})).toBe("127.0.0.1");
  });
});

describe("separate read and write limits",()=>{
  let app:ReturnType<typeof Fastify>;
  afterEach(()=>app.close());
  async function server(){
    app=Fastify();
    app.addHook("onRequest",async request=>{const actor=request.headers["x-test-actor"];if(actor)(request as any).actor=actor;});
    await registerRateLimits(app);
    app.get("/api/tasks",async()=>({}));app.post("/api/tasks/:id/messages",async()=>({}));
    app.get("/api/stream",{config:{rateLimit:{max:20,timeWindow:"1 minute"}}},async()=>({}));
    app.post("/api/device-power/wake",{config:{rateLimit:{max:6,timeWindow:"1 minute"}}},async()=>({}));
    app.get("/api/health/live",async()=>({}));
    app.setErrorHandler((error:any,_request,reply)=>reply.code(error.statusCode??500).send({code:error.code,errorParams:error.errorParams,error:error.message}));
  }
  const send=(method:"GET"|"POST",url:string,actor:string|null="me",screen?:string,ip="192.0.2.1")=>app.inject({method,url,remoteAddress:ip,headers:{...(actor?{"x-test-actor":actor}:{}),...(screen?{"x-claudex-screen-id":screen}:{})}});
  /** How many of `count` requests were let through. */
  async function accepted(count:number,request:(index:number)=>ReturnType<typeof send>){let passed=0;for(let index=0;index<count;index++)if((await request(index)).statusCode===200)passed++;return passed;}

  it("lets a message through after polling used up every read",async()=>{
    await server();const screen=randomUUID();
    expect(await accepted(RATE_LIMITS.screenReads+20,()=>send("GET","/api/tasks","me",screen))).toBe(RATE_LIMITS.screenReads);
    expect((await send("POST","/api/tasks/1/messages","me",screen)).statusCode).toBe(200);
    expect(await accepted(RATE_LIMITS.accountWrites+20,()=>send("POST","/api/tasks/1/messages"))).toBe(RATE_LIMITS.accountWrites-1);
  });
  it("counts reads per screen, and a refused screen does not hold up another",async()=>{
    await server();const first=randomUUID(),second=randomUUID();
    await accepted(RATE_LIMITS.screenReads+300,()=>send("GET","/api/tasks","me",first));
    expect(await accepted(RATE_LIMITS.screenReads,()=>send("GET","/api/tasks","me",second))).toBe(RATE_LIMITS.screenReads);
  });
  it("stops a caller that changes its screen id on every request at the account ceiling",async()=>{
    await server();
    expect(await accepted(RATE_LIMITS.accountReads+50,()=>send("GET","/api/tasks","me",randomUUID()))).toBe(RATE_LIMITS.accountReads);
    const refused=await send("GET","/api/tasks","me",randomUUID());
    expect(refused.statusCode).toBe(429);expect(refused.json()).toMatchObject({code:"RATE_LIMITED",errorParams:{scope:"account",seconds:expect.any(Number)}});expect(Number(refused.headers["retry-after"])).toBeGreaterThan(0);
    expect((await send("GET","/api/tasks","someone-else",randomUUID())).statusCode).toBe(200);
  });
  it("puts missing and made-up screen ids in one bucket",async()=>{
    await server();
    expect(await accepted(RATE_LIMITS.screenReads+20,index=>send("GET","/api/tasks","me",index%2?`made-up-${index}`:undefined))).toBe(RATE_LIMITS.screenReads);
  });
  it("keeps one bucket per address before sign-in, whatever the method or screen id",async()=>{
    await server();
    expect(await accepted(RATE_LIMITS.anonymous+40,index=>send(index%2?"POST":"GET",index%2?"/api/tasks/1/messages":"/api/tasks",null,randomUUID()))).toBe(180);
    expect((await send("GET","/api/tasks",null,undefined,"192.0.2.2")).statusCode).toBe(200);
  });
  it("keeps a route's own stricter limit per account across screens",async()=>{
    await server();
    expect(await accepted(30,()=>send("GET","/api/stream","me",randomUUID()))).toBe(20);
    expect(await accepted(10,()=>send("POST","/api/device-power/wake","me",randomUUID()))).toBe(6);
    expect((await send("POST","/api/device-power/wake")).json()).toMatchObject({code:"RATE_LIMITED",errorParams:{scope:"route"}});
    expect(await accepted(30,()=>send("GET","/api/stream",null,randomUUID()))).toBe(20);
  });
  it("never limits health probes",async()=>{await server();expect(await accepted(400,()=>send("GET","/api/health/live",null))).toBe(400);});
});
