// SPDX-License-Identifier: AGPL-3.0-only
// This file is part of Claudex Workhouse.

// Answers one question for a browser whose connection dropped or timed out in
// the middle of a write: did that request reach the server, and what became of
// it? The browser asks by Idempotency-Key and never sends the write again.

export const IDEMPOTENCY_KEY_PATTERN=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type RequestOutcome=
  |{state:"missing"}
  |{state:"pending"}
  |{state:"unknown"}
  |{state:"completed";response?:unknown}
  |{state:"failed";statusCode:number;error:Record<string,unknown>};
export type StoredRequestOutcome={state:string;response:unknown;ownerToken:string|null};

type Entry={actor:string;requestId:string|null;phase:"receiving"|"running"|"settled"|"abandoned";keepBody:boolean;statusCode:number;body:string|null;expiresAt:number};

const ENTRY_TTL_MS=10*60_000,RUNNING_TTL_MS=60*60_000,MAX_ENTRIES=500,MAX_BODY_CHARS=256*1024;
// Only message sends and task starts keep their answer. Other writes (sign-in,
// pairing, credentials) can carry one-time secrets, so just their result is kept.
const KEEPS_BODY=/^\/api\/(?:tasks|codex\/threads|collaborations|quota-reservations)(?:\/|$)/;

function parseObject(text:string|null):Record<string,unknown>|undefined{
  if(!text)return undefined;
  try{const value=JSON.parse(text);return value&&typeof value==="object"&&!Array.isArray(value)?value:undefined;}catch{return undefined;}
}

export class RequestOutcomes{
  private readonly entries=new Map<string,Entry>();
  constructor(private readonly ownerToken:string,private readonly now:()=>number=Date.now){}

  /** False when the browser was already told that this request never arrived. */
  begin(key:string,actor:string,pathname:string,requestId:string|null){
    this.prune();
    const previous=this.entries.get(key);
    // A deliberate retry reuses the key under a new request id and may run. The
    // late copy of the original request may not.
    if(previous?.phase==="abandoned"&&(previous.requestId===null||previous.requestId===requestId))return false;
    this.entries.delete(key);
    this.entries.set(key,{actor,requestId,phase:"receiving",keepBody:KEEPS_BODY.test(pathname),statusCode:0,body:null,expiresAt:this.now()+RUNNING_TTL_MS});
    return true;
  }
  /** The whole body arrived, so the handler runs even if the browser is gone. */
  running(key:string){const entry=this.entries.get(key);if(entry?.phase==="receiving")entry.phase="running";}
  /** The connection closed before the body was complete: nothing was executed. */
  aborted(key:string){if(this.entries.get(key)?.phase==="receiving")this.entries.delete(key);}
  settle(key:string,statusCode:number,payload:unknown){
    const entry=this.entries.get(key);if(!entry||entry.phase==="abandoned"||entry.phase==="settled")return;
    entry.phase="settled";entry.statusCode=statusCode;entry.expiresAt=this.now()+ENTRY_TTL_MS;
    const body=typeof payload==="string"?payload:Buffer.isBuffer(payload)?payload.toString("utf8"):null;
    // A repeat of a request that is still running; the stored claim knows more.
    if(statusCode===409&&parseObject(body)?.code==="REQUEST_PENDING"){this.entries.delete(key);return;}
    entry.body=body!==null&&body.length<=MAX_BODY_CHARS&&(entry.keepBody||statusCode>=400)?body:null;
  }

  async lookup(key:string,actor:string,requestId:string|null,stored:()=>Promise<StoredRequestOutcome|null>):Promise<RequestOutcome>{
    this.prune();
    const entry=this.entries.get(key);
    if(entry&&entry.actor!==actor)return{state:"unknown"};
    if(entry?.phase==="abandoned")return{state:"missing"};
    if(entry&&entry.phase!=="settled")return{state:"pending"};
    if(entry&&entry.statusCode>=400)return{state:"failed",statusCode:entry.statusCode,error:parseObject(entry.body)??{}};
    const remembered=parseObject(entry?.body??null);
    if(remembered)return{state:"completed",response:remembered};
    const row=await stored();
    if(row?.state==="completed")return{state:"completed",response:row.response};
    if(row?.state==="failed"){const error=row.response&&typeof row.response==="object"?row.response as Record<string,unknown>:{};return{state:"failed",statusCode:Number(error.statusCode)||500,error};}
    // A claim left by an earlier server process never finishes; whether its
    // work started cannot be told from here.
    if(row)return{state:row.ownerToken===this.ownerToken?"pending":"unknown"};
    if(entry)return{state:"completed"};
    // It may have arrived while the database was being read.
    if(this.entries.has(key))return{state:"pending"};
    // The browser hands the text back to the person after this answer, so a
    // copy still travelling through a proxy must not run later.
    this.entries.set(key,{actor,requestId,phase:"abandoned",keepBody:false,statusCode:0,body:null,expiresAt:this.now()+ENTRY_TTL_MS});
    return{state:"missing"};
  }

  private prune(){
    const now=this.now();
    for(const [key,entry] of this.entries)if(entry.expiresAt<=now)this.entries.delete(key);
    if(this.entries.size<=MAX_ENTRIES)return;
    for(const [key,entry] of this.entries){
      if(this.entries.size<=MAX_ENTRIES)break;
      if(entry.phase==="settled")this.entries.delete(key);
    }
  }
}
