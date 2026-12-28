import crypto from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import fs from "node:fs";
import path from "node:path";
import { secretFolder, SYNC_CONTAINER } from "./folder-sync-rules.js";
import { FolderFiles, type ChangeAnswer, type ChangeItem, type FileStat, type Presence, type ReadAnswer, type ReadItem, type Scan, type Skipped, type SyncFolder, type UndoAnswer, type WriteAnswer, type WriteItem } from "./folder-sync-files.js";
import type { WorkerCommand } from "./worker-protocol.js";

// The PC's folder, seen from the server. Lists travel compressed and in pages,
// because one Worker message holds at most 1 MB.
const PAGE_BYTES=600*1024,HELD_MS=10*60_000,LONG_MS=30*60_000,ASK_AGAIN_MS=400;
export type SyncCommand=Extract<WorkerCommand,`workspace.sync.${string}`>;
type Send=(command:SyncCommand,payload:Record<string,unknown>,timeoutMs?:number)=>Promise<unknown>;
type Held={at:number;pages:string[]|null;error:unknown;stop:AbortController};

/** One folder inside a workspace that holds several. Every folder on the way is made here or is a real one. */
function innerFolder(root:string,folder:string){
  const parts=folder.split("/");let current=fs.realpathSync(root);
  if(folder.length>1_000||parts.some(part=>!part||part==="."||part===".."||/[\\\0\uFFFD]/.test(part)||part===SYNC_CONTAINER||part===".git"||secretFolder(part)))throw new Error("Invalid folder.");
  for(const part of parts){
    current=path.join(current,part);const stat=fs.lstatSync(current,{throwIfNoEntry:false});
    if(!stat)fs.mkdirSync(current,{mode:0o700});else if(!stat.isDirectory())throw new Error("Something else is in the place of this folder.");
  }
  return current;
}
/** The Worker's side. */
export class FolderSyncHost{
  private readonly folders=new Map<string,{root:string;files:FolderFiles}>();
  private readonly scans=new Map<string,Held>();
  constructor(private readonly folderOf:(workspaceId:string)=>string){}
  private files(workspaceId:string,folder="",area=""){
    if((folder||area)&&!/^[0-9a-f-]{36}$/.test(area))throw new Error("Invalid folder.");
    const home=this.folderOf(workspaceId),root=folder?innerFolder(home,folder):home,key=JSON.stringify([workspaceId,folder,area]),known=this.folders.get(key);
    if(known?.root===root)return known.files;
    const files=new FolderFiles(root,home,area);this.folders.set(key,{root,files});return files;
  }
  async command(command:string,payload:any):Promise<unknown>{
    for(const[id,item]of this.scans)if(Date.now()-item.at>HELD_MS){item.stop.abort();this.scans.delete(id);}
    const files=this.files(String(payload?.workspaceId??""),String(payload?.folder??""),String(payload?.area??""));
    if(command==="workspace.sync.scan")return this.scan(files,payload);
    if(command==="workspace.sync.hash")return{hashes:await files.hash((payload.paths as unknown[]).map(String))};
    if(command==="workspace.sync.gone")return{items:await files.gone(String(payload.linkId),(payload.paths as unknown[]).map(String))};
    if(command==="workspace.sync.read")return{items:(await files.read(payload.items as ReadItem[])).map(item=>"code" in item?item:{...item,data:item.data.toString("base64")})};
    if(command==="workspace.sync.write")return{items:await files.write(String(payload.runId),(payload.items as Array<Omit<WriteItem,"data">&{data:string}>).map(item=>({...item,data:Buffer.from(String(item.data??""),"base64")})))};
    if(command==="workspace.sync.change")return{items:await files.change(String(payload.runId),payload.items as ChangeItem[])};
    if(command==="workspace.sync.aside")return{items:await files.aside(String(payload.runId),payload.items as ChangeItem[])};
    if(command==="workspace.sync.reference")return files.reference({path:String(payload.path),size:Number(payload.size),mtimeMs:Number(payload.mtimeMs),offset:Number(payload.offset),data:Buffer.from(String(payload.data??""),"base64"),hash:typeof payload.hash==="string"?payload.hash:null});
    if(command==="workspace.sync.settle"){await files.settle(String(payload.linkId));return{settled:true};}
    if(command==="workspace.sync.undo")return files.undo(String(payload.runId),String(payload.undoId));
    throw new Error("Unsupported worker command.");
  }
  /** Reading a large folder takes longer than one request may, so it is asked for again. */
  private scan(files:FolderFiles,payload:any){
    if(payload.cancel){const held=this.scans.get(String(payload.scanId));held?.stop.abort();this.scans.delete(String(payload.scanId));return{cancelled:true};}
    if(!payload.scanId){
      const scanId=crypto.randomUUID(),held:Held={at:Date.now(),pages:null,error:null,stop:new AbortController()};this.scans.set(scanId,held);
      void files.scan(held.stop.signal).then(scan=>{held.pages=scanPages(scan);},error=>{held.error=error??new Error("The folder could not be read.");});
      return{scanId,ready:false};
    }
    const held=this.scans.get(String(payload.scanId));if(!held)throw new Error("The folder list is no longer available.");
    held.at=Date.now();
    if(held.error){this.scans.delete(String(payload.scanId));throw held.error;}
    if(!held.pages)return{scanId:payload.scanId,ready:false};
    const page=Number(payload.page??0),data=held.pages[page];if(data===undefined)throw new Error("The folder list has no such page.");
    if(page===held.pages.length-1)this.scans.delete(String(payload.scanId));
    return{ready:true,pages:held.pages.length,data};
  }
}
function scanPages(scan:Scan){
  const text=gzipSync(JSON.stringify({count:scan.files.size,files:[...scan.files].map(([file,stat])=>[file,stat.size,stat.mtimeMs,stat.mode]),skipped:scan.skipped,freeBytes:scan.freeBytes,linkId:scan.linkId}),{level:1}).toString("base64"),pages:string[]=[];
  for(let index=0;index<text.length;index+=PAGE_BYTES)pages.push(text.slice(index,index+PAGE_BYTES));
  return pages;
}

