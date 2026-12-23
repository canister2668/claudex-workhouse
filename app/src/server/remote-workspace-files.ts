// SPDX-License-Identifier: AGPL-3.0-only
// This file is part of Claudex Workhouse.

// Reads files of a workspace that lives on a PC Worker for the previews. It uses
// only the read commands every released Worker already has, so a PC does not need
// a new Worker for its images and HTML pages to show up here.
import crypto from "node:crypto";
import path from "node:path";
import {z} from "zod";
import {assertHtmlPreviewFile,decodeHtmlPreview,HTML_PREVIEW_FILE_BYTES,HTML_PREVIEW_TOTAL_BYTES,type HtmlPreviewFile,type HtmlPreviewFiles} from "./html-preview-files.js";
import {readPreviewImages} from "./html-preview-images.js";
import {buildHtmlRun} from "./html-preview-run.js";
import {isGitMetadataPath} from "./workspace-file-edit.js";
import {MAX_HTML_PREVIEW_BYTES} from "./workspace-limits.js";
import type {WorkerCommand} from "./worker-protocol.js";

export type RemoteWorkspace={id:string;hostId:string};
export type RemoteFile={value:Buffer;name:string;relativePath:string;modifiedAt:string};
type WorkerRequest=(hostId:string,command:WorkerCommand,payload:unknown)=>Promise<unknown>;

const CHUNK_BYTES=256*1024,CACHE_BYTES=64*1024*1024,PAGE_FILES=400,PAGE_FOLDERS=40,ROUNDS=6,PARALLEL=4;
// Pieces asked for ahead, for all files of one PC together: enough to hide the round trip, and little
// enough (1 MB) that a command sent during a large download waits only for a moment.
const AHEAD=4;
const EMBEDDABLE=/\.(?:png|jpe?g|gif|webp|avif|svg|css|m?js|woff2?|ttf|otf)$/i;
/** Null unless the text is exactly what these bytes encode to. A pattern over it takes ten times as long as decoding. */
function fromBase64(text:string){const value=Buffer.from(text,"base64");return value.toString("base64")===text?value:null;}
const preparedSchema=z.object({transferId:z.string().uuid(),name:z.string().min(1).max(512),relativePath:z.string().min(1).max(4096),size:z.number().int().min(0),modifiedAt:z.string().datetime()});
const chunkSchema=z.object({offset:z.number().int().min(0),dataBase64:z.string().max(400000),done:z.boolean()});
const listingSchema=z.object({current:z.object({id:z.string()}),entries:z.array(z.object({id:z.string(),name:z.string(),type:z.string()}))});

const failure=(message:string,statusCode:number,code:string)=>Object.assign(new Error(message),{statusCode,code});
const slashes=(value:string)=>value.replace(/\\/g,"/");

const codeOf=(error:unknown)=>String((error as {code?:unknown}|null)?.code);
const GENERAL_FAILURES=new Set(["WORKSPACE_OPERATION_FAILED","PROVIDER_OPERATION_FAILED","WORKER_COMMAND_FAILED"]);
const unsupported=()=>failure("The Worker on this PC is too old to send files.",409,"WORKER_FILES_UNSUPPORTED");

/** Workers report most file problems as one general code; the reason is in the text. */
function remoteFileError(error:unknown){
  const message=error instanceof Error?error.message:String(error);
  if(codeOf(error)==="SYMLINK_EDIT_BLOCKED")return failure("Symbolic links are not exposed.",403,"WORKSPACE_FILE_SYMLINK");
  if(!GENERAL_FAILURES.has(codeOf(error)))return error;
  if(/\bENOENT\b|\bENOTDIR\b/.test(message))return failure("Workspace file not found.",404,"WORKSPACE_FILE_NOT_FOUND");
  if(/\bEACCES\b|\bEPERM\b/.test(message))return failure("The Worker may not read this file.",403,"WORKSPACE_FILE_UNREADABLE");
  if(/path escape/i.test(message))return failure("Workspace file path escape rejected.",403,"WORKSPACE_FILE_PATH_ESCAPE");
  return error;
}

export class RemoteWorkspaceFiles{
  private cache=new Map<string,Buffer>();
  private cached=0;
  private reading=new Map<string,number>();
  /** `commands` is what the Worker says it can do, or null when it has not said. Asked only after a failure. */
  constructor(private send:WorkerRequest,private commands:(hostId:string)=>Promise<string[]|null>){}

