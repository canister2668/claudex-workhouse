import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { liesIn } from "./container-mounts.js";
import type { PcFresh } from "./pc-projects.js";

// Some work begins with the newest published version and not with a folder that
// is there already. The owner names a script of the workspace that fetches it.
// It runs here, on the server, in a new folder, and sees no settings of ours.
const LIMIT_MS=90_000,SCRIPT=/\.(?:cjs|mjs|js)$/;
const fault=(code:string,message:string)=>Object.assign(new Error(message),{code,statusCode:409});
const dayOf=(now:Date)=>`${now.getFullYear()}${String(now.getMonth()+1).padStart(2,"0")}${String(now.getDate()).padStart(2,"0")}`;

/** Makes the folder and fills it. Gives its place relative to the workspace. */
export async function makeFresh(root:string,fresh:PcFresh,now=new Date()){
  const refused=()=>fault("PC_FRESH_SCRIPT","The script for the newest version is not a script of this workspace.");
  const[name="",...args]=fresh.command.trim().split(/\s+/);let script:string;
  try{script=fs.realpathSync(path.resolve(root,name));}catch{throw refused();}
  if(!liesIn(root,script)||!SCRIPT.test(script)||!fs.statSync(script).isFile()||args.some(item=>!/^[\w.:=-]{1,200}$/.test(item)))throw refused();
  const above=path.posix.dirname(fresh.prefix),parent=path.join(root,above);
  if(fs.realpathSync(parent)!==parent)throw fault("FOLDER_NOT_ALLOWED","This folder cannot be used.");
  let folder="";
  for(let number=1;!folder;number++){
    if(number>99)throw fault("PC_FRESH_FAILED","No free name for a new folder.");
    const at=`${fresh.prefix}-${dayOf(now)}${number===1?"":`-${number}`}`;
    try{fs.mkdirSync(path.join(root,at));folder=at;}catch(error){if((error as NodeJS.ErrnoException).code!=="EEXIST")throw error;}
  }
  const full=path.join(root,folder);
  try{
    await new Promise<void>((resolve,reject)=>execFile(process.execPath,[script,...args],{cwd:full,timeout:LIMIT_MS,maxBuffer:4*1024*1024,windowsHide:true,env:{PATH:process.env.PATH??"",HOME:process.env.HOME??"",LANG:"C.UTF-8"}},error=>error?reject(error):resolve()));
    if(!fs.readdirSync(full).length)throw new Error("Nothing arrived.");
  }catch{
    // Half a version is left for the owner to see; an empty folder is of no use.
    try{fs.rmdirSync(full);}catch{/* not empty */}
    throw fault("PC_FRESH_FAILED","The newest version could not be fetched. Nothing was started.");
  }
  return folder;
}