const incomplete=()=>new Error("The list of the folder arrived incomplete.");
/** `inner` is one folder of a workspace that holds several; `area` keeps its records apart. */
export function workerFolder(workspaceId:string,request:Send,inner?:{folder:string;area:string}):SyncFolder&Required<Pick<SyncFolder,"aside">>{
  const send=async(command:SyncCommand,payload:Record<string,unknown>,timeoutMs?:number)=>await request(command,{workspaceId,...inner,...payload},timeoutMs) as any;
  return{
    async scan(signal){
      const{scanId}=await send("workspace.sync.scan",{});let text="",page=0,pages=1;
      try{
        while(page<pages){
          signal?.throwIfAborted();
          const answer=await send("workspace.sync.scan",{scanId,page});
          if(answer?.ready===false){await new Promise(resolve=>setTimeout(resolve,ASK_AGAIN_MS));continue;}
          if(typeof answer?.data!=="string"||!Number.isInteger(answer.pages)||answer.pages<=page||page&&answer.pages!==pages)throw incomplete();
          text+=answer.data;pages=answer.pages;page++;
        }
      }catch(error){void send("workspace.sync.scan",{scanId,cancel:true}).catch(()=>{});throw error;}
      const value=JSON.parse(gunzipSync(Buffer.from(text,"base64")).toString("utf8")) as{count:number;files:Array<[string,number,number,number]>;skipped:Skipped;freeBytes:number;linkId:string|null};
      // A file missing from a list that broke off would look deleted.
      if(!Array.isArray(value.files)||value.files.length!==value.count||(["secrets","service","folders","links","other","unread"] as const).some(name=>!Array.isArray(value.skipped?.[name])))throw incomplete();
      return{files:new Map<string,FileStat>(value.files.map(([file,size,mtimeMs,mode])=>[file,{size,mtimeMs,mode}])),skipped:value.skipped,freeBytes:value.freeBytes,linkId:value.linkId};
    },
    hash:async paths=>(await send("workspace.sync.hash",{paths},LONG_MS)).hashes as Array<string|null>,
    gone:async(linkId,paths)=>{const items=(await send("workspace.sync.gone",{linkId,paths}))?.items as Presence[];return paths.map((_,index)=>items?.[index]==="missing"||items?.[index]==="there"?items[index]!:"unknown");},
    read:async items=>((await send("workspace.sync.read",{items})).items as any[]).map((item):ReadAnswer=>"code" in item?item:{...item,data:Buffer.from(item.data,"base64")}),
    write:async(runId,items)=>(await send("workspace.sync.write",{runId,items:items.map(item=>({...item,data:item.data.toString("base64")}))},LONG_MS)).items as WriteAnswer[],
    change:async(runId,items)=>(await send("workspace.sync.change",{runId,items})).items as ChangeAnswer[],
    aside:async(runId,items)=>(await send("workspace.sync.aside",{runId,items})).items as ChangeAnswer[],
    settle:async linkId=>{await send("workspace.sync.settle",{linkId},LONG_MS);},
    undo:async(runId,undoId)=>await send("workspace.sync.undo",{runId,undoId},LONG_MS) as UndoAnswer
  };
}
