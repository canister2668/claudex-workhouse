import { describe,expect,it } from "vitest";
import { ProviderTaskSnapshotCache,lastKnownProviderRows,reconcileTaskSnapshot,removeProviderSessionRows,replaceProviderTaskRows,shouldSettleTaskLease,storedRowsForFailedProviders,upsertTaskRows } from "../../src/server/provider-task-snapshot.js";

const task=(id:string,provider:"codex"|"claude",updatedAt:string)=>({id,provider,status:"running",updatedAt} as any);

describe("provider task snapshot publication",()=>{
  it("replaces only the requested provider without erasing the other provider",()=>{
    const current=[task("codex-old","codex","2026-01-01T00:00:00.000Z"),task("claude-old","claude","2026-01-02T00:00:00.000Z")];
    expect(replaceProviderTaskRows(current,"claude",[task("claude-new","claude","2026-01-03T00:00:00.000Z")]).map(item=>item.id)).toEqual(["claude-new","codex-old"]);
  });

  it("publishes a newly created task into the existing in-memory snapshot",()=>{
    const current=[task("claude-old","claude","2026-01-01T00:00:00.000Z")];
    const rows=upsertTaskRows(current,[task("codex-running","codex","2026-01-02T00:00:00.000Z")]);
    expect(rows.map(item=>item.id)).toEqual(["codex-running","claude-old"]);
  });

  it("removes every task row belonging to a deleted provider session",()=>{
    const rows=[{...task("codex-one","codex","2026-01-03T00:00:00.000Z"),threadId:"thread-a"},{...task("codex-two","codex","2026-01-02T00:00:00.000Z"),threadId:"thread-a"},{...task("claude-one","claude","2026-01-01T00:00:00.000Z"),threadId:"thread-a"}] as any;
    expect(removeProviderSessionRows(rows,"codex","thread-a").map(item=>item.id)).toEqual(["claude-one"]);
  });

  it("settles leases only for an observed active to terminal transition",()=>{
    const running=task("codex-task","codex","2026-01-01T00:00:00.000Z"),stopped={...running,status:"stopped"} as any;
    expect(shouldSettleTaskLease(running,stopped)).toBe(true);
    expect(shouldSettleTaskLease(stopped,stopped)).toBe(false);
    expect(shouldSettleTaskLease(undefined,stopped)).toBe(false);
  });

  it("replays create and stop mutations that land during synchronization",()=>{
    const old=task("codex-old","codex","2026-01-01T00:00:00.000Z"),created=task("codex-created","codex","2026-01-03T00:00:00.000Z"),stopped={...old,status:"stopped",updatedAt:"2026-01-04T00:00:00.000Z"} as any;
    const rows=reconcileTaskSnapshot([old],[old],undefined,[{kind:"upsert",task:created},{kind:"upsert",task:stopped}]);
    expect(rows.map(item=>[item.id,item.status])).toEqual([["codex-old","stopped"],["codex-created","running"]]);
  });

  it("replays a session deletion that lands during synchronization",()=>{
    const deleted={...task("codex-deleted","codex","2026-01-03T00:00:00.000Z"),threadId:"thread-delete"} as any,kept={...task("claude-kept","claude","2026-01-02T00:00:00.000Z"),threadId:"thread-delete"} as any;
    const rows=reconcileTaskSnapshot([deleted,kept],[deleted,kept],undefined,[{kind:"delete-session",provider:"codex",threadId:"thread-delete"}]);
    expect(rows.map(item=>item.id)).toEqual(["claude-kept"]);
  });

  it("replays a single task deletion without removing its session siblings",()=>{
    const removed={...task("codex-removed","codex","2026-01-03T00:00:00.000Z"),threadId:"thread-a"} as any,kept={...task("codex-kept","codex","2026-01-02T00:00:00.000Z"),threadId:"thread-a"} as any;
    const rows=reconcileTaskSnapshot([removed,kept],[removed,kept],undefined,[{kind:"delete-task",provider:"codex",taskId:"codex-removed"}]);
    expect(rows.map(item=>item.id)).toEqual(["codex-kept"]);
  });
});

