import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { execFile } from "node:child_process";
import { GEMINI_CLI_PACKAGE, geminiCliInstalledVersion, geminiCliRuntimeDirectory, resolveGeminiCliEntry } from "./gemini-cli-runtime.js";
import { patchGeminiWireSource } from "./gemini-cli-wire.js";
import { sanitizeSensitiveText } from "./sensitive-data.js";
import type { RuntimeUpdateStatus } from "./runtime-updates.js";

/**
 * Automatic updates for the Workhouse-managed Gemini CLI (`runtime/gemini-cli`).
 *
 * The CLI has no self-updater, and Workhouse patches its bundle in memory at a
 * fail-closed seam (`gemini-cli-wire.ts`). An upstream release that moves that
 * seam would make every Vertex Agent launch refuse to send a request, which is
 * what 0.55.1 → 0.67.0 did. So an update is installed into a staging directory,
 * the seam is checked against every bundle file the CLI can actually load, and
 * only a compatible release replaces the live install. An incompatible release
 * is recorded and not retried until a newer one appears.
 */

export const GEMINI_CLI_RUNTIME_ID="gemini-cli" as const;
const BUNDLE_RELATIVE=path.join("node_modules","@google","gemini-cli","bundle");
const SEAM_MARKER="function stripToolCallIdPrefixes(contents)";

type Rejection={version:string;reason:string;at:string};
export type GeminiCliCompatibility={ok:boolean;patched:string[];failed:string[];reason:string|null};

export const geminiCliStagingDirectory=(dataRoot:string)=>`${geminiCliRuntimeDirectory(dataRoot)}.staging`;
export const geminiCliPreviousDirectory=(dataRoot:string)=>`${geminiCliRuntimeDirectory(dataRoot)}.previous`;
const rejectionFile=(dataRoot:string)=>`${geminiCliRuntimeDirectory(dataRoot)}.rejected.json`;

let updating=false;

export function readGeminiCliRejection(dataRoot:string):Rejection|null{
  try{
    const value=JSON.parse(fs.readFileSync(rejectionFile(dataRoot),"utf8"));
    return typeof value?.version==="string"?{version:value.version,reason:String(value.reason??""),at:String(value.at??"")}:null;
  }catch{return null;}
}

function writeRejection(dataRoot:string,value:Rejection){
  fs.writeFileSync(rejectionFile(dataRoot),`${JSON.stringify(value,null,2)}\n`,{mode:0o600});
}

/** The managed install is the only one Workhouse may replace: an explicit
 * `CLAUDEX_WORKHOUSE_GEMINI_CLI` override or a PATH install belongs to the operator. */
export function geminiCliManaged(dataRoot:string){
  if(String(process.env.CLAUDEX_WORKHOUSE_GEMINI_CLI??"").trim())return false;
  const entry=resolveGeminiCliEntry(dataRoot);
  return entry?.kind==="bundle"&&entry.entry===path.join(geminiCliRuntimeDirectory(dataRoot),BUNDLE_RELATIVE,"gemini.js");
}

/** Bundle files reachable from `gemini.js` through static and dynamic relative imports. */
export function reachableBundleFiles(bundleDirectory:string,entry="gemini.js"){
  const seen=new Set<string>(),stack=[entry];
  const pattern=/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["']\.\/([^"']+\.js)["']/g;
  while(stack.length){
    const name=stack.pop()!;
    if(seen.has(name))continue;
    let source:string;
    try{source=fs.readFileSync(path.join(bundleDirectory,name),"utf8");}catch{continue;}
    seen.add(name);
    for(const match of source.matchAll(pattern))if(!seen.has(match[1]))stack.push(match[1]);
  }
  return [...seen];
}

/** Runs the exact in-memory seam patch the preload applies against every
 * loadable bundle file that carries the seam. */
export function checkGeminiCliCompatibility(installDirectory:string):GeminiCliCompatibility{
  const bundle=path.join(installDirectory,BUNDLE_RELATIVE);
  if(!fs.existsSync(path.join(bundle,"gemini.js")))return{ok:false,patched:[],failed:[],reason:"The Gemini CLI bundle entry is missing."};
  const patched:string[]=[],failed:string[]=[];
  for(const name of reachableBundleFiles(bundle)){
    const source=fs.readFileSync(path.join(bundle,name),"utf8");
    if(!source.includes(SEAM_MARKER))continue;
    try{if(patchGeminiWireSource(source)!==source)patched.push(name);else failed.push(name);}
    catch{failed.push(name);}
  }
  if(failed.length)return{ok:false,patched,failed,reason:"The Gemini CLI wire format changed; the Workhouse compatibility adapter needs review."};
  if(!patched.length)return{ok:false,patched,failed,reason:"No loadable Gemini CLI bundle file carries the known compatibility seam."};
  return{ok:true,patched,failed,reason:null};
}

/** A swap under a running CLI would move the files its pending dynamic imports
 * resolve against, so the update waits until no managed CLI process is alive. */
