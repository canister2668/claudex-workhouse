import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { get } from "svelte/store";
import { requestJson } from "../../src/web/api-client";
import { connectionState, isConnectionError, isReadFailureMessage, onceReconnected, startConnectionMonitor, stopConnectionMonitor } from "../../src/web/connection";
import { draftAlreadySent, draftSendFailed, flushDrafts, loadDraft, markDraftSending, moveDraft, onDraftDelivered, saveDraft, settleDraftSending, withReturnedText, withoutSentText } from "../../src/web/drafts";

const KEY="11111111-1111-4111-8111-111111111111",SEND="/api/tasks/claude/x/messages";
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{"Content-Type":"application/json"}});
const send=()=>requestJson(SEND,{method:"POST",headers:{"Idempotency-Key":KEY},body:"{}"});
const posts=(fetch:any)=>fetch.mock.calls.filter((call:any)=>call[1]?.method==="POST").length;

beforeEach(()=>{vi.useFakeTimers();const store=new Map<string,string>();vi.stubGlobal("localStorage",{getItem:(key:string)=>store.get(key)??null,setItem:(key:string,value:string)=>void store.set(key,value),removeItem:(key:string)=>void store.delete(key)});});
afterEach(()=>{stopConnectionMonitor();vi.useRealTimers();vi.unstubAllGlobals();});

describe("connection failures",()=>{
  it("separates lost connections, timeouts and cancellations from real errors",()=>{
    for(const error of [new TypeError("Failed to fetch"),new TypeError("Load failed"),new DOMException("x","AbortError"),new DOMException("x","TimeoutError"),Object.assign(new Error("x"),{code:"REQUEST_TIMEOUT"})])expect(isConnectionError(error)).toBe(true);
    for(const error of [new TypeError("Cannot read properties of undefined"),new TypeError("Failed to fetch dynamically imported module: /assets/a.js"),new Error("Failed"),null])expect(isConnectionError(error)).toBe(false);
  });
  it("reports lost, probes, and releases waiting reads on recovery",async()=>{
    startConnectionMonitor();let up=false;
    const fetch=vi.fn(async(path:string)=>{if(!up)throw new TypeError("Failed to fetch");return json({ok:path});});vi.stubGlobal("fetch",fetch);
    const released=vi.fn();onceReconnected(released);
    const read=requestJson("/api/tasks");
    await vi.advanceTimersByTimeAsync(6_000);expect(get(connectionState)).toBe("lost");
    up=true;await vi.advanceTimersByTimeAsync(9_000);
    await expect(read).resolves.toEqual({ok:"/api/tasks"});
    expect(get(connectionState)).toBe("online");expect(released).toHaveBeenCalledTimes(1);
  });
  it("offers a reload when the outage lasts",async()=>{
    startConnectionMonitor();vi.stubGlobal("fetch",vi.fn(async()=>{throw new TypeError("Failed to fetch");}));
    const read=requestJson("/api/tasks").catch(error=>error);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(get(connectionState)).toBe("stalled");
    expect(isReadFailureMessage((await read).message)).toBe(true);
  });
});

