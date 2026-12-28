import crypto from "node:crypto";
import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { allowedPath, databaseFile, databaseFolder, leftFolder, secretFile, secretFolder, SYNC_CONTAINER } from "./folder-sync-rules.js";

// One of the two folders that are kept the same. The server and the Worker run
// this same code on their own disk. A file is written beside its place first
// and then put there in one step; what was there before is kept for seven days.
export type FileStat={size:number;mtimeMs:number;mode:number};
/** `unread` could not be looked at: it may be there or not, so nothing is concluded from it. */
export type Skipped={secrets:string[];service:string[];folders:string[];links:string[];other:string[];unread:string[]};
export type Presence="missing"|"there"|"unknown";
export type Scan={files:Map<string,FileStat>;skipped:Skipped;freeBytes:number;linkId:string|null};
export type FileCode="CHANGED"|"BLOCKED"|"MISSING"|"NOT_ALLOWED"|"NO_SPACE"|"NOT_WRITABLE"|"OFFSET"|"FAILED";
export type ReadItem={path:string;offset:number;length:number;hash?:boolean};
export type ReadAnswer={data:Buffer;stat:FileStat;hash:string|null}|{code:FileCode};
/** `expect` is what must still be there; `probe` only asks how much has already arrived; `hash` is checked before anything is replaced. */
export type WriteItem={path:string;stat:FileStat;expect:FileStat|null;offset:number;data:Buffer;probe?:boolean;hash?:string|null};
export type WriteAnswer={received:number;stat?:FileStat;hash?:string}|{code:FileCode;received?:number};
export type ChangeItem={path:string;expect:FileStat;mode?:number};
export type ChangeAnswer={stat:FileStat|null}|{code:FileCode};
/** A piece of a file from elsewhere in the workspace, for reading only. */
export type ReferenceItem={path:string;size:number;mtimeMs:number;offset:number;data:Buffer;hash:string|null};
export type UndoAnswer={restored:number;left:string[]};

export interface SyncFolder{
  scan(signal?:AbortSignal):Promise<Scan>;
  hash(paths:string[]):Promise<Array<string|null>>;
  /** Asked right before a deletion is carried over; only "missing" allows it. */
  gone(linkId:string,paths:string[]):Promise<Presence[]>;
  read(items:ReadItem[]):Promise<ReadAnswer[]>;
  write(runId:string,items:WriteItem[]):Promise<WriteAnswer[]>;
  /** Removes a file, or changes its permissions when `mode` is given. */
  change(runId:string,items:ChangeItem[]):Promise<ChangeAnswer[]>;
  /** Everything written so far is on the disk, and old copies are gone. */
  settle(linkId:string):Promise<void>;
  /** Moves files out of the way into a place that is never compared and never cleaned up. */
  aside?(runId:string,items:ChangeItem[]):Promise<ChangeAnswer[]>;
  undo(runId:string,undoId:string):Promise<UndoAnswer>;
}

