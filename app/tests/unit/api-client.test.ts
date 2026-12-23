import { afterEach, describe, expect, it, vi } from "vitest";
import { API_REQUEST_TIMEOUTS, apiRequestCategory, requestJson } from "../../src/web/api-client";
import { pollingPaused, resetPollingPause } from "../../src/web/polling";
import { setLocale } from "../../src/web/i18n";

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

describe("requestJson",()=>{
  it("preserves structured API error metadata and sends the branded mutation guard",async()=>{const fetch=vi.fn(async()=>new Response(JSON.stringify({error:"Sandbox unavailable.",code:"AUTOMATIC_EXECUTION_BLOCKED"}),{status:409,headers:{"Content-Type":"application/json"}}));vi.stubGlobal("fetch",fetch);await expect(requestJson("/api/tasks",{method:"POST",body:"{}"})).rejects.toMatchObject({message:"Sandbox unavailable.",code:"AUTOMATIC_EXECUTION_BLOCKED",status:409,details:{code:"AUTOMATIC_EXECUTION_BLOCKED"}});expect(new Headers(fetch.mock.calls[0]?.[1]?.headers).get("X-Claudex-Workhouse-Request")).toBe("1");});
  it("classifies quick, database, provider refresh, and execution requests",()=>{expect(apiRequestCategory("/api/health/live")).toBe("quick");expect(apiRequestCategory("/api/tasks")).toBe("database");expect(apiRequestCategory("/api/codex/threads?limit=20&archived=false")).toBe("database");expect(apiRequestCategory("/api/providers/codex/models?refresh=true")).toBe("provider");expect(apiRequestCategory("/api/tasks","POST")).toBe("execution");});
  it("aborts an unresponsive read and reports diagnostic timeout metadata",async()=>{vi.useFakeTimers();vi.stubGlobal("fetch",vi.fn((_path,_init:any)=>new Promise((_resolve,reject)=>_init.signal.addEventListener("abort",()=>reject(_init.signal.reason),{once:true}))));const pending=requestJson("/api/tasks",{}, {timeoutMs:25,caller:"App.refresh.tasks",requestId:"request-test"});const rejection=expect(pending).rejects.toMatchObject({code:"REQUEST_TIMEOUT",method:"GET",url:"/api/tasks",requestId:"request-test",caller:"App.refresh.tasks",elapsedMs:25,message:expect.stringContaining("GET /api/tasks")});await vi.advanceTimersByTimeAsync(25);await rejection;});
  it("does not cancel database reads after the former 15 second limit",async()=>{vi.useFakeTimers();vi.stubGlobal("fetch",vi.fn(()=>new Promise<Response>(resolve=>setTimeout(()=>resolve(new Response(JSON.stringify({tasks:[]}),{status:200,headers:{"Content-Type":"application/json"}})),20_000))));const pending=requestJson("/api/tasks",{}, {caller:"regression.longTaskList"});let settled=false;void pending.finally(()=>{settled=true;});await vi.advanceTimersByTimeAsync(15_000);expect(settled).toBe(false);await vi.advanceTimersByTimeAsync(5_000);await expect(pending).resolves.toEqual({tasks:[]});expect(API_REQUEST_TIMEOUTS.database).toBe(60_000);expect(API_REQUEST_TIMEOUTS.provider).toBe(120_000);});
  it.each([502,520])("retries transient GET status %s without exposing the raw gateway code",async(status)=>{
    vi.useFakeTimers();
    const fetch=vi.fn()
      .mockResolvedValueOnce(new Response("<html>gateway</html>",{status,headers:{"Content-Type":"text/html"}}))
      .mockResolvedValueOnce(new Response(JSON.stringify({ok:true}),{status:200,headers:{"Content-Type":"application/json"}}));
    vi.stubGlobal("fetch",fetch);
    const pending=requestJson("/api/bootstrap/owner-claim/status");
    await vi.advanceTimersByTimeAsync(250);
    await expect(pending).resolves.toEqual({ok:true});
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(new Headers(fetch.mock.calls[1]?.[1]?.headers).get("X-Claudex-Request-Attempt")).toBe("2");
  });
  it("returns a friendly typed error after bounded transient retries",async()=>{
    vi.useFakeTimers();
    const fetch=vi.fn(async()=>new Response("<html>gateway</html>",{status:520,headers:{"Content-Type":"text/html"}}));
    vi.stubGlobal("fetch",fetch);
    const pending=requestJson("/api/tasks");
    const rejection=expect(pending).rejects.toMatchObject({code:"TRANSIENT_GATEWAY_ERROR",status:520,message:expect.not.stringContaining("520")});
    await vi.advanceTimersByTimeAsync(42_500);
    await rejection;
    expect(fetch).toHaveBeenCalledTimes(9);
  });
  it("keeps reads pending across an ordinary supervised restart",async()=>{
    vi.useFakeTimers();
    const fetch=vi.fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValue(new Response(JSON.stringify({ok:true}),{status:200,headers:{"Content-Type":"application/json"}}));
    vi.stubGlobal("fetch",fetch);
    const pending=requestJson("/api/tasks");
    await vi.advanceTimersByTimeAsync(10_500);
    await expect(pending).resolves.toEqual({ok:true});
    expect(fetch).toHaveBeenCalledTimes(6);
  });
  it("never retries mutations or ordinary client errors",async()=>{
    const fetch=vi.fn(async()=>new Response(JSON.stringify({error:"No access",code:"NO_ACCESS"}),{status:403,headers:{"Content-Type":"application/json"}}));
    vi.stubGlobal("fetch",fetch);
    await expect(requestJson("/api/tasks",{method:"POST",body:"{}"})).rejects.toMatchObject({code:"NO_ACCESS",status:403});
    await expect(requestJson("/api/tasks")).rejects.toMatchObject({code:"NO_ACCESS",status:403});
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("rejects a successful non-JSON API response",async()=>{
    vi.stubGlobal("fetch",vi.fn(async()=>new Response("<html>not json</html>",{status:200,headers:{"Content-Type":"text/html"}})));
    await expect(requestJson("/api/tasks")).rejects.toMatchObject({code:"INVALID_API_RESPONSE",status:200});
  });
});

describe("too many requests",()=>{
  const refused=(seconds:number,scope="write")=>new Response(JSON.stringify({error:"Too many requests.",code:"RATE_LIMITED",errorParams:{seconds,scope}}),{status:429,headers:{"Content-Type":"application/json","Retry-After":String(seconds)}});
  const accepted=()=>new Response(JSON.stringify({ok:true}),{status:200,headers:{"Content-Type":"application/json"}});
  const send=(headers:Record<string,string>={"Idempotency-Key":"11111111-1111-4111-8111-111111111111"},path="/api/tasks/claude/1/messages")=>requestJson(path,{method:"POST",headers,body:"{}"});
  afterEach(()=>{resetPollingPause();setLocale("ko");});
  it("repeats a refused send once the wait is over, with the same key",async()=>{
    vi.useFakeTimers();const fetch=vi.fn().mockResolvedValueOnce(refused(3)).mockResolvedValue(accepted());vi.stubGlobal("fetch",fetch);
    const pending=send();await vi.advanceTimersByTimeAsync(2_900);expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(700);await expect(pending).resolves.toEqual({ok:true});
    expect(fetch.mock.calls.map(call=>new Headers(call[1].headers).get("Idempotency-Key"))).toEqual(Array(2).fill("11111111-1111-4111-8111-111111111111"));
  });
  it("never repeats a write without a key, outside sends, or after a long wait",async()=>{
    const fetch=vi.fn(async()=>refused(3));vi.stubGlobal("fetch",fetch);
    await expect(send({})).rejects.toMatchObject({code:"RATE_LIMITED",status:429});
    await expect(send(undefined,"/api/push/presence")).rejects.toMatchObject({status:429});
    fetch.mockImplementation(async()=>refused(40));await expect(send()).rejects.toMatchObject({retryAfterMs:40_000});
    expect(fetch).toHaveBeenCalledTimes(3);
  });
  it("gives up after two repeats",async()=>{
    vi.useFakeTimers();const fetch=vi.fn(async()=>refused(1));vi.stubGlobal("fetch",fetch);
    const rejection=expect(send()).rejects.toMatchObject({code:"RATE_LIMITED"});await vi.advanceTimersByTimeAsync(10_000);await rejection;expect(fetch).toHaveBeenCalledTimes(3);
  });
  it.each([["ko","40초 뒤에"],["en","in 40 seconds"],["ja","40秒後"]] as const)("tells the user in %s how long to wait",async(language,text)=>{
    setLocale(language);vi.stubGlobal("fetch",vi.fn(async()=>refused(40)));await expect(send()).rejects.toThrow(text);
  });
  it("pauses all polling for a shared read limit only",async()=>{
    const fetch=vi.fn(async()=>refused(20,"route"));vi.stubGlobal("fetch",fetch);
    await expect(requestJson("/api/tasks")).rejects.toMatchObject({status:429});expect(pollingPaused()).toBe(false);
    fetch.mockImplementation(async()=>refused(40,"write"));await expect(send()).rejects.toMatchObject({status:429});expect(pollingPaused()).toBe(false);
    fetch.mockImplementation(async()=>refused(20,"screen"));await expect(requestJson("/api/tasks")).rejects.toMatchObject({status:429});expect(pollingPaused()).toBe(true);
  });
  it("understands a refusal by a proxy and sends one screen id per page",async()=>{
    const fetch=vi.fn(async()=>new Response("slow down",{status:429,headers:{"Retry-After":"7"}}));vi.stubGlobal("fetch",fetch);
    await expect(requestJson("/api/tasks")).rejects.toMatchObject({code:"RATE_LIMITED",retryAfterMs:7_000,message:expect.stringContaining("7초")});
    await expect(requestJson("/api/tasks")).rejects.toMatchObject({status:429});
    const ids=(fetch.mock.calls as any[]).map(call=>new Headers(call[1].headers).get("X-Claudex-Screen-Id"));expect(ids[0]).toMatch(/^[0-9a-f-]{36}$/);expect(ids[1]).toBe(ids[0]);
  });
});
