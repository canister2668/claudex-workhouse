import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ArtifactRegistry } from "../../src/server/artifact-registry.js";
import { ensureTaskTempDirectory } from "../../src/server/workspace-temp.js";

const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});

describe("ArtifactRegistry",()=>{
  it("records only canonical Workhouse task temp directories and reconciles missing paths",async()=>{
    const root=fs.mkdtempSync(path.join(process.cwd(),".artifact-registry-test-"));roots.push(root);
    const rows:any[]=[];
    const db={
      listManagedArtifacts:async()=>rows.filter(item=>!item.removedAt).map(item=>({...item})),
      managedArtifactUsage:async()=>[],
      upsertManagedArtifact:async(item:any)=>{const index=rows.findIndex(row=>row.id===item.id);if(index<0)rows.push({...item});else rows[index]={...rows[index],...item};return item;},
      upsertManagedArtifacts:async(items:any[])=>{for(const item of items){const index=rows.findIndex(row=>row.id===item.id);if(index<0)rows.push({...item});else rows[index]={...rows[index],...item};}return items.length;}
    } as any;
    const task={id:"codex:deck:test",provider:"codex",projectId:"project",workspaceId:"workspace",executionHostId:"local",owned:true,ownership:"claudex-workhouse",createdAt:"2026-08-05T00:00:00.000Z",metadata:{tempDirectory:ensureTaskTempDirectory(root,"workspace","codex","codex:deck:test")}} as any;
    const workspace={id:"workspace",displayName:"Project A",hostId:"local"} as any;
    const registry=new ArtifactRegistry(db,root);
    const first=await registry.reconcile([task],[workspace]);
    expect(first.summary).toMatchObject({total:1,present:1,missing:0,changed:0});
    expect(first.entries[0]).toMatchObject({workspaceName:"Project A",kind:"task-temp",status:"present"});
    expect(first.entries[0]).not.toHaveProperty("path");
    fs.rmSync(task.metadata.tempDirectory,{recursive:true,force:true});
    const second=await registry.reconcile([task],[workspace]);
    expect(second.summary).toMatchObject({total:0,present:0,missing:0,changed:0});
    expect(second.closed).toBe(1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({status:"missing-on-disk",removedAt:expect.any(String)});
  });

  const fixture=()=>{
    const root=fs.mkdtempSync(path.join(process.cwd(),".artifact-registry-test-"));roots.push(root);
    const rows:any[]=[],usage={known:true,active:0,lastActivityAt:"2026-08-05T00:00:00.000Z",sessionKey:"codex:thread"};
    const db={
      managedArtifactUsage:async(ids:string[])=>ids.map(id=>({id,...usage})),
      listManagedArtifacts:async(limit=5000)=>rows.filter(item=>!item.removedAt).slice(0,limit).map(item=>({...item})),
      upsertManagedArtifacts:async(items:any[])=>{for(const item of items){const found=rows.find(row=>row.id===item.id);if(found)Object.assign(found,item);else rows.push({...item});}return items.length;}
    } as any;
    const task={id:"codex:deck:test",provider:"codex",threadId:"thread",status:"completed",updatedAt:"2026-08-05T00:00:00.000Z",projectId:"project",workspaceId:"workspace",executionHostId:"local",owned:true,ownership:"claudex-workhouse",createdAt:"2026-08-05T00:00:00.000Z",metadata:{tempDirectory:ensureTaskTempDirectory(root,"workspace","codex","codex:deck:test")}} as any;
    return{root,rows,db,task,usage,registry:new ArtifactRegistry(db,root)};
  };

  it("sets a three-day expiry for finished tasks only and never shortens a longer one",async()=>{
    const{rows,task,usage,registry}=fixture();
    usage.active=1;
    await registry.reconcile([task],[]);
    expect(rows[0].expiresAt).toBeUndefined();
    usage.active=0;
    // A recorded folder keeps its schedule after its task leaves the recent task list.
    await registry.reconcile([],[]);
    expect(rows[0]).toMatchObject({state:"active",sessionKey:"codex:thread",expiresAt:"2026-08-08T00:00:00.000Z",realPath:task.metadata.tempDirectory});
    rows[0].expiresAt="2026-09-01T00:00:00.000Z";
    await registry.reconcile([task],[]);
    expect(rows[0].expiresAt).toBe("2026-09-01T00:00:00.000Z");
  });

  it("keeps the recorded identity when a folder is replaced",async()=>{
    const{root,rows,task,registry}=fixture(),target=task.metadata.tempDirectory;
    await registry.reconcile([task],[]);
    const inode=rows[0].inodeId;
    fs.renameSync(target,path.join(root,"moved"));fs.mkdirSync(target);
    await registry.reconcile([task],[]);
    await registry.reconcile([task],[]);
    expect(rows[0]).toMatchObject({status:"identity-changed",inodeId:inode});
  });

  it("does not close rows while the storage root is unavailable",async()=>{
    const{root,rows,task,registry}=fixture();
    await registry.reconcile([task],[]);
    fs.renameSync(root,`${root}-away`);roots.push(`${root}-away`);
    expect((await registry.reconcile([task],[])).closed).toBe(0);
    expect(rows[0].removedAt).toBeNull();
  });

  it("ignores a task metadata path outside its issued temp directory",async()=>{
    const root=fs.mkdtempSync(path.join(process.cwd(),".artifact-registry-test-"));roots.push(root);
    const db={listManagedArtifacts:async()=>[],managedArtifactUsage:async()=>[],upsertManagedArtifact:async()=>{throw new Error("must not persist");},upsertManagedArtifacts:async()=>{throw new Error("must not persist");}} as any;
    const task={id:"claude:test",provider:"claude",projectId:"project",workspaceId:"workspace",executionHostId:"local",owned:true,ownership:"claudex-workhouse",createdAt:"2026-08-05T00:00:00.000Z",metadata:{tempDirectory:path.join(root,"untrusted")}} as any;
    const result=await new ArtifactRegistry(db,root).reconcile([task],[]);
    expect(result.entries).toEqual([]);
  });
});