  async request(workspace:RemoteWorkspace,command:WorkerCommand,payload:Record<string,unknown>){
    try{return await this.send(workspace.hostId,command,payload);}catch(error){throw remoteFileError(error);}
  }
  /** Opens a file on the Worker. The caller reads it to the end or cancels it. */
  async open(workspace:RemoteWorkspace,relativePath:string){
    try{return preparedSchema.parse(await this.request(workspace,"workspace.files.download.prepare",{workspaceId:workspace.id,path:relativePath}));}
    catch(error){throw GENERAL_FAILURES.has(codeOf(error))?await this.explain(workspace,relativePath):error;}
  }
  /** Some refusals arrive without any text. Resolving the same path names the reason. */
  private async explain(workspace:RemoteWorkspace,relativePath:string){
    const commands=await this.commands(workspace.hostId).catch(()=>null);
    if(commands&&!commands.includes("workspace.files.download.prepare"))return unsupported();
    try{await this.request(workspace,"workspace.files.resolve",{workspaceId:workspace.id,path:relativePath,pathBase:"workspace"});return failure("The Worker may not read this file.",403,"WORKSPACE_FILE_UNREADABLE");}
    catch(error){return GENERAL_FAILURES.has(codeOf(error))?unsupported():error;}
  }
  /** The file in order, some pieces ahead of the caller. A caller that waits also stops the reading on the PC.
   *  Workers only read from the beginning, so what lies before the range is fetched and left out. */
  async*pieces(workspace:RemoteWorkspace,file:{transferId:string;size:number},{start,end}={start:0,end:file.size-1}){
    const{hostId}=workspace,line:{offset:number;answer:Promise<unknown>}[]=[];
    this.reading.set(hostId,(this.reading.get(hostId)??0)+1);
    try{
      for(let next=0;next<=end||line.length;){
        for(const ahead=Math.max(1,Math.floor(AHEAD/this.reading.get(hostId)!));next<=end&&line.length<ahead;next+=CHUNK_BYTES){
          const answer=this.request(workspace,"workspace.files.download.chunk",{transferId:file.transferId,offset:next});
          answer.catch(()=>{});line.push({offset:next,answer});
        }
        const{offset,answer}=line.shift()!,part=chunkSchema.parse(await answer),chunk=fromBase64(part.dataBase64);
        const length=Math.min(CHUNK_BYTES,file.size-offset);
        if(part.offset!==offset||chunk?.length!==length||part.done!==(offset+length===file.size))throw failure("The Worker sent an invalid piece of the file.",500,"WORKER_FILE_INVALID");
        if(offset+length>start)yield chunk.subarray(Math.max(0,start-offset),end+1-offset);
      }
    }finally{const left=this.reading.get(hostId)!-1;if(left)this.reading.set(hostId,left);else this.reading.delete(hostId);}
  }
  async cancel(workspace:RemoteWorkspace,transferId:string){await this.send(workspace.hostId,"workspace.files.download.cancel",{transferId}).catch(()=>{});}

  async read(workspace:RemoteWorkspace,relativePath:string,limit:number,tooLarge:()=>Error,exactPath=false):Promise<RemoteFile>{
    const file=await this.open(workspace,relativePath),done=(value:Buffer)=>({value,name:file.name,relativePath:file.relativePath,modifiedAt:file.modifiedAt});
    let open=true;
    try{
      if(file.size>limit)throw tooLarge();
      // The Worker answers with the real path. A different one means a link was followed.
      if(exactPath&&slashes(file.relativePath)!==path.posix.normalize(slashes(relativePath)))throw failure("Symbolic links are not exposed.",403,"WORKSPACE_FILE_SYMLINK");
      if(!file.size)return done(Buffer.alloc(0));
      const key=JSON.stringify([workspace.hostId,workspace.id,file.relativePath,file.size,file.modifiedAt]),known=this.cache.get(key);
      if(known){this.cache.delete(key);this.cache.set(key,known);return done(known);}
      const chunks:Buffer[]=[];
      for await(const chunk of this.pieces(workspace,file))chunks.push(chunk);
      open=false;
      const value=Buffer.concat(chunks);this.remember(key,value);return done(value);
    }finally{if(open)await this.cancel(workspace,file.transferId);}
  }
  private remember(key:string,value:Buffer){
    if(value.length>CACHE_BYTES/2)return;
    const previous=this.cache.get(key);if(previous){this.cache.delete(key);this.cached-=previous.length;}
    this.cache.set(key,value);this.cached+=value.length;
    for(const[oldest,item]of this.cache){if(this.cached<=CACHE_BYTES)break;this.cache.delete(oldest);this.cached-=item.length;}
  }

