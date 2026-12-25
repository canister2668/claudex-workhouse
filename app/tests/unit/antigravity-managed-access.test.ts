import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { antigravityManagedArguments } from "../../src/server/antigravity-managed-access.js";

const roots:string[]=[];afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
function setup(help:string,settings?:string){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"agy-access-"));roots.push(root);const directory=path.join(root,"task"),home=path.join(root,"home"),binary=path.join(root,"agy");
  fs.mkdirSync(directory);fs.mkdirSync(path.join(home,".gemini","antigravity-cli"),{recursive:true});fs.writeFileSync(binary,`#!/bin/sh\necho "${help}"\n`,{mode:0o755});
  if(settings!==undefined)fs.writeFileSync(path.join(home,".gemini","antigravity-cli","settings.json"),settings);
  return{directory,home,binary,file:path.join(directory,"settings.json")};
}
describe("Gemini access to managed sessions on a PC",()=>{
  it("adds only our tools to the owner's own rules, for this run",()=>{
    const f=setup("  --settings   Settings for this session",JSON.stringify({model:"x",permissions:{allow:["command(git)"],deny:["mcp(other/*)"]}}));
    expect(antigravityManagedArguments({...f,fullAccess:false})).toEqual(["--add-dir",f.directory,"--settings",f.file]);
    expect(JSON.parse(fs.readFileSync(f.file,"utf8"))).toEqual({permissions:{allow:["command(git)","mcp(claudex-workhouse/*)"],deny:["mcp(other/*)"]}});
  });
  it("passes no rule with full access, to an older CLI, or over rules it cannot read",()=>{
    const f=setup("  --settings   Settings");expect(antigravityManagedArguments({...f,fullAccess:true})).toEqual(["--add-dir",f.directory]);
    const old=setup("  --model   Model");expect(antigravityManagedArguments({...old,fullAccess:false})).toEqual(["--add-dir",old.directory]);
    const broken=setup("  --settings   Settings","{not json");expect(antigravityManagedArguments({...broken,fullAccess:false})).toEqual(["--add-dir",broken.directory]);
    expect(antigravityManagedArguments({...f,directory:"",fullAccess:false})).toEqual([]);
  });
});
