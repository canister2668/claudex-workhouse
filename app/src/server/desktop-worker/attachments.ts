import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { UPLOAD_NAME_PATTERN } from "../prompt-uploads.js";

const KEEP_MS=7*86400000,TRANSFER_IDLE_MS=5*60_000,MAX_CHUNK_BYTES=512*1024;
type Transfer={descriptor:number;temporary:string;target:string;size:number;checksum:string;received:number;hash:crypto.Hash;touchedAt:number};

export const workerUploadsDirectory=(home:string)=>path.join(home,"uploads");

function sameFile(file:string,size:number,checksum:string){
  let descriptor:number|null=null;
  try{
    const stat=fs.lstatSync(file);if(!stat.isFile()||stat.size!==size)return false;
    descriptor=fs.openSync(file,"r");const hash=crypto.createHash("sha256"),buffer=Buffer.alloc(1024*1024);
    for(let read=0;(read=fs.readSync(descriptor,buffer,0,buffer.length,null))>0;)hash.update(buffer.subarray(0,read));
    return hash.digest("hex")===checksum;
  }catch{return false;}finally{if(descriptor!==null)fs.closeSync(descriptor);}
}

/** Keeps files attached in the browser on this computer, outside every workspace, for seven days. */
export class WorkerAttachments{
  private transfers=new Map<string,Transfer>();
  private directory:string;
  constructor(home:string){this.directory=workerUploadsDirectory(home);}

  begin(payload:any){
    this.prune();
    const name=String(payload?.name??""),size=Number(payload?.size??-1),checksum=String(payload?.checksum??"");
    if(name.length>200||!UPLOAD_NAME_PATTERN.test(name)||!Number.isSafeInteger(size)||size<0||!/^[a-f0-9]{64}$/.test(checksum))throw new Error("Invalid attachment metadata.");
    // Windows rejects these characters and silently drops a trailing dot or space.
    const target=path.join(this.directory,name.replace(/[<>:"|?*\u0000-\u001f]/g,"_").replace(/[. ]+$/,"_"));
    fs.mkdirSync(this.directory,{recursive:true,mode:0o700});
    if(sameFile(target,size,checksum)){const now=new Date();fs.utimesSync(target,now,now);return{path:target};}
    const transferId=crypto.randomUUID(),temporary=path.join(this.directory,`.${transferId}.part`);
    this.transfers.set(transferId,{descriptor:fs.openSync(temporary,"wx",0o600),temporary,target,size,checksum,received:0,hash:crypto.createHash("sha256"),touchedAt:Date.now()});
    return{transferId};
  }
  chunk(payload:any){
    const transferId=String(payload?.transferId??""),transfer=this.transfers.get(transferId),chunk=Buffer.from(String(payload?.dataBase64??""),"base64");
    if(!transfer)throw new Error("Attachment transfer is unavailable.");
    if(payload.offset!==transfer.received||!chunk.length||chunk.length>MAX_CHUNK_BYTES||transfer.received+chunk.length>transfer.size){this.discard(transferId);throw new Error("Invalid attachment chunk.");}
    try{for(let written=0;written<chunk.length;)written+=fs.writeSync(transfer.descriptor,chunk,written);}catch(error){this.discard(transferId);throw error;}
    transfer.hash.update(chunk);transfer.received+=chunk.length;transfer.touchedAt=Date.now();
    return{received:transfer.received};
  }
  complete(payload:any){
    const transferId=String(payload?.transferId??""),transfer=this.transfers.get(transferId);
    if(!transfer)throw new Error("Attachment transfer is unavailable.");
    try{
      if(transfer.received!==transfer.size||transfer.hash.digest("hex")!==transfer.checksum)throw new Error("Attachment checksum validation failed.");
      fs.closeSync(transfer.descriptor);transfer.descriptor=-1;
      fs.renameSync(transfer.temporary,transfer.target);
      return{path:transfer.target};
    }finally{this.discard(transferId);}
  }
  close(){for(const id of [...this.transfers.keys()])this.discard(id);}
  private discard(transferId:string){
    const transfer=this.transfers.get(transferId);if(!transfer)return;this.transfers.delete(transferId);
    if(transfer.descriptor>=0)try{fs.closeSync(transfer.descriptor);}catch{}
    fs.rmSync(transfer.temporary,{force:true});
  }
  /** Removes only what this class wrote: named uploads and abandoned parts. */
  private prune(){
    const now=Date.now();
    for(const [id,transfer] of this.transfers)if(now-transfer.touchedAt>TRANSFER_IDLE_MS)this.discard(id);
    const active=new Set([...this.transfers.values()].map(item=>item.temporary));
    let names:string[];try{names=fs.readdirSync(this.directory);}catch{return;}
    for(const name of names){
      const file=path.join(this.directory,name),part=/^\.[0-9a-f-]{36}\.part$/.test(name);
      if(!part&&!UPLOAD_NAME_PATTERN.test(name)||active.has(file))continue;
      try{const stat=fs.lstatSync(file);if(stat.isFile()&&now-stat.mtimeMs>(part?TRANSFER_IDLE_MS:KEEP_MS))fs.unlinkSync(file);}catch{/* Already gone, or still open in a viewer. */}
    }
  }
}
