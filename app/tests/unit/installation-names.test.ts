import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {afterEach,describe,expect,it,vi} from "vitest";
import {loadInstallationNames,parseInstallationNames} from "../../src/server/installation-names.js";
import {TempStorageManager} from "../../src/server/temp-storage.js";

const NONE={tempCleanupPrefixes:[],collaborationFolders:[]};
const roots:string[]=[];
const root=()=>{const value=fs.mkdtempSync(path.join(os.tmpdir(),"installation-names-"));roots.push(value);return value;};
afterEach(()=>{for(const value of roots.splice(0))fs.rmSync(value,{recursive:true,force:true});});

describe("installation names",()=>{
  it("keeps valid entries in order and drops only the ones that do not fit",()=>{
    expect(parseInstallationNames({
      tempCleanupPrefixes:["Project-A","project-a","","a","  ","../x","b*c",7,null,"lab."],
      collaborationFolders:[{alias:"b",projectId:"project-b"},{alias:"b",projectId:"again"},{alias:"shared",projectId:"x"},{alias:"workhouse",projectId:"x"},{alias:"Bad",projectId:"x"},{alias:"c"},null,"d",{alias:"a",projectId:"project-a",extra:1}],
      other:true
    })).toEqual({tempCleanupPrefixes:["project-a","lab."],collaborationFolders:[{alias:"b",projectId:"project-b"},{alias:"a",projectId:"project-a"}]});
    for(const value of [undefined,null,3,"x",[],{},{tempCleanupPrefixes:"project",collaborationFolders:{alias:"a"}}])expect(parseInstallationNames(value)).toEqual(NONE);
  });

  it("starts without names when the file is missing, broken or not a file",()=>{
    const data=root(),file=path.join(data,"config","installation-names.json"),warn=vi.fn();
    expect(loadInstallationNames(data,warn)).toEqual(NONE);expect(warn).not.toHaveBeenCalled();
    fs.mkdirSync(path.dirname(file));
    for(const content of ["",'{"tempCleanupPrefixes":["secret-name",]}',"x".repeat(70*1024)]){fs.writeFileSync(file,content);expect(loadInstallationNames(data,warn)).toEqual(NONE);}
    expect(warn).toHaveBeenCalledTimes(3);expect(String(warn.mock.calls)).not.toContain("secret-name");
    fs.writeFileSync(file,'\uFEFF{"tempCleanupPrefixes":["lab-"]}');expect(loadInstallationNames(data,warn).tempCleanupPrefixes).toEqual(["lab-"]);
    fs.rmSync(file);fs.mkdirSync(file);expect(loadInstallationNames(data,warn)).toEqual(NONE);
  });

  it("cleans up entries of a configured prefix only, and none for an empty list",async()=>{
    const deletable=async(sessionPrefixes?:string[])=>{
      const temp=root();for(const name of ["Lab-old","label","notes","task-1"]){fs.writeFileSync(path.join(temp,name),"x");fs.utimesSync(path.join(temp,name),1,1);}
      const manager=new TempStorageManager({root:temp,workhouseRoot:temp,recentGraceMs:0,openNames:()=>new Set(),sessionPrefixes});
      const overview=await manager.overview([]),chosen=overview.entries.filter(item=>item.deletable);
      const other=overview.entries.find(item=>item.name==="Lab-old")!,result=await manager.remove([other.id]);
      expect(result.deleted.length).toBe(sessionPrefixes?.includes("lab-")?1:0);
      return chosen.map(item=>item.name).sort();
    };
    expect(await deletable(["lab-"])).toEqual(["Lab-old","task-1"]);
    for(const empty of [undefined,[],[""]])expect(await deletable(empty)).toEqual(["task-1"]);
  });
});
