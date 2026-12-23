import{describe,expect,it}from"vitest";
import{lastUsedWorkspace,locationBlock,locationGroups,resolveLocation}from"../../src/web/create-location";
const ws=(id:string,hostId:string)=>({id,hostId,projectId:"p",displayName:id});
const hosts=[{id:"pc",displayName:"Studio PC",status:"online"},{id:"local",displayName:"Home NAS",status:"online"}];
const all=[ws("nas-a","local"),ws("nas-b","local"),ws("pc-a","pc"),ws("pc-b","pc")];
const used=(workspaceId:string,updatedAt:string)=>({workspaceId,updatedAt});

describe("new task location",()=>{
  it("groups workspaces under real device names, this server first",()=>{
    expect(locationGroups(hosts,all).map(group=>[group.name,group.workspaces.map(item=>item.id)])).toEqual([["Home NAS",["nas-a","nas-b"]],["Studio PC",["pc-a","pc-b"]]]);
    expect(locationGroups([],[ws("x","gone")])).toMatchObject([{id:"gone",available:true}]);
  });
  it("picks the workspace used last on that device, never one of another device",()=>{
    const tasks=[used("pc-a","2026-01-01"),used("pc-b","2026-01-02"),used("nas-a","2026-01-03")];
    expect(lastUsedWorkspace("pc",all,tasks)?.id).toBe("pc-b");
    expect(lastUsedWorkspace("pc",all,[used("nas-a","2026-01-03")])).toBeNull();
    expect(lastUsedWorkspace("pc",all,[],{pc:"pc-a",local:"nas-a"})?.id).toBe("pc-a");
    expect(lastUsedWorkspace("pc",all,[],{pc:"nas-a"})).toBeNull();
  });
  it("keeps an existing choice and leaves the rest open",()=>{
    expect(resolveLocation("pc-a","local",all,[used("nas-a","2026-01-03")])?.id).toBe("pc-a");
    expect(resolveLocation("removed","pc",all,[])).toBeNull();
    expect(resolveLocation("","local",all,[])).toBeNull();
    expect(resolveLocation("","local",[ws("only","local")],[])?.id).toBe("only");
    expect(resolveLocation("removed","local",[ws("only","local")],[])).toBeNull();
    expect(resolveLocation("","pc",[ws("only","local")],[])).toBeNull();
  });
  it("blocks starting without a workspace or on a device that is away",()=>{
    expect(locationBlock(null,hosts)).toBe("choose");
    expect(locationBlock(all[2],hosts)).toBeNull();
    expect(locationBlock(all[2],[{id:"pc",displayName:"PC",status:"offline"}])).toBe("offline");
    expect(locationBlock(all[2],[])).toBeNull();
  });
});
