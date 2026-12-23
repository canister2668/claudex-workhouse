import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DeckDatabase } from "../../src/server/db/client.js";

const roots:string[]=[],open:DeckDatabase[]=[];
afterEach(async()=>{for(const db of open.splice(0))await db.close();for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
const temporary=()=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),"artifact-ledger-"));roots.push(root);return path.join(root,"deck.sqlite");};
const start=(file:string)=>{const db=new DeckDatabase(path.resolve("src/server/db/sqlite-worker.py"),file);open.push(db);return db;};
const sql=(file:string,text:string)=>execFileSync("sqlite3",[file],{input:text,encoding:"utf8"}).trim();
const row=(id:string,extra:Record<string,unknown>={})=>({id,hostId:"local",workspaceId:"ws",taskId:`task-${id}`,provider:"codex",kind:"task-temp",path:`/x/${id}`,deviceId:"1",inodeId:"2",sizeBytes:1,status:"present",createdAt:"2026-01-01T00:00:00.000Z",verifiedAt:null,removedAt:null,...extra});
const now="2026-02-01T00:00:00.000Z",old="2026-01-05T00:00:00.000Z";

describe("managed artifact ledger",()=>{
  it("keeps the expiry and pin when a later save omits them",async()=>{
    const db=start(temporary());
    await db.upsertManagedArtifacts([row("a",{state:"active",expiresAt:old,pinned:true,sessionKey:"codex:t",realPath:"/x/a"})]);
    await db.upsertManagedArtifacts([row("a",{sizeBytes:9,createdAt:"2030-01-01T00:00:00.000Z"})]);
    expect(await db.upsertManagedArtifact({id:"a",status:"identity-changed"})).toMatchObject({expiresAt:old,pinned:1,sessionKey:"codex:t",realPath:"/x/a",sizeBytes:9,status:"identity-changed",path:"/x/a",createdAt:"2026-01-01T00:00:00.000Z"});
    expect(await db.upsertManagedArtifact({id:"a",expiresAt:null})).toMatchObject({expiresAt:null,pinned:1});
  });

  it("lists live rows and pages through expired ones",async()=>{
    const db=start(temporary()),active={state:"active",expiresAt:old};
    await db.upsertManagedArtifacts([row("a",active),row("b",active),row("c",{...active,pinned:1}),row("d",{...active,removedAt:old}),row("e",{state:"active"}),row("f",{expiresAt:old}),row("g",{state:"active",expiresAt:"2027-01-01T00:00:00.000Z"})]);
    expect((await db.listManagedArtifacts()).map(item=>item.id).sort()).toEqual(["a","b","c","e","f","g"]);
    const first=await db.listExpiredManagedArtifacts(now,null,1);
    expect(first.map(item=>item.id)).toEqual(["a"]);
    expect((await db.listExpiredManagedArtifacts(now,{expiresAt:first[0].expiresAt,id:first[0].id})).map(item=>item.id)).toEqual(["b"]);
  });

  it("reports activity of the whole session, not just the task that made the folder",async()=>{
    const file=temporary(),db=start(file);
    await db.upsertManagedArtifacts([row("a"),row("b"),row("c",{taskId:"other",sessionKey:"codex:thread"}),row("d",{workspaceId:"busy"})]);
    sql(file,`PRAGMA foreign_keys=OFF;
INSERT INTO tasks(id,provider,native_id,thread_id,project_id,title,prompt,status,created_at,updated_at,log,owned) VALUES
('task-a','codex','a','thread','p','','','completed','2026-01-01','2026-01-02','',1),
('later','codex','l','thread','p','','','waiting','2026-01-03','2026-01-04','',1),
('task-d','codex','d','solo','p','','','failed','2026-01-01','2026-01-02','',1);
INSERT INTO session_message_queue(id,provider,thread_id,source_task_id,prompt,status,created_at,updated_at) VALUES('q','codex','thread','later','x','queued','2026-01-04','2026-01-04');`);
    expect(await db.managedArtifactUsage(["a","b","c","d","none"])).toEqual([
      {id:"a",sessionKey:"codex:thread",known:true,active:1,lastActivityAt:"2026-01-04",queuedMessages:1,reservations:0},
      {id:"b",sessionKey:null,known:false,active:0,lastActivityAt:null,queuedMessages:0,reservations:0},
      {id:"c",sessionKey:"codex:thread",known:true,active:1,lastActivityAt:"2026-01-04",queuedMessages:1,reservations:0},
      {id:"d",sessionKey:"codex:solo",known:true,active:0,lastActivityAt:"2026-01-02",queuedMessages:0,reservations:0}
    ]);
  });

  it("adds the columns to an existing database and still accepts writes from the previous version",async()=>{
    const file=temporary();
    await start(file).ping(60_000);await open.pop()!.close();
    const added=["state","session_key","project_key","label","expires_at","pinned","real_path","trash_path","trashed_at","purge_after","last_error"];
    sql(file,`DROP INDEX managed_artifacts_expiry_idx;DROP INDEX managed_artifacts_live_idx;${added.map(name=>`ALTER TABLE managed_artifacts DROP COLUMN ${name};`).join("")}DELETE FROM schema_migrations WHERE version=23;
INSERT INTO managed_artifacts(id,host_id,workspace_id,task_id,provider,kind,path,size_bytes,status,created_at) VALUES('old','local','ws','t','codex','task-temp','/x/old',1,'present','2026-01-01');`);
    const db=start(file);
    expect(await db.listManagedArtifacts()).toEqual([expect.objectContaining({id:"old",state:null,expiresAt:null,pinned:null})]);
    expect(await db.listExpiredManagedArtifacts(now)).toEqual([]);
    // The previous version writes every column it finds and passes NULL for unknown ones.
    expect(sql(file,`UPDATE managed_artifacts SET ${added.map(name=>`${name}=NULL`).join(",")} WHERE id='old';SELECT COUNT(*) FROM pragma_table_info('managed_artifacts') WHERE name IN (${added.map(name=>`'${name}'`).join(",")}) AND "notnull"=0;`)).toBe("11");
    expect(sql(file,"SELECT COUNT(*) FROM schema_migrations WHERE version=23;")).toBe("1");
  });
});
