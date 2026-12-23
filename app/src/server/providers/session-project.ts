import fs from "node:fs";
import path from "node:path";
import type { AppConfig } from "../config.js";
import type { DeckTask, ProjectConfig } from "../types.js";

const isDirectory=(value:string)=>{try{return fs.statSync(value).isDirectory();}catch{return false;}};

// A session belongs to the folder it ran in. One project can own several
// Workspaces (the main checkout, worktrees, extra registered folders), so the
// project's configured path is only a fallback: resuming a session from a
// different folder loses its transcript (Claude, compatible CLIs) or edits the
// wrong checkout (Codex).
export function localSessionProject(config:Pick<AppConfig,"projects">,task:Pick<DeckTask,"projectId"|"cwd"|"executionHostId">,options:{requireEnabled?:boolean}={}):ProjectConfig|null{
  const configured=config.projects.find(item=>item.id===task.projectId&&(!options.requireEnabled||item.enabled))??null;
  if(options.requireEnabled&&!configured)return null;
  const local=!task.executionHostId||task.executionHostId==="local";
  if(local&&task.cwd&&isDirectory(task.cwd)){
    if(configured&&path.resolve(configured.realPath)===path.resolve(task.cwd))return configured;
    return{id:task.projectId,name:configured?.name??task.cwd,path:task.cwd,realPath:task.cwd,enabled:true,error:null};
  }
  return configured;
}