describe("writes",()=>{
  it("returns the original answer of a send that arrived, without sending again",async()=>{
    const fetch=vi.fn(async(path:string,init:any)=>{if(init?.method==="POST")throw new TypeError("Failed to fetch");expect(path).toContain(`/api/request-outcomes/${KEY}`);return json(fetch.mock.calls.length<3?{state:"pending"}:{state:"completed",response:{task:{id:"t"}}});});
    vi.stubGlobal("fetch",fetch);const pending=send();await vi.advanceTimersByTimeAsync(5_000);
    await expect(pending).resolves.toEqual({task:{id:"t"}});expect(posts(fetch)).toBe(1);
  });
  it("checks after the 60 second timeout",async()=>{
    const fetch=vi.fn((_path:string,init:any)=>init?.method==="POST"?new Promise<Response>((_resolve,reject)=>init.signal.addEventListener("abort",()=>reject(init.signal.reason))):Promise.resolve(json({state:"completed",response:{ok:true}})));
    vi.stubGlobal("fetch",fetch);const pending=send();await vi.advanceTimersByTimeAsync(60_000);
    await expect(pending).resolves.toEqual({ok:true});expect(posts(fetch)).toBe(1);
  });
  it.each([["missing","REQUEST_NOT_DELIVERED"],["unknown","REQUEST_OUTCOME_UNKNOWN"]])("reports %s and never resends",async(state,code)=>{
    const fetch=vi.fn(async(_path:string,init:any)=>{if(init?.method==="POST")throw new TypeError("Failed to fetch");return json({state});});
    vi.stubGlobal("fetch",fetch);await expect(send()).rejects.toMatchObject({code});await vi.advanceTimersByTimeAsync(120_000);expect(posts(fetch)).toBe(1);
  });
  it("passes on the original failure",async()=>{
    vi.stubGlobal("fetch",vi.fn(async(_path:string,init:any)=>{if(init?.method==="POST")throw new TypeError("Failed to fetch");return json({state:"failed",statusCode:409,error:{error:"busy",code:"X_BUSY"}});}));
    await expect(send()).rejects.toMatchObject({code:"X_BUSY",status:409,message:"busy"});
  });
  it("does not check background writes",async()=>{
    const fetch=vi.fn(async()=>{throw new TypeError("Failed to fetch");});vi.stubGlobal("fetch",fetch);
    await expect(requestJson("/api/push/presence",{method:"POST",headers:{"Idempotency-Key":KEY},body:"{}"})).rejects.toMatchObject({code:"NETWORK_UNREACHABLE"});expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("drafts",()=>{
  /** What a page that was closed in the middle of a send leaves behind. */
  const storeSending=(key:string,text:string)=>localStorage.setItem("deck-drafts",JSON.stringify({[key]:{text,at:1,sendKey:KEY}}));
  const stored=()=>JSON.parse(localStorage.getItem("deck-drafts")??"{}");
  it("keeps text per input and drops it when emptied",()=>{
    saveDraft("a","one");saveDraft("b","two");flushDrafts();expect(loadDraft("a")).toBe("one");
    saveDraft("a","");expect(loadDraft("a")).toBe("");flushDrafts();expect(JSON.parse(localStorage.getItem("deck-drafts")!)).toEqual({b:expect.objectContaining({text:"two"})});
  });
  it("after a reload clears text that did arrive and keeps text that did not",async()=>{
    storeSending("a","hello");saveDraft("a","hello");flushDrafts();
    vi.stubGlobal("fetch",vi.fn(async()=>json({state:"completed",response:{}})));
    expect(await draftAlreadySent("a")).toBe(true);expect(loadDraft("a")).toBe("");
    storeSending("a","hello");vi.stubGlobal("fetch",vi.fn(async()=>json({state:"missing"})));
    expect(await draftAlreadySent("a")).toBe(false);expect(loadDraft("a")).toBe("hello");
  });
  it("keeps asking later while the outcome is unknown, and forgets once the text changes",async()=>{
    markDraftSending("a","hello",KEY);draftSendFailed("a",KEY,{code:"REQUEST_OUTCOME_UNKNOWN"});
    const fetch=vi.fn(async()=>json({state:"unknown"}));vi.stubGlobal("fetch",fetch);
    expect(await draftAlreadySent("a")).toBe(false);expect(fetch).toHaveBeenCalledTimes(1);
    saveDraft("a","something else");flushDrafts();expect(await draftAlreadySent("a")).toBe(false);expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("drops exactly the delivered text and never a changed one",()=>{
    expect(withoutSentText("hello","hello")).toBe("");expect(withoutSentText(" hello\n","hello ")).toBe("");
    expect(withoutSentText("hello\n\nmore","hello")).toBe("more");expect(withoutSentText("hello more","hello")).toBe("more");
    for(const text of ["hello2","say hello","other",""])expect(withoutSentText(text,"hello")).toBe(text);
    expect(withoutSentText("hello","")).toBe("hello");
  });
  it("puts a returned request before the typed text, once",()=>{
    expect(withReturnedText("","hello")).toBe("hello");expect(withReturnedText("hello","hello")).toBe("hello");
    const both=withReturnedText("more","hello");expect(both).toBe("hello\n\nmore");expect(withReturnedText(both,"hello")).toBe(both);
  });
  it("tells the input about a delivered text and keeps what was typed after it",()=>{
    const told:string[][]=[],stop=onDraftDelivered((key,text)=>told.push([key,text]));
    markDraftSending("a","hello",KEY);saveDraft("a","hello more");settleDraftSending("a",KEY,true);
    expect(told).toEqual([["a","hello"]]);expect(stored()).toEqual({a:expect.objectContaining({text:"more"})});expect(stored().a.sendKey).toBeUndefined();
    markDraftSending("a","again",KEY);settleDraftSending("a",KEY,false);expect(told).toHaveLength(1);expect(loadDraft("a")).toBe("again");
    stop();markDraftSending("a","again",KEY);settleDraftSending("a",KEY,true);expect(told).toHaveLength(1);expect(stored()).toEqual({});
  });
  it("follows a draft that got another key during the send",()=>{
    const told:string[][]=[],stop=onDraftDelivered((key,text)=>told.push([key,text]));
    markDraftSending("task","hello",KEY);moveDraft("task","thread");expect(loadDraft("thread")).toBe("hello");expect(loadDraft("task")).toBe("");
    settleDraftSending("task",KEY,true);expect(told).toEqual([["thread","hello"]]);expect(stored()).toEqual({});stop();
  });
  it("waits for its own send instead of asking the server too early",async()=>{
    const fetch=vi.fn(async()=>json({state:"missing"}));vi.stubGlobal("fetch",fetch);
    markDraftSending("a","hello",KEY);const answer=draftAlreadySent("a");settleDraftSending("a",KEY,true);
    expect(await answer).toBe(true);expect(fetch).not.toHaveBeenCalled();expect(loadDraft("a")).toBe("");
  });
  it("after a reload still clears the sent part of a text that grew",async()=>{
    storeSending("a","hello");saveDraft("a","hello more");flushDrafts();expect(stored().a).toMatchObject({text:"hello more",sent:"hello",sendKey:KEY});
    vi.stubGlobal("fetch",vi.fn(async()=>json({state:"completed",response:{}})));
    expect(await draftAlreadySent("a")).toBe(true);expect(loadDraft("a")).toBe("more");
  });
});
