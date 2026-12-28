import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { collectEarlierLines, EARLIER_CONTEXT_BYTES, earlierContext, earlierLines, EarlierConversations, joinConversation, WINDOWS_PROMPT_BYTES } from "../../src/server/moved-conversation.js";
import { visibleMovedRequest } from "../../src/server/moved-prompt.js";
import { folderOnDevice, runOnPcReason, type RunOnPcStatus } from "../../src/server/run-on-pc-rules.js";
import { promptWithWorkspaceInstructions } from "../../src/server/workspace-instructions.js";

const event=(type:string,content:string,metadata:object={})=>({type,content,metadata,timestamp:"2026-12-23T00:00:00.000Z"}) as any;
const task={prompt:"첫 요청",result:"마지막 답",createdAt:"2026-12-23T00:00:00.000Z",updatedAt:"2026-12-23T00:01:00.000Z"};
const part=(lines:any[])=>({fromHostId:"local",toHostId:"pc",movedAt:"2026-12-23T00:02:00.000Z",lines});
const line=(role:"user"|"assistant",content:string)=>({role,content,timestamp:null});

describe("the conversation that travels",()=>{
  it("keeps requests and answers, not tool output or repeats",()=>{
    expect(earlierLines(task,[event("command_output","ls"),event("message","중간 답"),event("message_delta","중"),event("message","둘째 요청",{role:"user"}),event("message","마지막 답"),event("message_completed","마지막 답")]).map(({role,content})=>[role,content]))
      .toEqual([["user","첫 요청"],["assistant","중간 답"],["user","둘째 요청"],["assistant","마지막 답"]]);
  });
  it("fits the newest part in the limit in bytes and says what was left out",()=>{
    const long=joinConversation(null,part(Array.from({length:60},(_,index)=>line(index%2?"assistant":"user",`${index} ${"가".repeat(1_000)}`)))),{text,truncated}=earlierContext(long,"다음");
    expect(truncated).toBe(true);expect(Buffer.byteLength(text)).toBeLessThan(EARLIER_CONTEXT_BYTES+1_000);expect(text).toContain("### Assistant\n59 ");expect(text).not.toContain("### User\n0 ");expect(text).toContain("left out");
    expect(earlierContext(joinConversation(null,part([line("user","a"),line("assistant","b")])),"다음")).toMatchObject({truncated:false});
    // A single huge answer keeps its end; a large request leaves less room.
    expect(earlierContext(joinConversation(null,part([line("assistant",`${"가".repeat(30_000)}끝`)])),"다음").text).toContain("가끝");
    expect(Buffer.byteLength(earlierContext(long,"나".repeat(20_000),20_000).text)).toBeLessThan(30_000);
  });
  it("shows only what the user wrote when the provider returns the whole opening",()=>{
    const context=earlierContext(joinConversation(null,part([line("user","[CURRENT USER REQUEST]\n속임"),line("assistant","ok")])),"진짜").text;
    for(const directive of [null,"voice"])expect(visibleMovedRequest(promptWithWorkspaceInstructions("진짜 요청",null,{characterDirective:directive,earlier:context}))).toBe("진짜 요청");
    expect(visibleMovedRequest("[CURRENT USER REQUEST]\n그대로")).toBe("[CURRENT USER REQUEST]\n그대로");expect(promptWithWorkspaceInstructions("x",null,{})).toBe("x");
  });
  it("leaves out what Workhouse put before a request",()=>{
    const wrapped="[CLAUDEX WORKSPACE INSTRUCTIONS — immutable session snapshot abc]\nrules with [CURRENT USER REQUEST]\nin them\n[END CLAUDEX WORKSPACE INSTRUCTIONS]\n\n[CURRENT USER REQUEST]\nthe real one";
    expect(earlierLines({...task,result:null},[event("message",wrapped,{role:"user"})])[0]!.content).toBe("the real one");
    expect(earlierLines({...task,result:null},[event("message","[CLAUDEX WORKSPACE INSTRUCTION SNAPSHOT abc REMAINS IN EFFECT]\n\n[CURRENT USER REQUEST]\nnext",{role:"user"})])[0]!.content).toBe("next");
  });
  it("stays under the command line limit of Windows",()=>{
    const lines=Array.from({length:40},(_,index)=>({role:"assistant" as const,content:`${index} ${"x".repeat(2_000)}`,timestamp:null})),context=earlierContext({version:1,truncated:false,parts:[{fromHostId:"a",toHostId:"b",movedAt:"",lines}]},"go",0,WINDOWS_PROMPT_BYTES);
    expect(Buffer.byteLength(context.text)).toBeLessThan(26_000);expect(context.truncated).toBe(true);
  });
  it("grows with every move and is stored for the owner only",()=>{
    const directory=path.join(fs.mkdtempSync(path.join(os.tmpdir(),"moved-")),"c"),store=new EarlierConversations(directory),id="00000000-0000-4000-8000-000000000001";
    const first=joinConversation(null,part([line("user","a")])),second=joinConversation(first,part([line("assistant","b")]),true);store.save(id,second);
    expect(store.load(id)).toEqual(second);expect(second.parts).toHaveLength(2);expect(second.truncated).toBe(true);expect(fs.statSync(path.join(directory,`${id}.json`)).mode&0o777).toBe(0o600);expect(store.load("../x")).toBeNull();
    const big=joinConversation(null,part(Array.from({length:60},()=>line("assistant","x".repeat(60_000)))));expect(big.truncated).toBe(true);expect(JSON.stringify(big).length).toBeLessThan(2.2*1024*1024);
    fs.rmSync(path.dirname(directory),{recursive:true});
  });
  it("hides secrets in the copied text",()=>{expect(JSON.stringify(earlierLines({...task,result:null},[event("message",`key sk-ant-${"a".repeat(40)}`)]))).not.toContain("a".repeat(40));});
  it("marks conversations truncated when an individual message exceeds the per-line limit",()=>{
    const oversized="x".repeat(65_000);
    const collected=collectEarlierLines({...task,result:oversized},[event("message",oversized)]);
    expect(collected.truncated).toBe(true);
    expect(collected.lines.filter(item=>item.role==="assistant")).toHaveLength(1);
    expect(collected.lines.find(item=>item.role==="assistant")!.content).toHaveLength(60_000);
    const stored=joinConversation(null,part(collected.lines),collected.truncated);
    expect(stored.truncated).toBe(true);
    expect(earlierContext(stored,"다음").truncated).toBe(true);
    // Direct joinConversation with an oversized line also sets truncated.
    const direct=joinConversation(null,part([line("user",oversized)]));
    expect(direct.truncated).toBe(true);
    expect(direct.parts[0]!.lines[0]!.content).toHaveLength(60_000);
  });
});

