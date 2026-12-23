import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CodexProvider } from "../../src/server/providers/codex.js";

describe("Codex worker diagnostic persistence", () => {
  it("releases a dead pending launch without a snapshot, keeping a live launch pending",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"codex-start-"));
    try{
      const provider=new CodexProvider({dataDir:root,root,projects:[]} as any,{upsertTask:async(row:unknown)=>row} as any);
      const task:any={id:"codex:deck:start",commandMarker:"claudex-workhouse-codex:start",provider:"codex",status:"pending",pid:process.pid};
      expect(await provider.getTask(task)).toBe(task);
      expect(await provider.getTask({...task,pid:null})).toMatchObject({status:"failed",metadata:{interruptionCause:"worker-process-lost"}});
    }finally{fs.rmSync(root,{recursive:true,force:true});}
  });
  it("does not cache a terminal state until the database confirms the transition",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"codex-retry-"));
    try{
      let attempts=0;
      const db={upsertTask:async(row:unknown)=>{if(++attempts===1)throw new Error("DB busy");return row;}};
      const provider:any=new CodexProvider({dataDir:root,root,projects:[]} as any,db as any);
      const task={id:"codex:deck:retry",provider:"codex",status:"running",updatedAt:"2026-10-08T00:00:00.000Z"};
      provider.processMatchesWorker=()=>true;
      fs.writeFileSync(path.join(root,"codex-jobs","codex_deck_retry.json"),JSON.stringify({status:"completed",updatedAt:"2026-10-08T00:01:00.000Z"}));
      expect((await provider.refreshWorker(task)).status).toBe("running");
      expect((await provider.refreshWorker(task)).status).toBe("completed");
      expect(attempts).toBe(2);
    }finally{fs.rmSync(root,{recursive:true,force:true});}
  });
  it.each([
    {status:"failed",providerError:{codexErrorCode:"httpConnectionFailed",upstreamHttpStatus:503}},
    {status:"completed",providerError:null}
  ])("publishes the worker's diagnostic state for $status", async state => {
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"codex-diagnostics-"));
    try {
      const db={upsertTask:async (row:unknown)=>row};
      const provider=new CodexProvider({dataDir:root,root,projects:[]} as any,db as any);
      const task:any={id:"codex:deck:diagnostics",provider:"codex",status:"running",threadId:null,updatedAt:"2026-10-08T00:00:00.000Z",metadata:{providerError:{codexErrorCode:"serverOverloaded"}}};
      fs.writeFileSync(path.join(root,"codex-jobs","codex_deck_diagnostics.json"),JSON.stringify({...state,updatedAt:"2026-10-08T00:01:00.000Z",error:state.status==="failed"?"upstream unavailable":null}));
      const refreshed=await (provider as any).refreshWorker(task);
      expect(refreshed.status).toBe(state.status);
      expect(refreshed.metadata.providerError).toEqual(state.providerError);
    } finally {
      fs.rmSync(root,{recursive:true,force:true});
    }
  });
});
