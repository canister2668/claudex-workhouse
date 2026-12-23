import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { folderName } from "../folder-sync-rules.js";
import type { WorkerConfig, WorkerRoot, WorkerWorkspace } from "./config.js";

// The one place on this computer for work that comes from the server. This
// computer decides where it is; the server can only ask for a folder in it.
const MARK=".claudex-workhouse-space";
const fault=(code:string,message:string)=>({ok:false as const,code,message});
export const spaceFolder=(environment:NodeJS.ProcessEnv=process.env,home=os.homedir())=>path.resolve(environment.CLAUDEX_WORKHOUSE_SPACE?.trim()||path.join(home,"workhouse"));

export function ensureSpace(config:WorkerConfig,folder=spaceFolder()):WorkerRoot|null{
  const stat=fs.lstatSync(folder,{throwIfNoEntry:false}),mark=path.join(folder,MARK),known=config.roots.find(item=>item.canonicalPath===folder);
  // A folder that already holds something of the owner is not taken over.
  if(stat&&(!stat.isDirectory()||!known&&!fs.existsSync(mark)&&fs.readdirSync(folder).length))return null;
  if(!stat)fs.mkdirSync(folder,{mode:0o700});
  const real=fs.realpathSync(folder);
  if(real===fs.realpathSync(os.homedir())||path.dirname(real)===real)return null;
  if(!fs.existsSync(mark))fs.writeFileSync(mark,"Made by Claudex Workhouse for work that comes from the server.\n",{mode:0o600,flag:"wx"});
  const root=known??config.roots.find(item=>item.canonicalPath===real);
  if(root){root.space=true;return root;}
  const made:WorkerRoot={id:crypto.randomUUID(),displayName:"Workhouse",canonicalPath:real,allowCreate:true,allowRegister:true,allowClone:true,allowDelete:false,space:true};
  config.roots.push(made);return made;
}

/** Finds or makes the folder for one link. Nothing existing is reused unless it is already registered. */
export function prepareSpaceWorkspace(config:WorkerConfig,payload:any,hostId:string){
  const existing=typeof payload?.workspaceId==="string"?config.workspaces.find(item=>item.id===payload.workspaceId):undefined;
  if(existing&&fs.lstatSync(existing.canonicalPath,{throwIfNoEntry:false})?.isDirectory())return{ok:true as const,workspace:existing,root:publicRoot(config.roots.find(item=>item.id===existing.rootId)!,hostId)};
  const projectId=String(payload?.projectId??""),displayName=String(payload?.displayName??"").trim().slice(0,100);
  if(!projectId||!displayName)throw new Error("The workspace description is incomplete.");
  const root=ensureSpace(config);if(!root)return fault("SPACE_TAKEN","The folder for work from the server is already used for something else.");
  // Removed by hand: the same place is made again, so the workspace keeps its ID.
  if(existing&&path.dirname(existing.canonicalPath)===root.canonicalPath){fs.mkdirSync(existing.canonicalPath,{mode:0o700});return{ok:true as const,workspace:existing,root:publicRoot(root,hostId)};}
  const base=folderName(String(payload?.folderName??displayName));
  for(let number=1;number<1_000;number++){
    const canonicalPath=path.join(root.canonicalPath,number===1?base:`${base} ${number}`);
    try{fs.mkdirSync(canonicalPath,{mode:0o700});}catch(error){if((error as NodeJS.ErrnoException).code==="EEXIST")continue;throw error;}
    const at=new Date().toISOString(),workspace:WorkerWorkspace={id:crypto.randomUUID(),projectId,hostId,rootId:root.id,relativePath:path.basename(canonicalPath),canonicalPath,displayName,workspaceType:"empty",createdAt:at,updatedAt:at};
    config.workspaces.push(workspace);return{ok:true as const,workspace,root:publicRoot(root,hostId)};
  }
  throw new Error("No free workspace folder name.");
}
const publicRoot=({space:_space,...root}:WorkerRoot,hostId:string)=>({...root,hostId,createdAt:new Date().toISOString(),verifiedAt:new Date().toISOString(),disabledAt:null});