  private async readHtml(workspace:RemoteWorkspace,fileId:string,confirmSensitive:boolean){
    // The Worker signed the id, so the Worker says which file it stands for.
    const info=z.object({relativePath:z.string().min(1).max(4096),size:z.number().int().min(0)}).parse(await this.request(workspace,"workspace.files.read",{workspaceId:workspace.id,fileId,offset:0,limit:1}));
    const check=(size:number)=>assertHtmlPreviewFile(info.relativePath,size,confirmSensitive);
    check(info.size);
    const file=await this.read(workspace,info.relativePath,MAX_HTML_PREVIEW_BYTES,()=>{check(MAX_HTML_PREVIEW_BYTES+1);return new Error("HTML preview is too large.");});
    return{file,relativePath:slashes(file.relativePath),content:decodeHtmlPreview(file.value)};
  }
  /** Runs a synchronous builder again until every file it asked for has been fetched. */
  private async build<T>(workspace:RemoteWorkspace,make:(files:HtmlPreviewFiles)=>T){
    const page=new RemotePageFiles(this,workspace);
    let result=make(page);
    for(let round=0;round<ROUNDS&&await page.fetchMissing();round++)result=make(page);
    return result;
  }
  async readHtmlPreview(workspace:RemoteWorkspace,fileId:string,confirmSensitive=false,references:string[]=[]){
    const{file,relativePath,content}=await this.readHtml(workspace,fileId,confirmSensitive),directory=path.posix.dirname(relativePath);
    const images=references.length?await this.build(workspace,files=>readPreviewImages(files,directory,references)):{};
    return{images,fileId,relativePath,content,byteLength:file.value.length,modifiedAt:file.modifiedAt,revision:crypto.createHash("sha256").update(file.value).digest("hex")};
  }
  async readHtmlRun(workspace:RemoteWorkspace,fileId:string,confirmSensitive=false){
    const{file,relativePath,content}=await this.readHtml(workspace,fileId,confirmSensitive);
    return{relativePath,byteLength:file.value.length,html:await this.build(workspace,files=>buildHtmlRun(files,path.posix.dirname(relativePath),content))};
  }
}

// One page's view of the PC. Paths are relative to the workspace, with "/".
// Anything not fetched yet reads as missing and is noted for the next round.
class RemotePageFiles implements HtmlPreviewFiles{
  private files=new Map<string,Buffer|null>();
  private folders=new Map<string,{id:string;name:string;type:string}[]>();
  private wantedFiles=new Set<string>();
  private wantedFolders=new Set<string>();
  private remaining=HTML_PREVIEW_TOTAL_BYTES;
  constructor(private source:RemoteWorkspaceFiles,private workspace:RemoteWorkspace){}

  private inside(directory:string,requested:string){
    if(!requested||requested.includes("\0")||requested.includes("\\")||requested.startsWith("/")||/^[a-z]:/i.test(requested))return null;
    const relative=path.posix.join(directory,requested);
    return relative===".."||relative.startsWith("../")||isGitMetadataPath(relative)?null:relative;
  }
  locate(directory:string,requested:string):HtmlPreviewFile|null{
    const relative=this.inside(directory,requested);
    if(!relative||!EMBEDDABLE.test(relative))return null;
    const value=this.files.get(relative);
    if(value===undefined&&this.files.size+this.wantedFiles.size<PAGE_FILES)this.wantedFiles.add(relative);
    return value?{id:relative,relative,directory:path.posix.dirname(relative),size:value.length,read:()=>value}:null;
  }
  list(directory:string,folder:string){
    const relative=this.inside(directory,folder)?.replace(/\/+$/,"");
    if(!relative)return[];
    const entries=this.folders.get(relative);
    if(!entries&&this.folders.size+this.wantedFolders.size<PAGE_FOLDERS)this.wantedFolders.add(relative);
    return(entries??[]).filter(item=>item.type==="file").map(item=>item.name);
  }
  /** Returns whether anything new arrived. A PC that goes away fails the page. */
  async fetchMissing(){
    const files=[...this.wantedFiles],folders=[...this.wantedFolders];
    this.wantedFiles.clear();this.wantedFolders.clear();
    for(const folder of folders)await this.fetchFolder(folder);
    let next=0;
    await Promise.all(Array.from({length:PARALLEL},async()=>{while(next<files.length)await this.fetchFile(files[next++]!);}));
    return files.length+folders.length>0;
  }
  private async fetchFile(relative:string){
    this.files.set(relative,null);
    const limit=Math.min(HTML_PREVIEW_FILE_BYTES,this.remaining);if(limit<=0)return;
    try{const{value}=await this.source.read(this.workspace,relative,limit,()=>failure("The file is too large to embed.",413,"HTML_PREVIEW_RESOURCE_TOO_LARGE"),true);this.remaining-=value.length;this.files.set(relative,value);}
    catch(error){this.rethrowOutage(error);}
  }
  private async fetchFolder(relative:string):Promise<{id:string;name:string;type:string}[]>{
    const known=this.folders.get(relative);if(known)return known;
    let entries:{id:string;name:string;type:string}[]=[];
    try{
      const parent=relative==="."?null:(await this.fetchFolder(path.posix.dirname(relative))).find(item=>item.type==="directory"&&item.name===path.posix.basename(relative));
      if(parent!==undefined)entries=listingSchema.parse(await this.source.request(this.workspace,"workspace.files.browse",{workspaceId:this.workspace.id,...(parent?{entryId:parent.id}:{})})).entries;
    }catch(error){this.rethrowOutage(error);}
    this.folders.set(relative,entries);return entries;
  }
  private rethrowOutage(error:unknown){if(["HOST_OFFLINE","WORKER_TIMEOUT"].includes(codeOf(error)))throw error;}
}
