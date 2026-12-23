import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach,beforeEach,describe,expect,it,vi } from "vitest";
import { ClaudeProvider } from "../../src/server/providers/claude.js";
import type { DeckTask } from "../../src/server/types.js";

const originalHome=process.env.HOME;let root="";
beforeEach(()=>{root=fs.mkdtempSync(path.join(os.tmpdir(),"claudex-workhouse-claude-scan-"));process.env.HOME=path.join(root,"home");});
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();process.env.HOME=originalHome;fs.rmSync(root,{recursive:true,force:true});});

const owned=(sessionId:string,updatedAt="2026-01-01T00:00:00.000Z")=>({id:`claude:${sessionId}`,provider:"claude",nativeId:sessionId,threadId:sessionId,providerSessionId:sessionId,projectId:"project",title:"Task",prompt:"",status:"completed",createdAt:updatedAt,updatedAt,owned:true,ownership:"claudex-workhouse"} as unknown as DeckTask);
function setup(db:Record<string,unknown>={}){
  const provider=new ClaudeProvider({root,dataDir:path.join(root,"data"),claudeBinary:path.join(root,"missing-claude"),commandTimeoutMs:1000,commandOutputLimit:1000,projects:[]} as any,{deleteExternalTaskMirror:async()=>false,...db} as any);
  return provider as any;
}

describe("Claude session scan",()=>{
  it("follows ownership changes without sorting the task list for every question",()=>{
    const provider=setup();provider.warmTaskSnapshot([owned("a"),{...owned("external"),owned:false}]);
    const sorted=vi.spyOn(provider.taskSnapshot,"current");
    expect(["a","b","external"].map(id=>provider.ownsSession(id))).toEqual([true,false,false]);
    provider.taskSnapshot.applyAll([owned("b")]);expect(provider.ownsSession("b")).toBe(true);
    provider.taskSnapshot.remove("claude:a");expect(provider.ownsSession("a")).toBe(false);
    const index=provider.ownedSessions();expect(provider.ownedSessions()).toBe(index);
    expect(sorted).not.toHaveBeenCalled();
  });

  it("lets other work run while it walks a large session store",async()=>{
    const ids=Array.from({length:350},(_,index)=>`session-${index}`),store=path.join(root,"home",".claude","projects","-work");
    fs.mkdirSync(store,{recursive:true});for(const id of ids)fs.writeFileSync(path.join(store,`${id}.jsonl`),"{}\n");
    const upsertTask=vi.fn(),provider=setup({upsertTask});provider.warmTaskSnapshot(ids.map(id=>owned(id)));
    const immediate=vi.spyOn(globalThis,"setImmediate");
    await provider.refreshTaskList([],"all");
    expect(immediate.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(upsertTask).not.toHaveBeenCalled();
  });

  it("rests three times as long as a scan took, from 5 seconds up to two minutes",async()=>{
    vi.useFakeTimers();const provider=setup();let duration=10_000;
    const scan=vi.spyOn(provider,"refreshTaskList").mockImplementation(()=>new Promise<void>(resolve=>setTimeout(resolve,duration)));
    const poll=()=>provider.scheduleTaskListRefresh([]);
    poll();poll();expect(scan).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    await vi.advanceTimersByTimeAsync(29_000);poll();expect(scan).toHaveBeenCalledTimes(1);
    duration=100;await vi.advanceTimersByTimeAsync(1_000);poll();expect(scan).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(4_900);poll();expect(scan).toHaveBeenCalledTimes(2);
    duration=600_000;await vi.advanceTimersByTimeAsync(100);poll();expect(scan).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(600_000);await vi.advanceTimersByTimeAsync(119_000);poll();expect(scan).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(1_000);poll();expect(scan).toHaveBeenCalledTimes(4);
  });
});
