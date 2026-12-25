import crypto from "node:crypto";
import type {FastifyReply,FastifyRequest} from "fastify";
import {streamClientGone} from "./stream-client.js";

/**
 * One connection per screen that reports builds, the message queue, questions
 * and activity when they change. Every topic is read by one shared watcher, so
 * a second screen on the same task adds no reads, and each value equals what
 * the matching GET route answers. Connecting always sends a fresh value of
 * every watched topic, which is all a returning screen needs to catch up.
 */
export type LiveSource={
  read:()=>Promise<unknown>;
  /** What counts as a change; clocks and check times are left out. */
  signature?:(value:any)=>unknown;
  /** Longest wait between two looks; `changed` looks sooner. */
  everyMs:()=>number;
  /** The conversation the topic belongs to, for `changed` to match on. */
  threadId?:string|null;
};
export type LiveNotice={name:string;sequence:number;data:unknown};
type Viewer=(value:unknown)=>void;
type Watcher={source:LiveSource;viewers:Map<Viewer,(error:unknown)=>void>;fresh:Set<Viewer>;signature:string|null;timer:NodeJS.Timeout|null;dueAt:number;lookedAt:number;reading:boolean;again:boolean};

// A write is answered almost at once, a stream of writes twice a second.
const SETTLE_MS=50,MIN_GAP_MS=500;
export class LiveTopics{
  private watchers=new Map<string,Watcher>();
  reads=0;
  /** `onGone` runs once when the topic can no longer be read; it is not retried. */
  watch(topic:string,source:LiveSource,viewer:Viewer,onGone:(error:unknown)=>void){
    let watcher=this.watchers.get(topic);
    if(!watcher){watcher={source,viewers:new Map(),fresh:new Set(),signature:null,timer:null,dueAt:0,lookedAt:0,reading:false,again:false};this.watchers.set(topic,watcher);}
    watcher.viewers.set(viewer,onGone);watcher.fresh.add(viewer);
    void this.look(topic,watcher);
    return()=>{
      watcher.viewers.delete(viewer);watcher.fresh.delete(viewer);
      if(watcher.viewers.size)return;
      if(watcher.timer)clearTimeout(watcher.timer);
      watcher.timer=null;if(this.watchers.get(topic)===watcher)this.watchers.delete(topic);
    };
  }
  /** Something may have changed: look now, but only at what a screen watches. */
  changed(matches:(topic:string,source:LiveSource)=>boolean){
    for(const [topic,watcher] of this.watchers)if(matches(topic,watcher.source)){if(watcher.reading)watcher.again=true;else this.soon(topic,watcher);}
  }
  get size(){return this.watchers.size;}
  private soon(topic:string,watcher:Watcher){
    const delayMs=Math.max(SETTLE_MS,watcher.lookedAt+MIN_GAP_MS-Date.now());
    // Never later than already planned, so constant writes cannot starve it.
    if(!watcher.timer||watcher.dueAt>Date.now()+delayMs)this.arm(topic,watcher,delayMs);
  }
  private arm(topic:string,watcher:Watcher,delayMs:number){
    if(watcher.timer)clearTimeout(watcher.timer);
    watcher.dueAt=Date.now()+delayMs;
    watcher.timer=setTimeout(()=>{watcher.timer=null;void this.look(topic,watcher);},delayMs);watcher.timer.unref?.();
  }
  private async look(topic:string,watcher:Watcher){
    if(watcher.reading){watcher.again=true;return;}
    if(watcher.timer){clearTimeout(watcher.timer);watcher.timer=null;}
    watcher.reading=true;const fresh=new Set(watcher.fresh);let failed=false;
    try{
      this.reads++;
      const value=await watcher.source.read(),signature=JSON.stringify(watcher.source.signature?watcher.source.signature(value):value)??"";
      const all=signature!==watcher.signature;watcher.signature=signature;
      for(const viewer of [...watcher.viewers.keys()])if(all||fresh.has(viewer)){watcher.fresh.delete(viewer);viewer(value);}
    }catch(error){
      // A missing or forbidden task stays that way. Anything else is retried,
      // and a screen without a first value keeps asking for itself meanwhile.
      const status=(error as {statusCode?:number}|null)?.statusCode;
      if(status===403||status===404){failed=true;for(const [viewer,gone] of [...watcher.viewers]){watcher.viewers.delete(viewer);watcher.fresh.delete(viewer);gone(error);}}
    }finally{watcher.reading=false;watcher.lookedAt=Date.now();}
    if(!watcher.viewers.size){if(failed&&this.watchers.get(topic)===watcher)this.watchers.delete(topic);return;}
    if(watcher.again){watcher.again=false;watcher.timer=null;this.soon(topic,watcher);}
    else{let everyMs=15_000;try{everyMs=watcher.source.everyMs();}catch{}this.arm(topic,watcher,everyMs);}
  }
}

