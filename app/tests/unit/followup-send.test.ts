import {get} from "svelte/store";
import {beforeEach,describe,expect,it,vi} from "vitest";
import {activeTurnStartedAt} from "../../src/web/task-progress.js";

const values=new Map<string,string>();
const load=async()=>{vi.resetModules();return import("../../src/web/followup-send.js");};
beforeEach(()=>{values.clear();vi.stubGlobal("localStorage",{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>void values.set(key,value),removeItem:(key:string)=>void values.delete(key)});});

describe("a follow-up between the press and the answer",()=>{
  it("starts once per input and leaves the other inputs alone",async()=>{
    const send=await load();
    expect(send.beginFollowup("a","start",5)).toBe(true);expect(send.beginFollowup("a","queue")).toBe(false);
    expect(get(send.followupSends)).toEqual({a:{kind:"start",since:5}});expect(send.isFollowupSending("b")).toBe(false);
    expect(send.beginFollowup("b","queue")).toBe(true);send.endFollowup("a");expect(Object.keys(get(send.followupSends))).toEqual(["b"]);
  });
  it("keeps the reason across a reload until the next send",async()=>{
    const first=await load();first.failFollowup("a",new Error("locked"));first.failFollowup("b",Object.assign(new Error("unknown"),{code:"REQUEST_OUTCOME_UNKNOWN"}));
    const second=await load();expect(get(second.followupFailures)).toEqual({a:{reason:"locked"},b:{reason:"unknown",uncertain:true}});
    second.beginFollowup("a","start");expect(get(second.followupFailures)).not.toHaveProperty("a");second.clearFollowupFailure("b");
    expect(get((await load()).followupFailures)).toEqual({});
  });
  it("follows an input whose session just learned its thread id, and survives broken storage",async()=>{
    values.set("deck-followup-failures",'{"x":5,"y":{"reason":"kept"}}');
    const send=await load();expect(get(send.followupFailures)).toEqual({y:{reason:"kept"}});
    send.beginFollowup("old","start",1);send.moveFollowup("old","new");expect(get(send.followupSends)).toEqual({new:{kind:"start",since:1}});
  });
  it("counts a new turn from its own start while only the request before is shown",()=>{
    const events=[{type:"message",content:"before",timestamp:"2026-12-25T00:00:00.000Z",metadata:{role:"user"}}] as any,now=Date.parse("2026-12-25T01:00:00.000Z");
    expect(activeTurnStartedAt(events,"2026-12-25T00:57:00.000Z",now)).toBe(Date.parse("2026-12-25T00:57:00.000Z"));
    expect(activeTurnStartedAt(events,"2026-12-24T00:00:00.000Z",now)).toBe(Date.parse("2026-12-25T00:00:00.000Z"));
  });
});
