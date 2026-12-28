import type { FileCode, FileStat, Scan, SyncFolder, WriteItem } from "./folder-sync-files.js";
import { newRunId, sameStat } from "./folder-sync-files.js";

// Keeps a folder on the server and its copy on the PC the same. Three things
// are compared: each side now, and what both held after the last time. Only the
// side that changed is copied; when both changed, nothing moves and the owner
// decides. Sizes and times decide first. Hashes come from the PC, and from the
// server only for files that changed on both sides.
export type SideName="server"|"device";
export type BaseEntry={server:FileStat;device:FileStat;hash:string|null};
export type SyncBase=Map<string,BaseEntry>;
export type Conflict={path:string;server:FileStat|null;device:FileStat|null};
export type Choice=Conflict&{use:SideName};
export type SyncProgress={phase:"comparing"|"copying";files:number;totalFiles:number;bytes:number;totalBytes:number;to:SideName|null};
export type SyncCounts={copied:number;removed:number;bytes:number};
export type SyncCode="CONFLICT"|"MANY_DELETED"|"CHANGED_SINCE"|"BLOCKED"|"NO_SPACE"|"NOT_WRITABLE"|"CANCELLED"|"FAILED";
export class SyncStop extends Error{
  constructor(readonly code:SyncCode,readonly files:string[]=[],readonly conflicts:Conflict[]=[],readonly deleted:{side:SideName;count:number}|null=null){super(code);}
}
export type SyncInput={
  server:SyncFolder;device:SyncFolder;linkId:string;base:SyncBase;
  save(base:SyncBase):Promise<void>;
  choices?:readonly Choice[];
  /** The answer to MANY_DELETED: carry the deletions over, or bring the files back. */
  deleted?:"apply"|"restore"|null;
  progress?(value:SyncProgress):void;signal?:AbortSignal;runId?:string;
  /** Counts up while files move, so a stopped run is known as well. */
  counts?:Record<SideName,SyncCounts>;
  /** Chooses files of the server that stay there for now, among those the PC never had. */
  hold?(files:ReadonlyMap<string,FileStat>):Map<string,number>;
  /** The server's version counts, and nothing goes there. Files that differ on the PC are set aside first.
      `before` hears their names while they are still in place; `moved` fills up as they go. */
  serverFirst?:{before(files:string[]):Promise<void>;moved:string[]}|null;
  /** Throws when the server folder may no longer be written. Asked before the first change there and again during a long copy. */
  guard?():Promise<void>;
};
export type SyncResult={runId:string;toServer:SyncCounts;toDevice:SyncCounts;server:Scan;device:Scan;
  /** What one side could not look at. It stays as it is on both. */
  unread:Record<SideName,string[]>;
  /** Only on the server for now, with their sizes. */
  held:Map<string,number>};

const PIECE_BYTES=480*1024,BATCH_FILES=150,LANES=4,SAVE_EVERY_MS=20_000,GUARD_EVERY_MS=15_000,SPARE_BYTES=512*1024*1024;
const MANY=20,MANY_SHARE=.3;
type Copy={path:string;from:FileStat;expect:FileStat|null};
type Remove={path:string;expect:FileStat};
type Plan={copies:Record<SideName,Copy[]>;removals:Record<SideName,Remove[]>;modes:Record<SideName,Array<{path:string;expect:FileStat;mode:number}>>;adopt:Array<{path:string;entry:BaseEntry}>;forget:string[];conflicts:Conflict[]};
const sameContent=(left:FileStat,right:FileStat)=>left.size===right.size&&left.mtimeMs===right.mtimeMs;
const other=(side:SideName):SideName=>side==="server"?"device":"server";

/** Paths under something that a side does not show are not deleted, only unseen. */
function under(...lists:string[][]){
  const paths=new Set(lists.flat());
  return(file:string)=>{if(paths.has("."))return true;for(let at=file.length;at>0;at=file.lastIndexOf("/",at-1))if(paths.has(file.slice(0,at)))return true;return false;};
}

