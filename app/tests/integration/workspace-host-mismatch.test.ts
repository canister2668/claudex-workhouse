import{describe,expect,it}from"vitest";
import{HostWorkspaceManager}from"../../src/server/host-workspaces.js";
import{CollaborationOrchestrator}from"../../src/server/collaboration/orchestrator.js";

// Every create route resolves its workspace through one of these two checks.
const db:any={getWorkspace:async(id:string)=>id==="pc-one"?{id,projectId:"p",hostId:"pc",archivedAt:null}:null,getHost:async(id:string)=>({id,status:"online"})};
describe("a workspace of another device",()=>{
  it("is refused for a single task and a reservation",async()=>{
    const manager=new HostWorkspaceManager({} as any,db);
    await expect(manager.requireWorkspace("pc-one","local")).rejects.toMatchObject({statusCode:409,code:"WORKSPACE_HOST_MISMATCH"});
    await expect(manager.requireWorkspace("pc-one","pc")).resolves.toMatchObject({id:"pc-one"});
  });
  it("is refused for a review or a conversation",async()=>{
    const orchestrator=Object.create(CollaborationOrchestrator.prototype);orchestrator.db=db;
    const participants=["codex","claude"].map(provider=>({provider,executionHostId:"local",workspaceId:"pc-one",permissionMode:"read",automationLevel:"read"}));
    await expect(orchestrator.create({mode:"review",primaryProvider:"codex",participants})).rejects.toMatchObject({statusCode:409,code:"WORKSPACE_HOST_MISMATCH"});
  });
});