describe("task list while a provider does not answer",()=>{
  const codex=task("codex-last","codex","2026-01-01T00:00:00.000Z"),claude=task("claude-last","claude","2026-01-02T00:00:00.000Z");

  it("shows only the failed provider's last published rows, without reading the database",async()=>{
    let reads=0;
    const result=await storedRowsForFailedProviders([claude,codex],["codex"],async()=>{reads++;return[];});
    expect(result).toEqual({ok:true,value:[codex]});expect(reads).toBe(0);
    // The same objects: publishing them again must not look like a change.
    expect(lastKnownProviderRows([claude,codex],["codex"])[0]).toBe(codex);
  });

  it("reads nothing when every provider answered",async()=>{
    let reads=0;
    expect(await storedRowsForFailedProviders([claude],[],async()=>{reads++;return[claude];})).toEqual({ok:true,value:[]});expect(reads).toBe(0);
  });

  it("reads the database while nothing has been published, and reports its failure",async()=>{
    expect(await storedRowsForFailedProviders([],["codex"],async()=>[codex])).toEqual({ok:true,value:[codex]});
    const error=new Error("busy");
    expect(await storedRowsForFailedProviders([],["codex"],async()=>{throw error;})).toEqual({ok:false,error});
  });

  it("keeps the failed provider's rows next to fresh ones and replays a stop and a deletion that landed meanwhile",async()=>{
    const other=task("codex-gone","codex","2026-01-01T00:00:00.000Z"),fresh=task("claude-new","claude","2026-01-03T00:00:00.000Z"),current=[claude,codex,other];
    const stored=await storedRowsForFailedProviders(current,["codex"],async()=>[]);if(!stored.ok)throw stored.error;
    const rows=reconcileTaskSnapshot(current,[...stored.value,fresh],undefined,[{kind:"upsert",task:{...codex,status:"stopped"}},{kind:"delete-task",provider:"codex",taskId:"codex-gone"}]);
    expect(rows.map(item=>[item.id,item.status])).toEqual([["claude-new","running"],["codex-last","stopped"]]);
  });
});

describe("provider task snapshot cache",()=>{
  it("changes its version only when cached rows change",async()=>{
    let now=0,delta:any[]=[];const originalNow=Date.now;Date.now=()=>now;
    try{
      const one=task("one","claude","2026-01-01T00:00:00.000Z"),two=task("two","claude","2026-01-02T00:00:00.000Z");
      const cache=new ProviderTaskSnapshotCache({listProviderTasks:async()=>[one],listProviderTasksSince:async()=>delta,listProviderTaskIds:async()=>["two"]},"claude",100);
      let last=cache.version;const changed=()=>{const next=cache.version,moved=next!==last;last=next;return moved;};
      await cache.load();expect(changed()).toBe(true);
      await cache.load();cache.applyAll([]);cache.remove("missing");cache.current();expect(changed()).toBe(false);
      delta=[two];await cache.load();expect(changed()).toBe(true);
      delta=[];now=101;await cache.load();expect(changed()).toBe(true);
      expect([...cache.values()].map(item=>item.id)).toEqual(["two"]);
      cache.applyAll([one]);expect(changed()).toBe(true);
      cache.remove("one");expect(changed()).toBe(true);
      cache.prime([]);expect(changed()).toBe(true);
      cache.invalidate();await cache.load();expect(changed()).toBe(true);
    }finally{Date.now=originalNow;}
  });

  it("uses id-only reconciliation instead of periodically reloading task bodies",async()=>{
    let fullReads=0,idReads=0,now=0;
    const originalNow=Date.now;Date.now=()=>now;
    try{
      const old=task("old","claude","2026-01-01T00:00:00.000Z"),created=task("created","claude","2026-01-02T00:00:00.000Z");
      const store={listProviderTasks:async()=>{fullReads++;return[old];},listProviderTasksSince:async()=>[created],listProviderTaskIds:async()=>{idReads++;return[created.id];}};
      const cache=new ProviderTaskSnapshotCache(store,"claude",100);cache.prime([old]);now=101;
      expect((await cache.load()).map(item=>item.id)).toEqual(["created"]);
      expect({fullReads,idReads}).toEqual({fullReads:0,idReads:1});
    }finally{Date.now=originalNow;}
  });

  it("keeps an empty primed cache on delta reads",async()=>{
    let fullReads=0;
    const created=task("created","claude","2026-01-02T00:00:00.000Z"),store={listProviderTasks:async()=>{fullReads++;return[];},listProviderTasksSince:async(_provider:string,since:string)=>{expect(since).toBe("");return[created];},listProviderTaskIds:async()=>[created.id]};
    const cache=new ProviderTaskSnapshotCache(store,"claude");cache.prime([]);
    expect((await cache.load()).map(item=>item.id)).toEqual(["created"]);expect(fullReads).toBe(0);
  });
});