export async function planSync(input:Pick<SyncInput,"server"|"device"|"base"|"choices"|"deleted">,scans:Record<SideName,Scan>,held:ReadonlyMap<string,number>=new Map()):Promise<Plan>{
  const{base}=input,plan:Plan={copies:{server:[],device:[]},removals:{server:[],device:[]},modes:{server:[],device:[]},adopt:[],forget:[],conflicts:[]};
  const left=({skipped}:Scan)=>under(skipped.secrets,skipped.service,skipped.folders,skipped.links,skipped.other),hidden={server:left(scans.server),device:left(scans.device)},unread={server:under(scans.server.skipped.unread),device:under(scans.device.skipped.unread)},choices=new Map((input.choices??[]).map(item=>[item.path,item]));
  const both:string[]=[],touched:string[]=[];
  const copy=(to:SideName,file:string,from:FileStat,expect:FileStat|null)=>plan.copies[to].push({path:file,from,expect});
  const names=new Set([...base.keys(),...scans.server.files.keys(),...scans.device.files.keys()]);
  for(const file of names){
    const old=base.get(file)??null,server=scans.server.files.get(file)??null,device=scans.device.files.get(file)??null;
    // The record stays: what happened there is found out when it can be read again.
    if(!server&&unread.server(file)||!device&&unread.device(file))continue;
    if(!server&&hidden.server(file)||!device&&hidden.device(file)){if(old)plan.forget.push(file);continue;}
    // Never sent, so its absence on the PC is no deletion.
    if(server&&!device&&!old&&held.has(file))continue;
    if(!server&&!device){plan.forget.push(file);continue;}
    const serverSame=old?sameStat(old.server,server):!server,deviceSame=old?sameStat(old.device,device):!device;
    if(serverSame&&deviceSame)continue;
    if(serverSame||deviceSame){
      const from:SideName=serverSame?"device":"server",now=from==="device"?device:server,there=from==="device"?server:device;
      if(!now){if(input.deleted==="restore")copy(from,file,there!,null);else plan.removals[other(from)].push({path:file,expect:there!});}
      else if(there&&old&&sameContent(old[from],now))plan.modes[other(from)].push({path:file,expect:there,mode:now.mode});
      // The PC can tell cheaply whether a new time also means new content.
      else if(from==="device"&&old?.hash&&old.device.size===now.size)touched.push(file);
      else copy(other(from),file,now,there);
    }else both.push(file);
  }
  const asked=[...both.filter(file=>scans.device.files.has(file)),...touched],deviceHashes=new Map<string,string|null>(),serverHashes=new Map<string,string|null>();
  for(let index=0;index<asked.length;index+=200){const part=asked.slice(index,index+200);(await input.device.hash(part)).forEach((hash,at)=>deviceHashes.set(part[at]!,hash));}
  // Copies keep the time of the original, so a copy whose record was lost is recognized without reading it.
  const alike=(file:string)=>{const server=scans.server.files.get(file),device=scans.device.files.get(file);return Boolean(!base.has(file)&&server&&device&&server.size===device.size&&Math.trunc(server.mtimeMs)===Math.trunc(device.mtimeMs));};
  const compared=both.filter(file=>{const server=scans.server.files.get(file),device=scans.device.files.get(file),old=base.get(file);return server&&!alike(file)&&(device?.size===server.size||old?.hash&&old.server.size===server.size);});
  for(let index=0;index<compared.length;index+=200){const part=compared.slice(index,index+200);(await input.server.hash(part)).forEach((hash,at)=>serverHashes.set(part[at]!,hash));}
  for(const file of touched){
    const old=base.get(file)!,device=scans.device.files.get(file)!,server=scans.server.files.get(file)!;
    if(deviceHashes.get(file)===old.hash)plan.adopt.push({path:file,entry:{...old,device}});else copy("server",file,device,server);
  }
  for(const file of both){
    const old=base.get(file)??null,server=scans.server.files.get(file)??null,device=scans.device.files.get(file)??null,serverHash=serverHashes.get(file)??null,deviceHash=deviceHashes.get(file)??null;
    if(server&&device&&(alike(file)||serverHash&&serverHash===deviceHash)){plan.adopt.push({path:file,entry:{server,device,hash:deviceHash}});continue;}
    if(old?.hash&&server&&serverHash===old.hash){if(device)copy("server",file,device,server);else if(input.deleted==="restore")copy("device",file,server,null);else plan.removals.server.push({path:file,expect:server});continue;}
    if(old?.hash&&device&&deviceHash===old.hash){if(server)copy("device",file,server,device);else if(input.deleted==="restore")copy("server",file,device,null);else plan.removals.device.push({path:file,expect:device});continue;}
    const choice=choices.get(file);
    // An answer counts only for the two versions that were shown.
    if(choice&&sameStat(choice.server,server)&&sameStat(choice.device,device)){
      const from=choice.use==="server"?server:device,there=choice.use==="server"?device:server,to=other(choice.use);
      if(from)copy(to,file,from,there);else if(there)plan.removals[to].push({path:file,expect:there});
    }else plan.conflicts.push({path:file,server,device});
  }
  return plan;
}