export const KEPT_MS=7*24*60*60_000;
/** Copies of files outside the folder. The place is never compared, so nothing in it goes back. */
export const REFERENCE_FOLDER="reference";
/** Changes found in the copy that belong to no work of a session. Only the owner deletes them. */
export const ASIDE_FOLDER="set-aside";
/** A part is on the disk for certain up to a multiple of this. */
const SURE_BYTES=16*1024*1024;
const IGNORE_TEXT="# Made by Claudex Workhouse. Keeps this folder out of Git.\n*\n";
const RUN_ID=/^\d{13}-[0-9a-f]{8}$/;
export const newRunId=()=>`${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
export const sameStat=(left:FileStat|null|undefined,right:FileStat|null|undefined)=>left&&right?left.size===right.size&&left.mtimeMs===right.mtimeMs&&left.mode===right.mode:!left&&!right;
const statOf=(stat:fs.Stats):FileStat=>({size:stat.size,mtimeMs:stat.mtimeMs,mode:stat.mode&0o777});
class FileProblem extends Error{constructor(readonly code:FileCode){super(code);}}
const codeOf=(error:unknown):FileCode=>{
  if(error instanceof FileProblem)return error.code;
  const code=(error as NodeJS.ErrnoException|null)?.code;
  return code==="ENOENT"?"MISSING":code==="ENOSPC"||code==="EDQUOT"?"NO_SPACE":code==="EACCES"||code==="EPERM"||code==="EROFS"?"NOT_WRITABLE":code==="ENOTDIR"||code==="EISDIR"||code==="ELOOP"?"BLOCKED":"FAILED";
};
const lstat=(file:string)=>fs.lstatSync(file,{throwIfNoEntry:false})??null;
function move(from:string,to:string){
  try{fs.renameSync(from,to);}
  catch(error){if((error as NodeJS.ErrnoException).code!=="EXDEV")throw error;copyWhole(from,to);fs.unlinkSync(from);}
}
/** All of it or nothing: half a copy must never pass for the kept file. */
function copyWhole(from:string,to:string){
  if(lstat(to))throw new FileProblem("BLOCKED");
  try{
    fs.copyFileSync(from,to,fs.constants.COPYFILE_EXCL);const stat=fs.statSync(from);
    if(fs.statSync(to).size!==stat.size)throw new FileProblem("CHANGED");
    const written=fs.openSync(to,"r+");try{fs.fsyncSync(written);}finally{fs.closeSync(written);}
    fs.chmodSync(to,stat.mode&0o777);fs.utimesSync(to,stat.atimeMs/1000,stat.mtimeMs/1000);
  }catch(error){fs.rmSync(to,{force:true});throw error;}
}
/** `before` is what stood there until then; `kept` is where the old file lies when its own name was taken already. */
type KeptLine={path:string;was:"replaced"|"deleted"|"added";now:FileStat|null;before?:FileStat;kept?:string};

const flushed=(args:string[])=>new Promise<void>((resolve,reject)=>execFile("sync",args,{timeout:120_000,windowsHide:true},error=>error?reject(error):resolve()));

export class FolderFiles implements SyncFolder{
  private readonly hashes=new Map<string,{length:number;hash:crypto.Hash}>();
  private readonly root:string;
  /** `home` is the folder that holds `.workhouse`; `area` keeps several links in one workspace apart. */
  constructor(root:string,private readonly home=root,private readonly area=""){this.root=fs.realpathSync(root);this.home=fs.realpathSync(home);}

  async scan(signal?:AbortSignal):Promise<Scan>{
    this.purge();
    const files=new Map<string,FileStat>(),skipped:Skipped={secrets:[],service:[],folders:[],links:[],other:[],unread:[]},pending=[""],device=fs.lstatSync(this.root).dev;
    while(pending.length){
      signal?.throwIfAborted();
      const folder=pending.pop()!;
      let entries:fs.Dirent[];
      try{entries=await fs.promises.readdir(path.join(this.root,folder),{withFileTypes:true});}
      // A folder that cannot be read is not an empty one. Only "no such folder" says that it is gone.
      catch(error){if(!folder)throw error;if((error as NodeJS.ErrnoException).code!=="ENOENT")skipped.unread.push(folder);continue;}
      const names=new Set(entries.map(entry=>entry.name));
      if(databaseFolder(names)){skipped.service.push(folder||".");continue;}
      const found:string[]=[];
      for(const entry of entries){
        const file=folder?`${folder}/${entry.name}`:entry.name;
        if(entry.isSymbolicLink())skipped.links.push(file);
        else if(entry.isDirectory()){
          if(entry.name===SYNC_CONTAINER)skipped.folders.push(file);
          else if(secretFolder(entry.name))skipped.secrets.push(file);
          else if(leftFolder(entry.name,names))skipped.folders.push(file);
          else if(/[\\\uFFFD]/.test(entry.name))skipped.other.push(file);
          // Another disk or a mounted volume inside the folder.
          else{const stat=await this.look(file,skipped);if(stat&&stat.dev!==device)skipped.service.push(file);else if(stat)pending.push(file);}
        }else if(!entry.isFile())skipped.other.push(file);
        else if(secretFile(entry.name))skipped.secrets.push(file);
        else if(databaseFile(entry.name))skipped.service.push(file);
        else if(!allowedPath(file))skipped.other.push(file);
        else found.push(file);
      }
      for(let index=0;index<found.length;index+=64){
        signal?.throwIfAborted();
        await Promise.all(found.slice(index,index+64).map(async file=>{const stat=await this.look(file,skipped);if(stat?.isFile())files.set(file,statOf(stat));else if(stat)skipped.other.push(file);}));
      }
    }
    const free=await fs.promises.statfs(this.root).then(value=>value.bavail*value.bsize,()=>Number.MAX_SAFE_INTEGER);
    return{files,skipped,freeBytes:free,linkId:this.linkId()};
  }
  private async look(file:string,skipped:Skipped){
    try{return await fs.promises.lstat(path.join(this.root,file));}
    catch(error){if((error as NodeJS.ErrnoException).code!=="ENOENT")skipped.unread.push(file);return null;}
  }
  /** Null when the two folders were not matched before, or when that cannot be told. */
  private linkId(){try{return String(JSON.parse(fs.readFileSync(path.join(this.stateFolder(false),"link.json"),"utf8")).linkId??"")||null;}catch{return null;}}

  async gone(linkId:string,paths:string[]):Promise<Presence[]>{
    // Another folder in this place, for example an unmounted disk, says nothing about the files.
    if(this.linkId()!==linkId)return paths.map(()=>"unknown");
    const lists=new Map<string,Set<string>|null>(),names=(folder:string)=>{let list=lists.get(folder);if(list===undefined){try{list=new Set(fs.readdirSync(folder));}catch{list=null;}lists.set(folder,list);}return list;};
    return paths.map(file=>{
      if(!allowedPath(file))return"unknown";
      let current=this.root;const parts=file.split("/");
      for(const[index,part]of parts.entries()){
        const list=names(current);if(!list)return"unknown";
        current=path.join(current,part);let stat:fs.Stats|null;
        try{stat=lstat(current);}catch{return"unknown";}
        // Both the name and the list of the folder have to say so.
        if(!stat)return list.has(part)?"unknown":"missing";
        if(index===parts.length-1)return"there";
        if(!stat.isDirectory())return stat.isFile()?"missing":"unknown";
      }
      return"unknown";
    });
  }

  async hash(paths:string[]){
    const answers:Array<string|null>=[];
    for(const file of paths)answers.push(await this.hashFile(file).catch(()=>null));
    return answers;
  }
  private async hashFile(file:string){
    const hash=crypto.createHash("sha256"),descriptor=await fs.promises.open(this.place(file,false),fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0));
    try{for await(const piece of descriptor.createReadStream({highWaterMark:1024*1024}))hash.update(piece as Buffer);}finally{await descriptor.close().catch(()=>{});}
    return hash.digest("hex");
  }

  async read(items:ReadItem[]):Promise<ReadAnswer[]>{
    return items.map(item=>{
      try{
        const descriptor=fs.openSync(this.place(item.path,false),fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0)|(fs.constants.O_NONBLOCK??0));
        try{
          const stat=fs.fstatSync(descriptor);if(!stat.isFile())throw new FileProblem("BLOCKED");
          const data=Buffer.alloc(Math.max(0,Math.min(item.length,stat.size-item.offset)));let filled=0;
          while(filled<data.length){const read=fs.readSync(descriptor,data,filled,data.length-filled,item.offset+filled);if(!read)throw new FileProblem("CHANGED");filled+=read;}
          const after=fs.fstatSync(descriptor);if(after.size!==stat.size||after.mtimeMs!==stat.mtimeMs)throw new FileProblem("CHANGED");
          return{data,stat:statOf(stat),hash:item.hash&&item.offset===0&&data.length===stat.size?crypto.createHash("sha256").update(data).digest("hex"):null};
        }finally{fs.closeSync(descriptor);}
      }catch(error){return{code:codeOf(error)};}
    });
  }

  async write(runId:string,items:WriteItem[]):Promise<WriteAnswer[]>{
    if(!RUN_ID.test(runId))throw new Error("Invalid sync run.");
    const parts=path.join(this.stateFolder(),"parts");this.folder(parts);
    const answers:WriteAnswer[]=[];
    for(const item of items)try{answers.push(await this.writePiece(runId,parts,item));}catch(error){answers.push({code:codeOf(error)});}
    return answers;
  }
  private async writePiece(runId:string,parts:string,item:WriteItem):Promise<WriteAnswer>{
    const target=this.place(item.path,false),part=path.join(parts,crypto.createHash("sha256").update(`${item.path}\0${item.stat.size}\0${item.stat.mtimeMs}`).digest("hex").slice(0,40));
    let length=lstat(part)?.size??0,running=this.hashes.get(part);
    if(item.probe){
      if(running?.length!==length||length>=item.stat.size){
        // The last piece is always sent again: it is the one that puts the file in its place.
        length=length>item.stat.size?0:Math.floor(Math.min(length,item.stat.size-1)/SURE_BYTES)*SURE_BYTES;
        if(length<=0)return{received:0};
        fs.truncateSync(part,length);const hash=crypto.createHash("sha256");
        for await(const piece of fs.createReadStream(part,{highWaterMark:1024*1024}))hash.update(piece as Buffer);
        this.hashes.set(part,{length,hash});
      }
      return{received:length};
    }
    if(item.offset===0){fs.rmSync(part,{force:true});length=0;running={length:0,hash:crypto.createHash("sha256")};this.hashes.set(part,running);}
    if(!running||item.offset!==length||running.length!==length)return{code:"OFFSET",received:0};
    if(length+item.data.length>item.stat.size)throw new FileProblem("CHANGED");
    const descriptor=fs.openSync(part,fs.constants.O_CREAT|fs.constants.O_WRONLY|(fs.constants.O_NOFOLLOW??0),0o600);
    try{
      let written=0;while(written<item.data.length)written+=fs.writeSync(descriptor,item.data,written,item.data.length-written,length+written);
      const next=length+written;if(Math.floor(next/SURE_BYTES)!==Math.floor(length/SURE_BYTES))fs.fdatasyncSync(descriptor);
      running.hash.update(item.data);running.length=length=next;
    }finally{fs.closeSync(descriptor);}
    if(length<item.stat.size)return{received:length};
    this.hashes.delete(part);const digest=running.hash.digest("hex");
    if(item.hash&&item.hash!==digest){fs.rmSync(part,{force:true});return{code:"FAILED"};}
    try{fs.chmodSync(part,item.stat.mode);}catch{/* a share without permissions */}
    fs.utimesSync(part,item.stat.mtimeMs/1000,item.stat.mtimeMs/1000);
    const stat=statOf(fs.statSync(part));
    try{this.put(runId,item.path,target,part,stat,item.expect);}catch(error){fs.rmSync(part,{force:true});throw error;}
    return{received:length,stat,hash:digest};
  }

  /** Puts a file from elsewhere beside the work, read-only and in one step. */
  async reference(item:ReferenceItem):Promise<{received:number;place:string|null}|{code:FileCode}>{
    try{
      if(!allowedPath(item.path))throw new FileProblem("NOT_ALLOWED");
      const state=path.join(this.stateFolder(),"parts"),part=path.join(state,crypto.createHash("sha256").update(`reference\0${item.path}`).digest("hex").slice(0,40));this.folder(state);
      if(item.offset===0){fs.rmSync(part,{force:true});this.purge();}
      if((lstat(part)?.size??0)!==item.offset)return{code:"OFFSET"};
      if(item.offset+item.data.length>item.size)throw new FileProblem("CHANGED");
      const descriptor=fs.openSync(part,fs.constants.O_CREAT|fs.constants.O_WRONLY|fs.constants.O_APPEND|(fs.constants.O_NOFOLLOW??0),0o600);
      try{let written=0;while(written<item.data.length)written+=fs.writeSync(descriptor,item.data,written);}finally{fs.closeSync(descriptor);}
      const received=item.offset+item.data.length;if(received<item.size)return{received,place:null};
      const hash=crypto.createHash("sha256");for await(const piece of fs.createReadStream(part,{highWaterMark:1024*1024}))hash.update(piece as Buffer);
      if(hash.digest("hex")!==item.hash){fs.rmSync(part,{force:true});throw new FileProblem("CHANGED");}
      const place=`${SYNC_CONTAINER}/${REFERENCE_FOLDER}/${item.path}`,target=path.join(this.home,...place.split("/")),found=lstat(target);
      this.folder(path.dirname(target));if(found&&!found.isFile())throw new FileProblem("BLOCKED");
      fs.utimesSync(part,item.mtimeMs/1000,item.mtimeMs/1000);fs.chmodSync(part,0o444);if(found&&process.platform==="win32")fs.chmodSync(target,0o644);
      fs.renameSync(part,target);return{received,place};
    }catch(error){return{code:codeOf(error)};}
  }

  async change(runId:string,items:ChangeItem[]):Promise<ChangeAnswer[]>{
    if(!RUN_ID.test(runId))throw new Error("Invalid sync run.");
    return items.map(item=>{
      try{
        const target=this.place(item.path,false),found=lstat(target);
        if(found&&!found.isFile())throw new FileProblem("BLOCKED");
        if(!found&&item.mode===undefined)return{stat:null};
        if(!found||!sameStat(statOf(found),item.expect))throw new FileProblem("CHANGED");
        if(item.mode!==undefined){fs.chmodSync(target,item.mode&0o777);return{stat:statOf(fs.lstatSync(target))};}
        this.keep(runId,item.path,"deleted",null,statOf(found),copy=>move(target,copy));this.prune(target);return{stat:null};
      }catch(error){return{code:codeOf(error)};}
    });
  }

  async aside(runId:string,items:ChangeItem[]):Promise<ChangeAnswer[]>{
    if(!RUN_ID.test(runId))throw new Error("Invalid sync run.");
    return items.map(item=>{
      try{
        const target=this.place(item.path,false),found=lstat(target);
        if(!found)return{stat:null};
        if(!found.isFile())throw new FileProblem("BLOCKED");
        if(!sameStat(statOf(found),item.expect))throw new FileProblem("CHANGED");
        const to=path.join(this.home,SYNC_CONTAINER,ASIDE_FOLDER,runId,...item.path.split("/"));
        this.folder(path.dirname(to));if(lstat(to))throw new FileProblem("BLOCKED");
        move(target,to);this.prune(target);return{stat:null};
      }catch(error){return{code:codeOf(error)};}
    });
  }

  async settle(linkId:string){
    const state=this.stateFolder(),file=path.join(state,"link.json"),text=JSON.stringify({version:1,linkId});
    if((()=>{try{return fs.readFileSync(file,"utf8")!==text;}catch{return true;}})()){const temporary=`${file}.tmp`;fs.writeFileSync(temporary,text,{mode:0o600});fs.renameSync(temporary,file);}
    if(process.platform==="linux")await flushed(["-f",this.root]).catch(()=>flushed([]));
    this.purge();
  }
  purge(now=Date.now()){
    const state=this.stateFolder(false),kept=path.join(state,"kept"),parts=path.join(state,"parts");
    if(lstat(kept)?.isDirectory())for(const name of fs.readdirSync(kept))if(RUN_ID.test(name)&&now-Number(name.slice(0,13))>KEPT_MS)fs.rmSync(path.join(kept,name),{recursive:true,force:true});
    if(lstat(parts)?.isDirectory())for(const name of fs.readdirSync(parts)){const file=path.join(parts,name),stat=lstat(file);if(stat?.isFile()&&now-Math.max(stat.mtimeMs,stat.ctimeMs)>KEPT_MS)fs.rmSync(file,{force:true});}
    if(!this.area)this.purgeReference(path.join(this.home,SYNC_CONTAINER,REFERENCE_FOLDER),now);
  }
  /** They can be asked for again at any time. */
  private purgeReference(folder:string,now:number){
    if(!lstat(folder)?.isDirectory())return;
    for(const name of fs.readdirSync(folder)){const file=path.join(folder,name),stat=lstat(file);if(stat?.isDirectory())this.purgeReference(file,now);else if(stat&&now-stat.ctimeMs>KEPT_MS)fs.rmSync(file,{force:true});}
    try{fs.rmdirSync(folder);}catch{/* still used */}
  }

  /** Puts back what one run changed here. A file that has changed again since then stays. */
  async undo(runId:string,undoId:string):Promise<UndoAnswer>{
    if(!RUN_ID.test(runId)||!RUN_ID.test(undoId))throw new Error("Invalid sync run.");
    const folder=path.join(this.stateFolder(false),"kept",runId),left:string[]=[];let restored=0,lines:KeptLine[]=[],damaged=false;
    try{lines=fs.readFileSync(path.join(folder,"log.jsonl"),"utf8").split("\n").flatMap(line=>{try{return line?[JSON.parse(line) as KeptLine]:[];}catch{damaged=true;return[];}});}catch{throw new FileProblem("MISSING");}
    for(const line of lines.reverse()){
      try{
        const target=this.place(line.path,false),found=lstat(target),old=path.join(folder,"files",line.kept??line.path);
        // Written down, but stopped before anything happened.
        if(line.was==="added"?!found:found&&line.before&&sameStat(statOf(found),line.before)&&!sameStat(line.before,line.now))continue;
        if(found&&!found.isFile()||!sameStat(found&&statOf(found),line.now)){left.push(line.path);continue;}
        if(line.was==="added"){this.keep(undoId,line.path,"deleted",null,statOf(found!),copy=>move(target,copy));this.prune(target);}
        else{const stat=lstat(old);if(!stat?.isFile()){left.push(line.path);continue;}this.put(undoId,line.path,target,old,statOf(stat),line.now);}
        restored++;
      }catch{left.push(line.path);}
    }
    if(!left.length&&!damaged)fs.rmSync(folder,{recursive:true,force:true});
    return{restored,left:left.reverse()};
  }

  /** One step: either the old file is there or the new one, never neither. */
  private put(runId:string,file:string,target:string,staged:string,stat:FileStat,expect:FileStat|null){
    this.place(file,true);
    const found=lstat(target);
    if(found&&!found.isFile())throw new FileProblem("BLOCKED");
    if(!sameStat(found&&statOf(found),expect))throw new FileProblem("CHANGED");
    if(found)this.keep(runId,file,"replaced",stat,statOf(found),copy=>{try{fs.linkSync(target,copy);}catch{copyWhole(target,copy);}});
    else this.keep(runId,file,"added",stat);
    try{fs.renameSync(staged,target);}
    catch(error){
      if((error as NodeJS.ErrnoException).code!=="EXDEV")throw error;
      const beside=path.join(path.dirname(target),`.${crypto.randomBytes(6).toString("hex")}.tmp`);
      try{fs.copyFileSync(staged,beside,fs.constants.COPYFILE_EXCL);fs.chmodSync(beside,stat.mode);fs.utimesSync(beside,stat.mtimeMs/1000,stat.mtimeMs/1000);fs.renameSync(beside,target);fs.unlinkSync(staged);}catch(failed){fs.rmSync(beside,{force:true});throw failed;}
    }
  }
  /** Written down first, so an interrupted run can be undone as well. When any step here fails, the caller has changed nothing yet. */
  private keep(runId:string,file:string,was:KeptLine["was"],now:FileStat|null,before?:FileStat,copy?:(to:string)=>void){
    const folder=path.join(this.stateFolder(),"kept",runId);this.folder(folder);
    let to=path.join(folder,"files",file),kept:string|undefined;
    if(copy){fs.mkdirSync(path.dirname(to),{recursive:true,mode:0o700});if(lstat(to)){kept=`${file}.${crypto.randomBytes(6).toString("hex")}`;to=path.join(folder,"files",kept);}}
    // The empty line first ends a line that broke off.
    fs.appendFileSync(path.join(folder,"log.jsonl"),`\n${JSON.stringify({path:file,was,now,...(before?{before}:{}),...(kept?{kept}:{})} satisfies KeptLine)}\n`,{mode:0o600});
    copy?.(to);
  }
  private prune(target:string){for(let folder=path.dirname(target);folder!==this.root&&folder.startsWith(`${this.root}${path.sep}`);folder=path.dirname(folder))try{fs.rmdirSync(folder);}catch{return;}}

  /** Every folder on the way is a real one, so nothing outside is read or written. */
  private place(file:string,create:boolean){
    if(!allowedPath(file))throw new FileProblem("NOT_ALLOWED");
    const parts=file.split("/");let current=this.root;
    for(const part of parts.slice(0,-1)){
      current=path.join(current,part);const stat=lstat(current);
      if(!stat){if(create)fs.mkdirSync(current);}
      else if(!stat.isDirectory())throw new FileProblem("BLOCKED");
    }
    if(create&&fs.realpathSync(current)!==current)throw new FileProblem("BLOCKED");
    return path.join(current,parts.at(-1)!);
  }
  private folder(target:string){
    const parts=path.relative(this.home,target).split(path.sep);let current=this.home;
    for(const part of parts){
      current=path.join(current,part);const stat=lstat(current);
      if(!stat){fs.mkdirSync(current,{mode:part===SYNC_CONTAINER?0o755:0o700});if(part===SYNC_CONTAINER)fs.writeFileSync(path.join(current,".gitignore"),IGNORE_TEXT,{flag:"wx"});}
      else if(!stat.isDirectory())throw new FileProblem("BLOCKED");
    }
  }
  private stateFolder(create=true){const folder=path.join(this.home,SYNC_CONTAINER,"sync",...(this.area?[this.area]:[]));if(create)this.folder(folder);return folder;}
}