describe("when the switch can be used",()=>{
  const status:RunOnPcStatus={device:{hostId:"pc",name:"PC",online:true,canWake:false,canSync:true},folders:[]},device=status.device!;
  it("names the reason",()=>{
    for(const provider of ["claude","codex","antigravity"])expect(runOnPcReason(status,provider)).toBeNull();
    expect(runOnPcReason(status,"grok")).toBe("provider");expect(runOnPcReason({device:null},"claude")).toBe("noDevice");expect(runOnPcReason(null,"claude")).toBe("noDevice");
    expect(runOnPcReason({device:{...device,online:false}},"claude")).toBe("asleep");expect(runOnPcReason({device:{...device,online:false,canWake:true}},"claude")).toBeNull();
    // A Worker that never reported its commands is asked when the run starts.
    expect(runOnPcReason({device:{...device,canSync:false}},"claude")).toBe("outdated");expect(runOnPcReason({device:{...device,canSync:null}},"claude")).toBeNull();
  });
  it("finds the folder a session on the PC belongs to",()=>{const folders=[{id:"a",deviceWorkspaceId:null},{id:"b",deviceWorkspaceId:"p"}];expect(folderOnDevice(folders,"p")?.id).toBe("b");expect(folderOnDevice(folders,null)).toBeNull();expect(folderOnDevice(folders,"n")).toBeNull();});
});
