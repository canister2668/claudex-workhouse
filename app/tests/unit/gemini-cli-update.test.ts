import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {afterEach,describe,expect,it} from "vitest";
import {checkGeminiCliCompatibility,geminiCliInUse,geminiCliRuntimeStatus,reachableBundleFiles} from "../../src/server/gemini-cli-update";

const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
function tempRoot(){const root=fs.mkdtempSync(path.join(os.tmpdir(),"gemini-update-"));roots.push(root);return root;}

const fixture=(version:string)=>fs.readFileSync(new URL(`../fixtures/gemini-cli-${version}-wire.txt`,import.meta.url),"utf8");

/** A bundle laid out like the published package: gemini.js → static chunk → dynamic chunk. */
function bundle(install:string,files:Record<string,string>){
  const directory=path.join(install,"node_modules/@google/gemini-cli/bundle");
  fs.mkdirSync(directory,{recursive:true});
  for(const [name,source] of Object.entries(files))fs.writeFileSync(path.join(directory,name),source);
  fs.writeFileSync(path.join(install,"node_modules/@google/gemini-cli/package.json"),JSON.stringify({name:"@google/gemini-cli",version:"0.67.0"}));
  return directory;
}

describe("Gemini CLI automatic update gate",()=>{
  it("follows static and dynamic relative imports from the entry only",()=>{
    const directory=bundle(tempRoot(),{
      "gemini.js":'import "./chunk-A.js";\nconst x=await import("./chunk-B.js");',
      "chunk-A.js":'export * from "./chunk-C.js";',
      "chunk-B.js":"",
      "chunk-C.js":"",
      "chunk-unused.js":""
    });
    expect(reachableBundleFiles(directory).sort()).toEqual(["chunk-A.js","chunk-B.js","chunk-C.js","gemini.js"]);
  });

  it.each(["0.55.1","0.67.0"])("accepts the %s seam in a loaded chunk and ignores unreachable copies",version=>{
    const install=tempRoot();
    bundle(install,{"gemini.js":'import "./chunk-core.js";',"chunk-core.js":fixture(version),"chunk-orphan.js":"function stripToolCallIdPrefixes(contents) {}"});
    expect(checkGeminiCliCompatibility(install)).toMatchObject({ok:true,patched:["chunk-core.js"],failed:[]});
  });

  it("rejects a release whose loaded chunk moved the seam",()=>{
    const install=tempRoot();
    bundle(install,{"gemini.js":'import "./chunk-core.js";',"chunk-core.js":fixture("0.67.0").replace("const finalContents = stripToolCallIdPrefixes(normalizedContents);","const finalContents = stripToolCallIdPrefixes(prepared);")});
    const result=checkGeminiCliCompatibility(install);
    expect(result.ok).toBe(false);
    expect(result.failed).toEqual(["chunk-core.js"]);
  });

  it("rejects a release where no loaded chunk carries the seam",()=>{
    const install=tempRoot();
    bundle(install,{"gemini.js":"console.log(1);"});
    expect(checkGeminiCliCompatibility(install)).toMatchObject({ok:false,patched:[]});
  });

  it("blocks automatic install of a recorded incompatible version until a newer one appears",()=>{
    const dataRoot=tempRoot(),live=path.join(dataRoot,"runtime","gemini-cli");
    bundle(live,{"gemini.js":""});
    fs.writeFileSync(`${live}.rejected.json`,JSON.stringify({version:"0.68.0",reason:"adapter review",at:"now"}));
    const blocked=geminiCliRuntimeStatus(dataRoot,"0.68.0","now");
    expect(blocked).toMatchObject({provider:"gemini-cli",current:"0.67.0",updateAvailable:true,canUpdate:false,source:"workhouse-npm:adapter-review"});
    expect(blocked.fault).toContain("0.68.0");
    expect(geminiCliRuntimeStatus(dataRoot,"0.69.0","now")).toMatchObject({canUpdate:true,fault:null});
  });

  it("detects a running CLI from process command lines",()=>{
    const dataRoot=tempRoot(),proc=tempRoot();
    const entry=path.join(dataRoot,"runtime/gemini-cli/node_modules/@google/gemini-cli/bundle/gemini.js");
    fs.mkdirSync(path.join(proc,"4242"));fs.writeFileSync(path.join(proc,"4242","cmdline"),["node","--import","preload.js",entry,"--prompt","x"].join("\0"));
    fs.mkdirSync(path.join(proc,"4343"));fs.writeFileSync(path.join(proc,"4343","cmdline"),["node","other.js"].join("\0"));
    expect(geminiCliInUse(dataRoot,proc)).toBe(true);
    fs.rmSync(path.join(proc,"4242"),{recursive:true});
    expect(geminiCliInUse(dataRoot,proc)).toBe(false);
  });
});