/** Turns everything that would change the server into the opposite. Gives the files of the PC that have to make room. */
function leadWithServer(plan:Plan,scans:Record<SideName,Scan>,base:SyncBase,restore:boolean):Remove[]{
  const aside:Remove[]=[],kept:Copy[]=[];
  const take=(file:string)=>{
    const server=scans.server.files.get(file),device=scans.device.files.get(file);
    if(device)aside.push({path:file,expect:device});
    if(server)plan.copies.device.push({path:file,from:server,expect:null});else plan.forget.push(file);
  };
  for(const item of plan.copies.server){
    // The owner has just asked to bring back what was deleted on the server.
    if(restore&&!scans.server.files.has(item.path)&&sameStat(base.get(item.path)?.device,item.from))kept.push(item);else take(item.path);
  }
  for(const item of plan.removals.server)take(item.path);
  for(const item of plan.conflicts)take(item.path);
  for(const{path}of plan.modes.server)plan.modes.device.push({path,expect:scans.device.files.get(path)!,mode:scans.server.files.get(path)!.mode});
  plan.copies.server=kept;plan.removals.server=[];plan.modes.server=[];plan.conflicts=[];
  return aside;
}

export async function syncFolders(input:SyncInput):Promise<SyncResult>{
  const{base,signal}=input,runId=input.runId??newRunId(),sides={server:input.server,device:input.device},check=()=>{if(signal?.aborted)throw new SyncStop("CANCELLED");};
  check();input.progress?.({phase:"comparing",files:0,totalFiles:0,bytes:0,totalBytes:0,to:null});
  const[server,device]=await Promise.all([input.server.scan(signal),input.device.scan(signal)]).catch(error=>{check();throw error;});
  // A database began to live here. Nothing of it may be touched, and nothing would be compared.
  if(server.skipped.service.includes("."))throw Object.assign(new Error("This folder belongs to a running service."),{code:"FOLDER_LIVE",statusCode:409});
  // A new or replaced folder has deleted nothing: it never had the files.
  if((device.linkId!==input.linkId||server.linkId!==input.linkId)&&base.size){base.clear();await input.save(base);}
  let held=new Map<string,number>();
  if(input.hold){const never=new Map<string,FileStat>();for(const[file,stat]of server.files)if(!device.files.has(file)&&!base.has(file))never.set(file,stat);held=input.hold(never);}
  const plan=await planSync(input,{server,device},held);check();
  const aside=input.serverFirst?leadWithServer(plan,{server,device},base,input.deleted==="restore"):[];
  if(plan.conflicts.length)throw new SyncStop("CONFLICT",plan.conflicts.map(item=>item.path),plan.conflicts);
  if(!input.deleted)for(const side of ["server","device"] as const){
    const count=plan.removals[side].length;
    if(count&&(count===base.size||count>=MANY&&count>base.size*MANY_SHARE))throw new SyncStop("MANY_DELETED",plan.removals[side].map(item=>item.path).slice(0,50),[],{side:other(side),count});
  }
  const counts=input.counts??{server:{copied:0,removed:0,bytes:0},device:{copied:0,removed:0,bytes:0}},scans={server,device};
  const total=(side:SideName)=>plan.copies[side].reduce((sum,item)=>sum+item.from.size,0);
  for(const side of ["server","device"] as const)if(total(side)+SPARE_BYTES>scans[side].freeBytes&&total(side))throw new SyncStop("NO_SPACE");
  const totalFiles=plan.copies.server.length+plan.copies.device.length,totalBytes=total("server")+total("device");
  let files=0,bytes=0,savedAt=Date.now(),saving:Promise<void>=Promise.resolve();
  const problems=new Map<FileCode,string[]>(),problem=(code:FileCode,file:string)=>{const list=problems.get(code)??[];list.push(file);problems.set(code,list);};
  const report=(to:SideName|null)=>input.progress?.({phase:"copying",files,totalFiles,bytes,totalBytes,to});
  for(const{path,entry}of plan.adopt)base.set(path,entry);
  for(const file of plan.forget)base.delete(file);
  const checkpoint=()=>saving=saving.then(async()=>{await Promise.all([input.server.settle(input.linkId),input.device.settle(input.linkId)]);await input.save(base);});
  const record=(to:SideName,file:string,from:FileStat,there:FileStat,hash:string|null)=>{base.set(file,to==="server"?{server:there,device:from,hash}:{server:from,device:there,hash});};
  let stop:unknown=null;
  const unread={server:[...server.skipped.unread],device:[...device.skipped.unread]};
  const nothing=device.linkId===input.linkId&&!totalFiles&&!aside.length&&!plan.adopt.length&&!plan.forget.length&&(["server","device"] as const).every(side=>!plan.removals[side].length&&!plan.modes[side].length);
  if(nothing)return{runId,toServer:counts.server,toDevice:counts.device,server,device,unread,held};
  let guardedAt=0;
  const guard=async(to:SideName)=>{if(to==="server"&&Date.now()-guardedAt>GUARD_EVERY_MS){await input.guard?.();guardedAt=Date.now();}};
  try{
    if(aside.length){
      if(!input.device.aside)throw Object.assign(new Error("The PC cannot set files aside yet."),{code:"WORKER_OUTDATED",statusCode:409});
      await input.serverFirst!.before(aside.map(item=>item.path));
      for(let index=0;index<aside.length;index+=BATCH_FILES){
        check();const part=aside.slice(index,index+BATCH_FILES);
        (await input.device.aside(runId,part)).forEach((answer,at)=>{const file=part[at]!.path;if("code" in answer)problem(answer.code,file);else{base.delete(file);input.serverFirst!.moved.push(file);}});
      }
    }
    // Removals first: a folder may take the place of a file, or the other way round.
    for(const to of ["device","server"] as const){
      const removals=plan.removals[to],modes=plan.modes[to];
      for(let index=0;index<removals.length;index+=BATCH_FILES){
        check();await guard(to);const asked=removals.slice(index,index+BATCH_FILES),seen=await sides[other(to)].gone(input.linkId,asked.map(item=>item.path));
        const part=asked.filter((item,at)=>{if(seen[at]==="missing")return true;if(seen[at]==="there")problem("CHANGED",item.path);else unread[other(to)].push(item.path);return false;});
        if(part.length)(await sides[to].change(runId,part)).forEach((answer,at)=>{const file=part[at]!.path;if("code" in answer)problem(answer.code,file);else{base.delete(file);counts[to].removed++;}});
      }
      for(let index=0;index<modes.length;index+=BATCH_FILES){check();await guard(to);const part=modes.slice(index,index+BATCH_FILES);(await sides[to].change(runId,part)).forEach((answer,at)=>{const{path:file}=part[at]!,from=scans[other(to)].files.get(file)!;if("code" in answer)problem(answer.code,file);else if(answer.stat)record(to,file,from,answer.stat,base.get(file)?.hash??null);});}
    }
    for(const to of ["device","server"] as const){
      report(to);
      const source=sides[other(to)],target=sides[to];
      const done=(item:Copy,stat:FileStat,hash:string|null)=>{record(to,item.path,item.from,stat,hash);files++;counts[to].copied++;counts[to].bytes+=item.from.size;};
      const small:Copy[][]=[],large:Copy[]=[];let batch:Copy[]=[],size=0;
      for(const item of plan.copies[to]){
        if(item.from.size>PIECE_BYTES){large.push(item);continue;}
        if(batch.length>=BATCH_FILES||size+item.from.size>PIECE_BYTES){small.push(batch);batch=[];size=0;}
        batch.push(item);size+=item.from.size+Buffer.byteLength(item.path);
      }
      if(batch.length)small.push(batch);
      const copyBatch=async(items:Copy[])=>{
        const read=await source.read(items.map(item=>({path:item.path,offset:0,length:item.from.size,hash:to==="server"}))),writes:WriteItem[]=[],kept:Copy[]=[];
        read.forEach((answer,index)=>{
          const item=items[index]!;
          if("code" in answer)problem(answer.code==="MISSING"?"CHANGED":answer.code,item.path);
          else if(!sameContent(answer.stat,item.from)||answer.data.length!==item.from.size)problem("CHANGED",item.path);
          else{writes.push({path:item.path,stat:item.from,expect:item.expect,offset:0,data:answer.data,hash:answer.hash});kept.push(item);}
        });
        check();if(!writes.length)return;await guard(to);
        (await target.write(runId,writes)).forEach((answer,index)=>{
          const item=kept[index]!;
          if("code" in answer)problem(answer.code,item.path);
          else if(!answer.stat)problem("FAILED",item.path);
          else{bytes+=item.from.size;done(item,answer.stat,answer.hash??null);}
        });
      };
      const copyLarge=async(item:Copy)=>{
        const write=async(offset:number,data:Buffer,extra:{probe?:boolean;hash?:string|null}={})=>(await target.write(runId,[{path:item.path,stat:item.from,expect:item.expect,offset,data,...extra}]))[0]!;
        const start=await write(0,Buffer.alloc(0),{probe:true});if("code" in start)return problem(start.code,item.path);
        let offset=start.received,last:Awaited<ReturnType<typeof write>>=start;bytes+=offset;
        while(offset<item.from.size){
          check();
          const[piece]=await source.read([{path:item.path,offset,length:PIECE_BYTES}]);
          if(!piece||"code" in piece){bytes-=offset;return problem(piece?.code==="MISSING"?"CHANGED":piece?.code??"FAILED",item.path);}
          if(!sameContent(piece.stat,item.from)||!piece.data.length){bytes-=offset;return problem("CHANGED",item.path);}
          // What comes back to the server is compared with what the PC holds before it replaces anything.
          const final=to==="server"&&offset+piece.data.length>=item.from.size,hash=final?(await source.hash([item.path]))[0]:null;
          if(final&&!hash){bytes-=offset;return problem("CHANGED",item.path);}
          await guard(to);last=await write(offset,piece.data,{hash});if("code" in last){bytes-=offset;return problem(last.code,item.path);}
          offset=last.received;bytes+=piece.data.length;report(to);
        }
        if("code" in last||!last.stat)return problem("FAILED",item.path);
        done(item,last.stat,last.hash??null);
      };
      const jobs=[...small.map(items=>()=>copyBatch(items)),...large.map(item=>()=>copyLarge(item))];let next=0,failed=false;
      const lane=async()=>{while(next<jobs.length&&!failed){try{check();if(problems.has("NO_SPACE"))throw new SyncStop("NO_SPACE");await jobs[next++]!();report(to);if(Date.now()-savedAt>SAVE_EVERY_MS){savedAt=Date.now();await checkpoint();}}catch(error){failed=true;throw error;}}};
      const lanes=await Promise.allSettled(Array.from({length:Math.min(LANES,jobs.length)},lane)),broken=lanes.find(item=>item.status==="rejected");
      if(broken)throw(broken as PromiseRejectedResult).reason;
    }
  }catch(error){stop=error;}
  // What has arrived is written down even when the rest did not.
  try{await checkpoint();}catch(error){await input.save(base).catch(()=>{});stop??=error;}
  if(stop){check();throw stop;}
  for(const[code,as]of [["NO_SPACE","NO_SPACE"],["NOT_WRITABLE","NOT_WRITABLE"],["BLOCKED","BLOCKED"],["CHANGED","CHANGED_SINCE"],["MISSING","CHANGED_SINCE"]] as const)if(problems.has(code))throw new SyncStop(as,problems.get(code)!.slice(0,50));
  if(problems.size)throw new SyncStop("FAILED",[...problems.values()].flat().slice(0,50));
  return{runId,toServer:counts.server,toDevice:counts.device,server,device,unread,held};
}

/** One row per file keeps a hundred thousand files small enough to write often. */
export function baseToJson(base:SyncBase){return JSON.stringify({version:1,files:[...base].map(([file,{server,device,hash}])=>[file,server.size,server.mtimeMs,server.mode,device.size,device.mtimeMs,device.mode,hash])});}
export function baseFromJson(text:string):SyncBase{
  const value=JSON.parse(text),base:SyncBase=new Map();
  if(value?.version===1&&Array.isArray(value.files))for(const row of value.files)base.set(row[0],{server:{size:row[1],mtimeMs:row[2],mode:row[3]},device:{size:row[4],mtimeMs:row[5],mode:row[6]},hash:row[7]??null});
  return base;
}