export const LIVE_TASK_TOPICS=["queue","input","activity"] as const;
export type LiveTopic={kind:"builds"}|{kind:"runs"}|{kind:typeof LIVE_TASK_TOPICS[number];provider:string;taskId:string};
const TASK_TOPIC=/^(queue|input|activity):([a-z]{1,20}):([a-zA-Z0-9:._-]{3,200})$/;
export function parseLiveTopic(text:string):LiveTopic|null{
  if(text==="builds"||text==="runs")return{kind:text};
  const match=TASK_TOPIC.exec(text);
  return match?{kind:match[1] as typeof LIVE_TASK_TOPICS[number],provider:match[2]!,taskId:match[3]!}:null;
}

export const MAX_LIVE_STREAMS=24,MAX_LIVE_TOPICS=24,LIVE_HEARTBEAT_MS=15_000;
const MAX_BACKLOG=1024*1024;
type Subscribe=(after:number,listener:(notice:LiveNotice)=>void)=>()=>void;
export type LiveStreamOptions={
  topics:LiveTopics;
  /** Applies the same checks as the GET route of that topic; throws to refuse. */
  open:(topic:LiveTopic)=>Promise<LiveSource>;
  /** The last step before the browser, as the GET routes have it. */
  present:(value:unknown)=>unknown;
  notices:Record<string,Subscribe>;
  originAllowed:(origin:string)=>boolean;
};
export class LiveStreams{
  connections=0;sent=0;
  /** Notice numbers restart with the server, so a screen says which run it saw. */
  readonly run=crypto.randomUUID();
  constructor(private options:LiveStreamOptions){}
  async handle(request:FastifyRequest,reply:FastifyReply){
    const {topics,open,present,notices,originAllowed}=this.options,query=request.query as Record<string,unknown>;
    if(typeof request.headers.origin==="string"&&!originAllowed(request.headers.origin))throw Object.assign(new Error("Origin is not allowed for event streams."),{statusCode:403});
    const names=[...new Set([query.watch??[]].flat().map(String))],wanted=names.map(name=>({name,topic:parseLiveTopic(name)}));
    if(names.length>MAX_LIVE_TOPICS||wanted.some(item=>!item.topic))throw Object.assign(new Error("Invalid live topics."),{statusCode:400});
    if(this.connections>=MAX_LIVE_STREAMS)throw Object.assign(new Error("Too many live update connections."),{statusCode:429});
    if(streamClientGone(request,reply))return;
    this.connections++;
    reply.hijack();const response=reply.raw;
    let closed=false;const stops:Array<()=>void>=[];
    const heartbeat=setInterval(()=>{if(!response.writableNeedDrain)send("alive",{});},LIVE_HEARTBEAT_MS);heartbeat.unref?.();
    const close=()=>{if(closed)return;closed=true;clearInterval(heartbeat);for(const stop of stops)stop();this.connections--;};
    const send=(event:string,data:unknown)=>{
      if(closed||response.destroyed||response.writableEnded)return;
      // A screen that stopped reading gets everything again when it returns.
      if(response.writableLength>MAX_BACKLOG){response.end();close();return;}
      this.sent++;response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    request.raw.once("close",close);response.once("close",close);response.once("error",close);
    response.writeHead(200,{"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-store, no-cache, must-revalidate","Connection":"keep-alive","X-Accel-Buffering":"no","Content-Encoding":"identity"});
    response.write("retry: 3000\n\n");
    send("hello",{run:this.run});
    for(const [name,subscribe] of Object.entries(notices)){
      const after=query.run===this.run?Number(query[name]):0;
      const stop=subscribe(Number.isSafeInteger(after)&&after>0?after:0,notice=>send("notice",{name,sequence:notice.sequence,data:notice.data}));
      if(closed)stop();else stops.push(stop);
    }
    await Promise.all(wanted.map(async({name,topic})=>{
      const gone=()=>send("unavailable",{topic:name});
      try{
        const source=await open(topic!);if(closed)return;
        stops.push(topics.watch(name,source,value=>send("state",{topic:name,value:present(value)}),gone));
      }catch{gone();}
    }));
  }
}