export function geminiCliInUse(dataRoot:string,procRoot="/proc"){
  const marker=path.join(geminiCliRuntimeDirectory(dataRoot),BUNDLE_RELATIVE);
  let entries:string[];
  try{entries=fs.readdirSync(procRoot);}catch{return false;}
  for(const entry of entries){
    if(!/^\d+$/.test(entry)||Number(entry)===process.pid)continue;
    try{if(fs.readFileSync(path.join(procRoot,entry,"cmdline"),"utf8").split("\0").some(arg=>arg.startsWith(marker)))return true;}catch{/* exited or not readable */}
  }
  return false;
}

export async function latestGeminiCliVersion(){
  const response=await fetch(`https://registry.npmjs.org/${GEMINI_CLI_PACKAGE.replace("/","%2f")}/latest`,{headers:{Accept:"application/json","User-Agent":"Claudex-Workhouse-Runtime-Updater/1"},signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new Error(`Gemini CLI release check failed (${response.status}).`);
  const version=(await response.json() as any)?.version;
  if(typeof version!=="string"||!/^\d+\.\d+\.\d+$/.test(version))throw new Error("Gemini CLI release response had an invalid version.");
  return version;
}

export function geminiCliRuntimeStatus(dataRoot:string,latest:string|null=null,checkedAt:string|null=null,checkFailed=false):RuntimeUpdateStatus{
  const managed=geminiCliManaged(dataRoot),current=geminiCliInstalledVersion(dataRoot);
  const rejection=readGeminiCliRejection(dataRoot),blocked=Boolean(latest&&rejection?.version===latest);
  const source=checkFailed?"workhouse-npm:check-failed":blocked?"workhouse-npm:adapter-review":managed?"workhouse-npm":current?"external-override":"not-installed";
  return{
    provider:GEMINI_CLI_RUNTIME_ID,name:"Gemini CLI",current,latest,
    updateAvailable:current&&latest?current!==latest:null,managed,source,checkedAt,
    canUpdate:managed&&!blocked,checksum:null,management:"managed",dependsOn:null,configured:Boolean(current),
    fault:blocked?`Gemini CLI ${latest}: ${rejection!.reason}`:null,
  };
}

function npm(args:string[],cwd:string){
  const windows=process.platform==="win32";
  return new Promise<void>((resolve,reject)=>execFile(windows?"npm.cmd":"npm",args,{cwd,timeout:10*60_000,maxBuffer:4*1024*1024,windowsHide:true,shell:windows},(error,_stdout,stderr)=>{
    if(error)return reject(new Error(sanitizeSensitiveText(String(stderr||error.message)).trim().slice(-1500)));
    resolve();
  }));
}

/**
 * Stage, verify, then swap. The previous install is kept beside the live one
 * for rollback. Throws a 409 while a CLI is running so the coordinator retries
 * on its next interval instead of reporting a failure.
 */
export async function applyGeminiCliUpdate(dataRoot:string,version?:string){
  if(updating)throw Object.assign(new Error("Gemini CLI update is already running."),{statusCode:409});
  if(!geminiCliManaged(dataRoot))throw Object.assign(new Error("Only the Workhouse-managed Gemini CLI can be updated."),{statusCode:409});
  updating=true;
  const live=geminiCliRuntimeDirectory(dataRoot),staging=geminiCliStagingDirectory(dataRoot),previous=geminiCliPreviousDirectory(dataRoot);
  try{
    const target=version??await latestGeminiCliVersion();
    if(geminiCliInstalledVersion(dataRoot)===target)return{version:target,changed:false};
    if(geminiCliInUse(dataRoot))throw Object.assign(new Error("A Gemini CLI task is running; the update will retry later."),{statusCode:409});
    fs.rmSync(staging,{recursive:true,force:true});
    fs.mkdirSync(staging,{recursive:true,mode:0o700});
    fs.writeFileSync(path.join(staging,"package.json"),`${JSON.stringify({name:"claudex-workhouse-gemini-cli-runtime",private:true,version:"1.0.0"},null,2)}\n`,{mode:0o600});
    await npm(["install",`${GEMINI_CLI_PACKAGE}@${target}`,"--no-audit","--no-fund","--omit=dev"],staging);
    const compatibility=checkGeminiCliCompatibility(staging);
    if(!compatibility.ok){
      fs.rmSync(staging,{recursive:true,force:true});
      writeRejection(dataRoot,{version:target,reason:compatibility.reason??"incompatible",at:new Date().toISOString()});
      throw Object.assign(new Error(`Gemini CLI ${target} was not installed: ${compatibility.reason}`),{code:"GEMINI_CLI_COMPATIBILITY_UNSUPPORTED"});
    }
    if(geminiCliInUse(dataRoot))throw Object.assign(new Error("A Gemini CLI task started during the update; it will retry later."),{statusCode:409});
    fs.rmSync(previous,{recursive:true,force:true});
    fs.renameSync(live,previous);
    try{fs.renameSync(staging,live);}
    catch(error){fs.renameSync(previous,live);throw error;}
    fs.rmSync(rejectionFile(dataRoot),{force:true});
    return{version:target,changed:true};
  }finally{
    updating=false;
    if(fs.existsSync(staging)&&fs.existsSync(live))fs.rmSync(staging,{recursive:true,force:true});
  }
}
