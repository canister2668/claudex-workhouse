import {PersistentEventStream} from "./collaboration-stream";

/**
 * The one connection that tells this screen what changed. A topic is "covered"
 * once the current connection delivered its value; pollers of a covered topic
 * stay quiet, and take over again when the connection is gone for longer than
 * a short grace. Every connection starts with the full value of each topic, so
 * reconnecting is also how a screen catches up.
 */
export type LiveNotice={name:"runtime-update"|"model-catalog";data:any};
type Watcher={onValue:(value:any)=>void;onCoverage:()=>void};
type Topic={watchers:Set<Watcher>;covered:boolean;delivered:boolean};

export const LIVE_GRACE_MS=3_000,LIVE_SILENCE_MS=40_000;
const ADD_DELAY_MS=100,REMOVE_DELAY_MS=15_000;
// The server takes this many; the views that opened later keep polling.
const MAX_TOPICS=24;
const topics=new Map<string,Topic>();
let stream:PersistentEventStream|null=null,running=false,onNotice:((notice:LiveNotice)=>void)|null=null;
let requested=new Set<string>(),openTimer:ReturnType<typeof setTimeout>|null=null,openAt=0,graceTimer:ReturnType<typeof setTimeout>|null=null,silenceTimer:ReturnType<typeof setTimeout>|null=null;
let run="",seen:Record<string,number>={};
const visible=()=>document.visibilityState!=="hidden";

const wanted=()=>[...topics.keys()].slice(0,MAX_TOPICS);
function url(){
  const query=new URLSearchParams();
  requested=new Set(wanted());
  for(const name of requested)query.append("watch",name);
  if(run){query.set("run",run);for(const [name,sequence] of Object.entries(seen))query.set(name,String(sequence));}
  const text=query.toString();return`/api/live-updates/stream${text?`?${text}`:""}`;
}
function cover(name:string,topic:Topic,covered:boolean){
  if(topic.covered===covered)return;
  topic.covered=covered;for(const watcher of [...topic.watchers])watcher.onCoverage();
}
/** Whatever this connection has not delivered by the end of the grace is polled. */
function startGrace(){
  for(const topic of topics.values())topic.delivered=false;
  if(!graceTimer)graceTimer=setTimeout(()=>{graceTimer=null;for(const [name,topic] of topics)if(!topic.delivered)cover(name,topic,false);},LIVE_GRACE_MS);
}
// A phone that changed networks can hold a connection that never fails and
// never delivers. The server speaks every 15 seconds; silence means it is gone.
function heard(){
  if(silenceTimer)clearTimeout(silenceTimer);
  silenceTimer=setTimeout(()=>{silenceTimer=null;reopen();},LIVE_SILENCE_MS);
}
function hush(){if(silenceTimer)clearTimeout(silenceTimer);silenceTimer=null;}
function receive(value:any,name:string){
  heard();
  if(name==="hello"){if(value?.run!==run){run=String(value?.run??"");seen={};}return;}
  if(name==="notice"){seen[value.name]=Math.max(seen[value.name]??0,Number(value.sequence)||0);onNotice?.({name:value.name,data:value.data});return;}
  const topic=topics.get(value?.topic);if(!topic)return;
  if(name==="unavailable"){topic.delivered=false;cover(value.topic,topic,false);return;}
  if(name!=="state")return;
  topic.delivered=true;
  for(const watcher of [...topic.watchers])watcher.onValue(value.value);
  cover(value.topic,topic,true);
}
function clearOpenTimer(){if(openTimer)clearTimeout(openTimer);openTimer=null;}
function reopen(){
  clearOpenTimer();if(!running||!visible())return;
  startGrace();
  if(stream){stream.reconnectNow();return;}
  stream=new PersistentEventStream({
    url,eventName:["hello","state","unavailable","notice","alive"],visible,onEvent:receive,onResync:()=>{},
    onStatus:status=>{if(status==="live")heard();else{hush();startGrace();}}
  });
  stream.start();
}
/** Views come and go in groups; one new connection serves them all. */
function plan(delayMs:number){
  if(!running)return;
  const at=Date.now()+delayMs;if(openTimer&&openAt<=at)return;
  clearOpenTimer();openAt=at;
  openTimer=setTimeout(()=>{
    openTimer=null;
    const names=wanted();if(names.length!==requested.size||names.some(name=>!requested.has(name)))reopen();
  },delayMs);
}
function visibility(){
  if(visible()){reopen();return;}
  // Coverage stays as it was: the return catches up, or the grace ends it.
  clearOpenTimer();if(graceTimer)clearTimeout(graceTimer);graceTimer=null;hush();stream?.stop();stream=null;
}
const online=()=>{if(running&&visible())reopen();};

export function startLiveUpdates(listener:(notice:LiveNotice)=>void){
  stopLiveUpdates();onNotice=listener;running=true;
  document.addEventListener("visibilitychange",visibility);window.addEventListener("online",online);
  reopen();
}
export function stopLiveUpdates(){
  running=false;onNotice=null;clearOpenTimer();hush();if(graceTimer)clearTimeout(graceTimer);graceTimer=null;
  stream?.stop();stream=null;requested=new Set();run="";seen={};
  document.removeEventListener("visibilitychange",visibility);window.removeEventListener("online",online);
  for(const [name,topic] of topics){topic.delivered=false;cover(name,topic,false);}
}
/**
 * `onCoverage` runs when polling for the topic should stop or start again. A
 * view does its own first read: values arrive only when something changes.
 */
export function watchLive(name:string,onValue:(value:any)=>void,onCoverage:()=>void=()=>{}){
  let topic=topics.get(name);
  if(!topic){topic={watchers:new Set(),covered:false,delivered:false};topics.set(name,topic);}
  const watcher={onValue,onCoverage},mine=topic;mine.watchers.add(watcher);
  if(!requested.has(name))plan(ADD_DELAY_MS);
  let active=true;
  return{
    covered:()=>active&&mine.covered,
    stop(){
      if(!active)return;active=false;mine.watchers.delete(watcher);
      if(!mine.watchers.size&&topics.get(name)===mine){topics.delete(name);plan(REMOVE_DELAY_MS);}
    }
  };
}
export type LiveWatch=ReturnType<typeof watchLive>;
