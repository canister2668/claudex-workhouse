import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { execFile } from "node:child_process";
import { antigravityBinary } from "./antigravity-environment.js";
import { sanitizeSensitiveText } from "./sensitive-data.js";
import type { RuntimeUpdateStatus } from "./runtime-updates.js";

/**
 * Automatic updates for the Workhouse-managed Antigravity CLI (`runtime/bin/agy`).
 *
 * `agy update` is the CLI's own verified updater: it downloads the stable
 * release, checks it, renames the running binary to `agy.<n>.old` and writes
 * the new one in its place, so processes already running keep their inode.
 * Every Workhouse launch sets `AGY_CLI_DISABLE_AUTO_UPDATE`, so without this
 * the install stays on whatever version was first copied in.
 *
 * Only the copy under `runtime/bin` is managed. An explicit
 * `CLAUDEX_WORKHOUSE_ANTIGRAVITY_BINARY` override or a PATH install belongs to
 * the operator and is reported as external.
 */

export const ANTIGRAVITY_UPDATER_URL="https://antigravity-cli-auto-updater-974169037036.us-central1.run.app";

const binaryName=()=>process.platform==="win32"?"agy.exe":"agy";
export const managedAntigravityBinary=(dataRoot:string)=>path.join(dataRoot,"runtime","bin",binaryName());
/** The updater keeps a lock and status file under `$HOME/.gemini`; it gets its
 * own home so it never touches the signed-in Antigravity OAuth home. */
export const antigravityUpdaterHome=(dataRoot:string)=>path.join(dataRoot,"runtime","agy-updater-home");

const versionFromOutput=(output:string)=>output.match(/\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?/)?.[0]??null;
function executable(file:string){try{fs.accessSync(file,fs.constants.X_OK);return fs.statSync(file).isFile();}catch{return false;}}

export function antigravityCliManaged(dataRoot:string,appRoot=dataRoot){
  if(String(process.env.CLAUDEX_WORKHOUSE_ANTIGRAVITY_BINARY??"").trim())return false;
  const managed=managedAntigravityBinary(dataRoot);
  return executable(managed)&&antigravityBinary({root:appRoot,dataRoot})===managed;
}

/** The updater service answers its root with `… Stable Version: 1.5.20. …`. */
export function parseAntigravityStableVersion(body:string){
  return body.match(/stable version:\s*v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/i)?.[1]??null;
}

export async function latestAntigravityVersion(){
  const response=await fetch(ANTIGRAVITY_UPDATER_URL,{headers:{"User-Agent":"Claudex-Workhouse-Runtime-Updater/1"},signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new Error(`Antigravity CLI release check failed (${response.status}).`);
  const version=parseAntigravityStableVersion(await response.text());
  if(!version)throw new Error("Antigravity CLI release response had no stable version.");
  return version;
}

function run(file:string,args:string[],env:NodeJS.ProcessEnv,timeout:number){
  return new Promise<string>((resolve,reject)=>{
    const child=execFile(file,args,{cwd:path.dirname(file),env,timeout,maxBuffer:2*1024*1024,windowsHide:true},(error,stdout,stderr)=>{
      if(error)return reject(new Error(sanitizeSensitiveText(String(stderr||stdout||error.message)).trim().slice(-2000)||"Antigravity CLI update failed."));
      resolve(sanitizeSensitiveText(`${stdout}\n${stderr}`));
    });
    child.stdin?.end();
  });
}

function updaterEnvironment(dataRoot:string):NodeJS.ProcessEnv{
  const home=antigravityUpdaterHome(dataRoot);
  fs.mkdirSync(home,{recursive:true,mode:0o700});
  const{AGY_CLI_DISABLE_AUTO_UPDATE:_disabled,...base}=process.env;
  return{...base,HOME:home,...(process.platform==="win32"?{USERPROFILE:home}:{}),NO_COLOR:"1",TERM:"dumb"};
}

export async function antigravityInstalledVersion(binary:string){
  if(!executable(binary))return null;
  return versionFromOutput(await run(binary,["--version"],{...process.env,AGY_CLI_DISABLE_AUTO_UPDATE:"true",NO_COLOR:"1"},15_000).catch(()=>""));
}

export async function antigravityCliRuntimeStatus(dataRoot:string,appRoot=dataRoot,latest:string|null=null,checkedAt:string|null=null,checkFailed=false):Promise<RuntimeUpdateStatus>{
  const managed=antigravityCliManaged(dataRoot,appRoot),current=managed?await antigravityInstalledVersion(managedAntigravityBinary(dataRoot)):null;
  return{
    provider:"antigravity",name:"Gemini Antigravity CLI",current,latest,
    updateAvailable:current&&latest?current!==latest:null,managed,
    source:checkFailed?"antigravity-updater:check-failed":"antigravity-updater",
    checkedAt,canUpdate:managed,checksum:null,management:"managed",dependsOn:null,configured:Boolean(current),
  };
}

/** Old binaries the updater leaves beside the live one (`agy.<n>.old`). A
 * running task may still map one, but unlinking keeps its inode alive. */
function removeReplacedBinaries(binary:string){
  const directory=path.dirname(binary),prefix=`${path.basename(binary)}.`;
  for(const name of fs.readdirSync(directory))if(name.startsWith(prefix)&&name.endsWith(".old"))try{fs.rmSync(path.join(directory,name),{force:true});}catch{/* still locked on Windows; next update retries */}
}

let updating:Promise<{version:string|null;changed:boolean}>|null=null;

export function applyAntigravityCliUpdate(dataRoot:string,appRoot=dataRoot){
  if(updating)return updating;
  if(!antigravityCliManaged(dataRoot,appRoot))return Promise.reject(Object.assign(new Error("Only the Workhouse-managed Antigravity CLI can be updated."),{statusCode:409}));
  const binary=managedAntigravityBinary(dataRoot);
  updating=(async()=>{
    const before=await antigravityInstalledVersion(binary);
    await run(binary,["update"],updaterEnvironment(dataRoot),10*60_000);
    const after=await antigravityInstalledVersion(binary);
    if(!after)throw new Error("Antigravity CLI did not start after its update.");
    removeReplacedBinaries(binary);
    return{version:after,changed:after!==before};
  })().finally(()=>{updating=null;});
  return updating;
}
