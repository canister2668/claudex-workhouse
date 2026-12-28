import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { heldPlaces } from "./folder-hold.js";
import { SyncStop } from "./folder-sync.js";
import type { PcFolders, PcLink } from "./pc-folders.js";
import type { DeckTask } from "./types.js";

// What a task on the PC may ask the server for: large files of its own folder
// that were held back, and single files from elsewhere in the same workspace,
// for reading. The folder follows from the task and cannot be chosen.
const WAIT_MS=90_000,SHOWN=300;
const name=z.string().trim().min(1).max(1_000).transform(value=>value.replace(/^\.\//,"").replace(/\/+$/,"")||".");
const text=(value:unknown)=>({content:[{type:"text" as const,text:JSON.stringify(value,null,2)}]});
const look={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},copy={readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:false};

export function registerPcFileTools(server:McpServer,folders:PcFolders,source:DeckTask,waitMs=WAIT_MS){
  const links=folders.linksOf(source),link=links[0];if(!link||link.hostId!==source.executionHostId)return;
  // In a tree the working folder is the workspace, so every path begins there.
  const outer=(item:PcLink,file:string)=>item.tree?`${item.path}/${file}`:file;
  const inner=(item:PcLink,file:string)=>!item.tree?file:file==="."||file===item.path||item.path.startsWith(`${file}/`)?".":file.startsWith(`${item.path}/`)?file.slice(item.path.length+1):null;
  /** Goes on after the answer; asking again shows what has arrived. */
  const within=async<T>(job:Promise<T>)=>{
    let timer:NodeJS.Timeout|undefined;
    try{return await Promise.race([job,new Promise<{stillCopying:true;next:string}>(resolve=>{timer=setTimeout(()=>resolve({stillCopying:true,next:"The copy goes on. Call the same tool again to see the result."}),waitMs);})]);}
    catch(error){if(error instanceof SyncStop)throw new Error(error.code==="NO_SPACE"?"There is not enough free space on this computer.":`The files could not be copied (${error.code}). Try again.`);throw error;}
    finally{clearTimeout(timer);job.catch(()=>{});}
  };
  server.tool("pc_left_out_files_list","List large files of this task's working folder that were not copied to this computer and are only on the server. Paths are relative to the working folder. A missing file that is listed here still exists; do not recreate it.",{folder:name.optional().describe("Only files in this folder.")},look,async input=>{
    const all=links.flatMap(item=>folders.held(item).map(file=>({...file,path:outer(item,file.path)}))).filter(item=>!input.folder||input.folder==="."||item.path.startsWith(`${input.folder}/`)).sort((left,right)=>left.path.localeCompare(right.path));
    return text({files:all.slice(0,SHOWN).map(item=>({path:item.path,bytes:item.size})),total:all.length,...(all.length>SHOWN?{folders:heldPlaces(all,40).places}:{})});
  });
  server.tool("pc_left_out_files_fetch","Copy files from pc_left_out_files_list into this task's working folder at their own place. Name files or whole folders, and only what the work needs.",{paths:z.array(name).min(1).max(100)},copy,async input=>text(await within((async()=>{
    const answer={fetched:[] as string[],notFetched:[] as string[],unknown:[] as string[],stillWaiting:0},known=new Set<string>();
    for(const item of links){
      const names=input.paths.flatMap(file=>{const name=inner(item,file);return name===null?[]:[{file,name}];});if(!names.length)continue;
      const part=await folders.fetchHeld(item,[...new Set(names.map(entry=>entry.name))]);
      for(const entry of names)if(!part.unknown.includes(entry.name))known.add(entry.file);
      answer.fetched.push(...part.fetched.map(file=>outer(item,file)));answer.notFetched.push(...part.notFetched.map(file=>outer(item,file)));answer.stillWaiting+=part.stillWaiting;
    }
    answer.unknown=input.paths.filter(file=>!known.has(file));return answer;
  })())));
  server.tool("pc_workspace_files_list","List a folder of the server workspace this task's folder belongs to, also outside the working folder. Secret files, databases, .git and build results are not shown.",{folder:name.optional().describe("Relative to the workspace. Omit for its top folder.")},look,async input=>text(await folders.listWorkspace(link,!input.folder||input.folder==="."?"":input.folder)));
  // The files of one folder alone have no place for a second one beside them.
  if(link.tree)server.tool("pc_workspace_folder_add","Add one more folder of the same server workspace to the folders this task may change. Call it before you edit anything there: the newest files of the server are copied to the same relative place here, and changes go back to the server after the turn. Name the smallest folder that is enough, and only one the request needs. It is refused while another session works in it, and for secret files, databases and folders of services or containers; then do not work around it, go on without it and tell the user. Name the added folders in your answer.",{folder:name.describe("Relative to the workspace, as in pc_workspace_files_list."),create:z.boolean().default(false).describe("Make the folder when it does not exist yet. The folder around it must exist.")},{...copy,openWorldHint:false},async input=>{
    const answer=await within(folders.addFolder(source,input.folder,input.create));if("stillCopying" in answer)return text(answer);
    return text({folder:answer.folder,ready:true,...(answer.already?{note:"This folder belongs to your task already."}:{}),...(answer.held?{largeFilesLeftOnServer:answer.held.files,next:"pc_left_out_files_list shows them."}:{}),...(answer.secrets.length?{leftOut:answer.secrets.slice(0,20)}:{}),
      ...(answer.setAside.length?{setAside:answer.setAside.slice(-5),warning:"Files here that differed from the server were moved there. If you made one of these changes in this turn, make it again."}:{})});
  });
  server.tool("pc_workspace_file_get","Get a read-only copy of one file from elsewhere in the same server workspace. It is placed in .workhouse/reference of the working folder and never goes back to the server; changes to it are lost.",{path:name.describe("Relative to the workspace, as in pc_workspace_files_list.")},copy,async input=>{
    const answer=await within(folders.sendReference(link,input.path));
    return text("place" in answer?{path:answer.place,bytes:answer.bytes,readOnly:true,...(answer.stale?{note:"Another task is changing this file on a computer right now; this copy can be older."}:{})}:answer);
  });
}
