import { describe, expect, it, vi } from "vitest";
import { RequestOutcomes } from "../../src/server/request-outcomes";

const KEY="11111111-1111-4111-8111-111111111111",MESSAGES="/api/tasks/claude/x/messages",none=async()=>null;

describe("RequestOutcomes",()=>{
  it("reports a running request, then its answer, without a stored row",async()=>{
    const outcomes=new RequestOutcomes("owner");
    expect(outcomes.begin(KEY,"me",MESSAGES,"r1")).toBe(true);outcomes.running(KEY);
    expect(await outcomes.lookup(KEY,"me","r1",none)).toEqual({state:"pending"});
    outcomes.settle(KEY,200,JSON.stringify({task:{id:"t"}}));
    expect(await outcomes.lookup(KEY,"me","r1",none)).toEqual({state:"completed",response:{task:{id:"t"}}});
  });
  it("keeps the handler's result when the browser left after the body arrived",async()=>{
    const outcomes=new RequestOutcomes("owner");
    outcomes.begin(KEY,"me",MESSAGES,"r1");outcomes.running(KEY);outcomes.aborted(KEY);
    expect(await outcomes.lookup(KEY,"me","r1",none)).toEqual({state:"pending"});
  });
  it("answers missing once and refuses the late copy, but allows a deliberate retry",async()=>{
    const outcomes=new RequestOutcomes("owner");
    outcomes.begin(KEY,"me",MESSAGES,"r1");outcomes.aborted(KEY);
    expect(await outcomes.lookup(KEY,"me","r1",none)).toEqual({state:"missing"});
    expect(outcomes.begin(KEY,"me",MESSAGES,"r1")).toBe(false);
    expect(outcomes.begin(KEY,"me",MESSAGES,"r2")).toBe(true);
  });
  it("reports the original failure",async()=>{
    const outcomes=new RequestOutcomes("owner");
    outcomes.begin(KEY,"me",MESSAGES,"r1");outcomes.settle(KEY,409,JSON.stringify({error:"no",code:"NO"}));outcomes.settle(KEY,409,undefined);
    expect(await outcomes.lookup(KEY,"me","r1",none)).toEqual({state:"failed",statusCode:409,error:{error:"no",code:"NO"}});
  });
  it("falls back to the stored claim after a restart",async()=>{
    const outcomes=new RequestOutcomes("new-process"),row=(state:string,ownerToken:string,response:unknown=null)=>async()=>({state,response,ownerToken});
    expect(await outcomes.lookup(KEY,"me",null,row("completed","old",{task:{id:"t"}}))).toEqual({state:"completed",response:{task:{id:"t"}}});
    expect(await outcomes.lookup(KEY,"me",null,row("pending","old"))).toEqual({state:"unknown"});
    expect(await outcomes.lookup(KEY,"me",null,row("failed","old",{error:"x",statusCode:502}))).toMatchObject({state:"failed",statusCode:502});
  });
  it("does not keep the body of other writes and does not answer another user",async()=>{
    const outcomes=new RequestOutcomes("owner"),stored=vi.fn(none);
    outcomes.begin(KEY,"me","/api/provider-connections/claude/start","r1");outcomes.settle(KEY,200,JSON.stringify({code:"secret"}));
    expect(await outcomes.lookup(KEY,"me","r1",stored)).toEqual({state:"completed"});
    expect(await outcomes.lookup(KEY,"other","r1",stored)).toEqual({state:"unknown"});
  });
  it("lets the stored claim answer when a repeat was told the original is pending",async()=>{
    const outcomes=new RequestOutcomes("owner");
    outcomes.begin(KEY,"me",MESSAGES,"r2");outcomes.settle(KEY,409,JSON.stringify({code:"REQUEST_PENDING"}));
    expect(await outcomes.lookup(KEY,"me","r2",async()=>({state:"pending",response:null,ownerToken:"owner"}))).toEqual({state:"pending"});
  });
});
