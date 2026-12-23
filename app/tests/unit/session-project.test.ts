import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ClaudeProvider } from "../../src/server/providers/claude.js";
import { localSessionProject } from "../../src/server/providers/session-project.js";

const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
function layout(){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"session-project-"));roots.push(root);
  const main=path.join(root,"main"),worktree=path.join(root,"worktree");fs.mkdirSync(main);fs.mkdirSync(worktree);
  return{root,main,worktree,config:{projects:[{id:"bots",name:"Bots",path:main,realPath:main,enabled:true,error:null}]} as any};
}

describe("follow-up working folder",()=>{
  it("resumes a session in the Workspace it ran in, not the project's main folder",()=>{
    const {main,worktree,config}=layout();
    expect(localSessionProject(config,{projectId:"bots",cwd:worktree,executionHostId:"local"})).toMatchObject({id:"bots",name:"Bots",realPath:worktree});
    expect(localSessionProject(config,{projectId:"bots",cwd:main,executionHostId:"local"})).toBe(config.projects[0]);
  });
  it("falls back to the configured project when the recorded folder is gone or remote",()=>{
    const {root,main,config}=layout();
    expect(localSessionProject(config,{projectId:"bots",cwd:path.join(root,"removed"),executionHostId:"local"})?.realPath).toBe(main);
    expect(localSessionProject(config,{projectId:"bots",cwd:"/remote/only/path",executionHostId:"desk-1"})?.realPath).toBe(main);
    expect(localSessionProject(config,{projectId:"other",cwd:null,executionHostId:"local"})).toBeNull();
  });
  it("keeps the Codex rule of only adopting enabled configured projects",()=>{
    const {worktree,config}=layout();config.projects[0].enabled=false;
    expect(localSessionProject(config,{projectId:"bots",cwd:worktree,executionHostId:"local"},{requireEnabled:true})).toBeNull();
  });
  it("is what the Claude provider uses for follow-up, fork and compaction",()=>{
    const {root,worktree,config}=layout();
    const provider:any=new ClaudeProvider({...config,dataDir:path.join(root,"data")} as any,{} as any);
    expect(provider.sessionProject({projectId:"bots",cwd:worktree,executionHostId:"local",workspaceId:"ws-worktree"}).realPath).toBe(worktree);
  });
});
