// SPDX-License-Identifier: AGPL-3.0-only
// This file is part of Claudex Workhouse.

// Sends one file as a download: exact size, one byte range for resuming, and no
// more of it in memory than the receiver is about to take.
import fs from "node:fs";
import {Readable} from "node:stream";
import type {FastifyReply,FastifyRequest} from "fastify";

const READ_BYTES=512*1024;
export type ByteRange={start:number;end:number};
export type DownloadSource={
  size:number;
  /** Changes whenever the file does, so that a resumed download never joins two versions. */
  version:string;
  pieces:(range:ByteRange)=>AsyncIterable<Buffer>;
  /** False when starting later means reading everything before it. A range is still honoured, for resuming,
   *  but not announced: browsers split an announced one into parallel requests, which would each read it again. */
  seekable:boolean;
  /** Called exactly once, also when the receiver goes away or takes no content. */
  close:()=>void|Promise<void>;
};

const changed=()=>Object.assign(new Error("Download file changed while it was being read."),{statusCode:409,code:"WORKSPACE_FILE_CHANGED"});

/** null: send the whole file. Several ranges at once are answered that way too, which HTTP allows. */
export function requestedRange(header:string|undefined,size:number):ByteRange|"unsatisfiable"|null{
  const match=/^bytes=(\d*)-(\d*)$/i.exec(header?.trim()??"");
  if(!match||!match[1]&&!match[2])return null;
  const first=Number(match[1]),last=Number(match[2]);
  if(!match[1])return last&&size?{start:Math.max(0,size-last),end:size-1}:"unsatisfiable";
  if(match[2]&&last<first)return null;
  return first<size?{start:first,end:match[2]?Math.min(last,size-1):size-1}:"unsatisfiable";
}

/** Opens the file that was checked, and not another one put in its place since. */
export async function openCheckedFile(file:{real:string;size:number;device:number;inode:number}){
  const handle=await fs.promises.open(file.real,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0)).catch(error=>{throw error?.code==="ELOOP"?changed():error;});
  try{
    const opened=await handle.stat();
    if(!opened.isFile()||opened.dev!==file.device||opened.ino!==file.inode||opened.size!==file.size)throw changed();
  }catch(error){await handle.close();throw error;}
  return{
    close:()=>handle.close(),
    async*pieces({start,end}:ByteRange){
      for(let offset=start;offset<=end;){
        const buffer=Buffer.allocUnsafe(Math.min(READ_BYTES,end+1-offset)),{bytesRead}=await handle.read(buffer,0,buffer.length,offset);
        if(!bytesRead)throw changed();
        offset+=bytesRead;yield buffer.subarray(0,bytesRead);
      }
    }
  };
}

export function sendDownload(request:FastifyRequest,reply:FastifyReply,source:DownloadSource,disposition:string){
  const etag=`"${source.version}"`,condition=request.headers["if-range"];
  const range=condition===undefined||condition===etag?requestedRange(request.headers.range,source.size):null;
  reply.header("Cache-Control","no-store").header("ETag",etag);
  if(source.seekable)reply.header("Accept-Ranges","bytes");
  if(range==="unsatisfiable"){void source.close();return reply.code(416).header("Content-Range",`bytes */${source.size}`).send();}
  const{start,end}=range??{start:0,end:source.size-1};
  reply.header("Content-Type","application/octet-stream").header("Content-Length",String(end+1-start)).header("Content-Disposition",disposition);
  if(range)reply.code(206).header("Content-Range",`bytes ${start}-${end}/${source.size}`);
  // Without any body Fastify would answer HEAD with a length of 0.
  if(request.method==="HEAD"){void source.close();return reply.send(Readable.from([]));}
  // A receiver that left before the first piece never starts the generator, so closing cannot be left to it.
  const body=Readable.from(source.pieces({start,end}),{objectMode:true,highWaterMark:1});
  body.once("close",()=>void source.close());
  return reply.send(body);
}
