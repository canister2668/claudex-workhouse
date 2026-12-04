import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {afterEach,expect,it,vi} from "vitest";
import {CodexProvider} from "../../src/server/providers/codex.js";
import {DeckDatabase} from "../../src/server/db/client.js";
import * as native from "../../src/server/codex/app-server.js";

const roots:string[]=[];
afterEach(()=>{vi.restoreAllMocks();for(const root of roots.splice(0))rmSync(root,{recursive:true,force:true});});

function setup(){
  const root=mkdtempSync(join(tmpdir(),"session-search-"));roots.push(root);
  const db={listCodexThreads:vi.fn(async()=>[{title:"타이틀",threadId:"one",preview:""}])};
  vi.spyOn(native,"codexAppServerPoolWarm").mockReturnValue(true);
  const rpc=vi.spyOn(native,"withCodexAppServer");
  const provider=new CodexProvider({root,dataDir:root,projects:[]} as any,db as any);
  return {db,rpc,provider};
}

it("shares native misses and the fallback read, then cools down native search",async()=>{
  const {db,rpc,provider}=setup();
  rpc.mockRejectedValue(new Error("timeout"));
  const results=await Promise.all([provider.searchThreads("타이"),provider.searchThreads("타이")]);
  for(const page of results)expect(page.results).toHaveLength(1);
  expect(db.listCodexThreads).toHaveBeenCalledTimes(1);
  expect((await provider.searchThreads("틀")).fallback).toBe(true);
  expect(rpc).toHaveBeenCalledTimes(1);
});

it("skips fallback DB work for a disconnected caller",async()=>{
  const {db,rpc,provider}=setup();
  rpc.mockRejectedValue(new Error("timeout"));
  await provider.searchThreads("타이",null,50,()=>true);
  expect(db.listCodexThreads).not.toHaveBeenCalled();
});

it("returns matching persisted sessions from an isolated SQLite worker when native search is cold",async()=>{
  const root=mkdtempSync(join(tmpdir(),"session-search-db-"));roots.push(root);
  const db=new DeckDatabase(join(process.cwd(),"src/server/db/sqlite-worker.py"),join(root,"test.sqlite"));
  try {
    await db.ping(60_000);
    await db.upsertCodexThread({threadId:"thread-one",title:"타이틀",preview:"example",status:"completed",archived:false,
      source:"cx",ownership:"external",createdAt:"2026-11-28",updatedAt:"2026-11-28"});
    const provider=new CodexProvider({root,dataDir:root,projects:[]} as any,db);
    vi.spyOn(native,"codexAppServerPoolWarm").mockReturnValue(false);
    expect(await provider.searchThreads("타이")).toMatchObject({results:[{threadId:"thread-one"}],fallback:true});
    expect((await provider.searchThreads("missing")).results).toEqual([]);
  } finally {await db.close();}
});
