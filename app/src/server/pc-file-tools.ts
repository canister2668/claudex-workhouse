import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { heldPlaces } from "./folder-hold.js";
import { SyncStop } from "./folder-sync.js";
import type { PcFolders } from "./pc-folders.js";
import type { DeckTask } from "./types.js";

// What a task on the PC may ask the server for: large files of its own folder
// that were held back, and single files from elsewhere in the same workspace,
// for reading. The folder follows from the task and cannot be chosen.
const WAIT_MS=90_000,SHOWN=300;
const name=z.string().trim().min(1).max(1_000).transform(value=>value.replace(/^\.\//,"").replace(/\/+$/,"")||".");
const text=(value:unknown)=>({content:[{type:"text" as const,text:JSON.stringify(value,null,2)}]});
const look={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},copy={readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false};

export function registerPcFileTools(server:McpServer,folders:PcFolders,source:DeckTask,waitMs=WAIT_MS){
  const link=folders.onDevice(source.workspaceId);if(!link||link.hostId!==source.executionHostId)return;
  /** Goes on after the answer; asking again shows what has arrived. */
  const within=async<T>(job:Promise<T>)=>{
    let timer:NodeJS.Timeout|undefined;
    try{return await Promise.race([job,new Promise<{stillCopying:true;next:string}>(resolve=>{timer=setTimeout(()=>resolve({stillCopying:true,next:"The copy goes on. Call the same tool again to see the result."}),waitMs);})]);}
    catch(error){if(error instanceof SyncStop)throw new Error(error.code==="NO_SPACE"?"There is not enough free space on this computer.":`The files could not be copied (${error.code}). Try again.`);throw error;}
    finally{clearTimeout(timer);job.catch(()=>{});}
  };
  server.tool("pc_left_out_files_list","List large files of this task's working folder that were not copied to this computer and are only on the server. Paths are relative to the working folder. A missing file that is listed here still exists; do not recreate it.",{folder:name.optional().describe("Only files in this folder.")},look,async input=>{
    const all=folders.held(link).filter(item=>!input.folder||input.folder==="."||item.path.startsWith(`${input.folder}/`)).sort((left,right)=>left.path.localeCompare(right.path));
    return text({files:all.slice(0,SHOWN).map(item=>({path:item.path,bytes:item.size})),total:all.length,...(all.length>SHOWN?{folders:heldPlaces(all,40).places}:{})});
  });
  server.tool("pc_left_out_files_fetch","Copy files from pc_left_out_files_list into this task's working folder at their own place. Name files or whole folders, and only what the work needs.",{paths:z.array(name).min(1).max(100)},copy,async input=>text(await within(folders.fetchHeld(link,input.paths))));
  server.tool("pc_workspace_files_list","List a folder of the server workspace this task's folder belongs to, also outside the working folder. Secret files, databases, .git and build results are not shown.",{folder:name.optional().describe("Relative to the workspace. Omit for its top folder.")},look,async input=>text(await folders.listWorkspace(link,!input.folder||input.folder==="."?"":input.folder)));
  server.tool("pc_workspace_file_get","Get a read-only copy of one file from elsewhere in the same server workspace. It is placed in .workhouse/reference of the working folder and never goes back to the server; changes to it are lost.",{path:name.describe("Relative to the workspace, as in pc_workspace_files_list.")},copy,async input=>{
    const answer=await within(folders.sendReference(link,input.path));
    return text("place" in answer?{path:answer.place,bytes:answer.bytes,readOnly:true,...(answer.stale?{note:"Another task is changing this file on a computer right now; this copy can be older."}:{})}:answer);
  });
}
