import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promptUploads } from "./prompt-uploads.js";
import type { WorkerCommand } from "./worker-protocol.js";

/** Base64 of one chunk stays well below the worker message limit. */
export const ATTACHMENT_CHUNK_BYTES=512*1024;
/** The server drops a worker that answers more than 1200 messages a minute. */
const CHUNKS_PER_MINUTE=500;
/** Commands whose prompt a model on the worker's own disk will read. */
export const PROMPT_COMMANDS:ReadonlySet<WorkerCommand>=new Set<WorkerCommand>(["provider.task.start","provider.session.resume","provider.session.fork","provider.session.rewind","provider.session.control"]);

type Send=(hostId:string,command:WorkerCommand,payload:unknown)=>Promise<unknown>;
const failure=(code:string,message:string,statusCode:number)=>Object.assign(new Error(message),{code,statusCode});

/** The prompt never left the server, so whoever sent it knows it did not run. */
export const attachmentNotDelivered=(error:unknown)=>["WORKER_ATTACHMENTS_UNSUPPORTED","ATTACHMENT_TRANSFER_FAILED"].includes(String((error as {code?:unknown})?.code));

/**
 * Uploads live on the server's disk. A worker on another computer cannot open
 * those paths, so the files are copied there first and the prompt it receives
 * names the copies. The caller keeps its own prompt unchanged.
 */
export class HostAttachments{
  private active=new Map<string,Promise<string>>();
  private pace=new Map<string,{startedAt:number;chunks:number}>();
  constructor(private uploadsDir:string,private send:Send,private supports:(hostId:string)=>Promise<boolean>){}

  async prepare(hostId:string,payload:any):Promise<any>{
    if(typeof payload?.prompt!=="string")return payload;
    const uploads=promptUploads(payload.prompt,this.uploadsDir);
    if(!uploads.length)return payload;
    if(!await this.supports(hostId))throw failure("WORKER_ATTACHMENTS_UNSUPPORTED","The Worker on this device must be updated before it can receive attachments.",409);
    const copies=new Map<string,string>();
    for(const upload of uploads)copies.set(upload.reference,await this.deliver(hostId,upload.name));
    // Longest first, so a name that begins another name cannot break it.
    let prompt=payload.prompt as string;
    for(const reference of [...copies.keys()].sort((a,b)=>b.length-a.length))prompt=prompt.split(reference).join(copies.get(reference)!);
    return{...payload,prompt};
  }

  private deliver(hostId:string,name:string){
    const key=`${hostId}\0${name}`,running=this.active.get(key);
    if(running)return running;
    const next=this.copy(hostId,name).catch(error=>{
      if(error?.code==="HOST_OFFLINE")throw error;
      // The task was never started, so a timeout here must not look like one.
      throw failure("ATTACHMENT_TRANSFER_FAILED","The attachment could not be sent to the device.",502);
    }).finally(()=>this.active.delete(key));
    this.active.set(key,next);
    return next;
  }

  private async waitForTurn(hostId:string){
    for(;;){
      const now=Date.now(),window=this.pace.get(hostId);
      if(!window||now-window.startedAt>=60_000){this.pace.set(hostId,{startedAt:now,chunks:1});return;}
      if(window.chunks<CHUNKS_PER_MINUTE){window.chunks++;return;}
      await new Promise(resolve=>setTimeout(resolve,window.startedAt+60_000-now));
    }
  }

  private async copy(hostId:string,name:string){
    const handle=await fs.promises.open(path.join(this.uploadsDir,name),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
    try{
      const stat=await handle.stat();
      if(!stat.isFile())throw new Error("Upload is not a file.");
      const buffer=Buffer.alloc(ATTACHMENT_CHUNK_BYTES),hash=crypto.createHash("sha256");
      for(let offset=0;offset<stat.size;){const {bytesRead}=await handle.read(buffer,0,buffer.length,offset);if(!bytesRead)break;hash.update(buffer.subarray(0,bytesRead));offset+=bytesRead;}
      const begun=await this.send(hostId,"attachment.receive.begin",{name,size:stat.size,checksum:hash.digest("hex")}) as {path?:string;transferId?:string};
      if(begun?.path)return begun.path;
      if(!begun?.transferId)throw new Error("Attachment transfer was not accepted.");
      for(let offset=0;offset<stat.size;){
        const {bytesRead}=await handle.read(buffer,0,buffer.length,offset);
        if(!bytesRead)throw new Error("Upload changed during the transfer.");
        await this.waitForTurn(hostId);
        await this.send(hostId,"attachment.receive.chunk",{transferId:begun.transferId,offset,dataBase64:buffer.subarray(0,bytesRead).toString("base64")});
        offset+=bytesRead;
      }
      const done=await this.send(hostId,"attachment.receive.complete",{transferId:begun.transferId}) as {path?:string};
      if(!done?.path)throw new Error("Attachment transfer was not completed.");
      return done.path;
    }finally{await handle.close();}
  }
}
