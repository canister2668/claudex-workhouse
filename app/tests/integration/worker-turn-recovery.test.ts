import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import Fastify from "fastify";
import fastifyWebsocket from "@fastify/websocket";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";
import { DesktopWorkerClient } from "../../src/server/desktop-worker/client.js";
import { loadWorkerConfig, saveWorkerConfig } from "../../src/server/desktop-worker/config.js";
import { StreamSpool, streamFile } from "../../src/server/stream-events.js";
import { WorkerHub } from "../../src/server/worker-hub.js";

// A real server hub and a real Worker with a cable between them that can be cut
// or go silent. The database is replaced by one that is as slow, and refuses as
// many requests, as the real one does on an overloaded computer.
const until=async(check:()=>unknown,timeout=30_000)=>{for(const end=Date.now()+timeout;Date.now()<end;await new Promise(resolve=>setTimeout(resolve,25)))if(await check())return;throw new Error("condition timed out");};
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));

class SlowDatabase{
  tasks=new Map<string,any>();host:any;credential:any;delay=0;pending=0;refused=0;calls=0;private line=Promise.resolve();
  private async run<T>(work:()=>T):Promise<T>{
    this.calls++;
    if(this.pending>=256){this.refused++;throw new Error("Database request queue is full.");}
    this.pending++;
    const turn=this.line.then(()=>this.delay?pause(this.delay):undefined);this.line=turn.then(()=>{});
    try{await turn;return work();}finally{this.pending--;}
  }
  getHost(){return this.run(()=>this.host);}
  upsertHost(value:any){return this.run(()=>this.host=value);}
  getWorkerCredential(){return this.run(()=>this.credential);}
  getTask(id:string){return this.run(()=>this.tasks.get(id)??null);}
  upsertTask(value:any){return this.run(()=>{this.tasks.set(value.id,value);return value;});}
}

class Cable{
  silent=false;private links=new Set<net.Socket>();private server:net.Server;port=0;
  constructor(private target:()=>number){this.server=net.createServer(near=>{
    const far=net.connect(this.target(),"127.0.0.1");this.links.add(near);this.links.add(far);
    // Silent: everything is still accepted here, and nothing arrives there.
    near.on("data",data=>{if(!this.silent)far.write(data);});far.on("data",data=>{if(!this.silent)near.write(data);});
    for(const[one,other]of[[near,far],[far,near]] as const){one.on("error",()=>{});one.on("close",()=>{other.destroy();this.links.delete(one);});}
  });}
  async open(){await new Promise<void>(resolve=>this.server.listen(0,"127.0.0.1",resolve));this.port=(this.server.address() as net.AddressInfo).port;}
  cut(){for(const link of this.links)link.destroy();}
  close(){this.cut();return new Promise(resolve=>this.server.close(resolve));}
}

async function setup(){
  const temp=path.resolve("../data");fs.mkdirSync(temp,{recursive:true});
  const base=fs.mkdtempSync(path.join(temp,"worker-recovery-")),home=path.join(base,"worker"),root=path.join(base,"server");fs.mkdirSync(home,{recursive:true});fs.mkdirSync(root);
  vi.stubEnv("CLAUDEX_WORKHOUSE_WORKER_HOME",home);vi.stubEnv("HOME",base);
  const db=new SlowDatabase(),hostId=crypto.randomUUID(),credential="test-only",hash=crypto.createHash("sha256").update(credential).digest("hex");
  db.host={id:hostId,type:"worker",status:"offline",capabilities:{}};db.credential={hostId,credentialHash:hash,credentialVersion:1};
  let hub:WorkerHub,app:any,port=0;
  const serve=async()=>{hub=new WorkerHub(db as any,root);app=Fastify({logger:false});await app.register(fastifyWebsocket,{options:{maxPayload:1024*1024}});await hub.register(app);await app.listen({host:"127.0.0.1",port});port=app.server.address().port;};
  const halt=async()=>{hub.shutdown();await app.close();};
  await serve();const cable=new Cable(()=>port);await cable.open();
  const config=loadWorkerConfig();Object.assign(config,{serverUrl:`http://127.0.0.1:${cable.port}`,hostId,credential});saveWorkerConfig(config);
  let client:DesktopWorkerClient|null=null,running:Promise<unknown>=Promise.resolve();
  const work=()=>{client=new DesktopWorkerClient();running=client.run();};
  const rest=async()=>{client?.stop();client=null;await running;};
  /** A session on the PC: its state file, its event file and the server's row. */
  const processes:ChildProcess[]=[];
  const session=(name:string)=>{
    // The Worker recognises its own processes by the script and the marker.
    const child=spawn(process.execPath,["-e","setInterval(()=>{},1000)","claude-worker",`m-${name}`],{stdio:"ignore"});processes.push(child);
    const id=`claude:remote:${name}`,stateFile=path.join(home,`${name}.json`),at=new Date().toISOString(),spool=new StreamSpool(home,id,"claude");
    const state:any={marker:`m-${name}`,status:"running",sessionId:`thread-${name}`,result:null,updatedAt:at,pid:child.pid!};
    const save=()=>fs.writeFileSync(stateFile,JSON.stringify(state));save();
    const stored=loadWorkerConfig();stored.tasks.push({id,provider:"claude",workspaceId:"w",stateFile,pid:child.pid!,marker:state.marker,createdAt:at,updatedAt:at,status:"running",threadId:state.sessionId,lastForwardedSequence:0} as any);saveWorkerConfig(stored);
    db.tasks.set(id,{id,provider:"claude",status:"running",executionHostId:hostId,threadId:state.sessionId,prompt:"ask",createdAt:at,updatedAt:at,result:null,metadata:{}});
    let item=0;
    return{
      id,state,save,kill:()=>new Promise(resolve=>{child.once("exit",resolve);child.kill("SIGKILL");}),begin(){spool.append({type:"task_started",content:"started"});},
      say(pieces:number,step?:()=>unknown){const itemId=`item-${++item}`;return(async()=>{let text="";for(let index=0;index<pieces;index++){const piece=`${name}-${item}-${index} `;text+=piece;spool.append({type:"message_delta",content:piece,itemId});if(step&&index%20===19)await step();}spool.append({type:"message_completed",content:text,itemId});return text;})();},
      finish(result:string){spool.append({type:"task_completed",content:result,terminal:true});state.status="completed";state.result=result;state.updatedAt=new Date().toISOString();save();},
      original:()=>rows(home,id).map(event=>`${event.type}|${event.itemId}|${event.content}`),
      received:()=>rows(root,id).map(event=>`${event.type}|${event.itemId}|${event.content}`)
    };
  };
  const rows=(folder:string,id:string)=>[`${streamFile(folder,id)}.1`,streamFile(folder,id)].flatMap(file=>fs.existsSync(file)?fs.readFileSync(file,"utf8").trim().split("\n").filter(Boolean).map(line=>JSON.parse(line)):[]);
  const same=(item:{original():string[];received():string[]},timeout?:number)=>until(()=>item.received().length>=item.original().length,timeout).catch(()=>{}).then(()=>expect(item.received()).toEqual(item.original()));
  const close=async()=>{await rest();await cable.close();await halt();for(const child of processes)child.kill("SIGKILL");fs.rmSync(base,{recursive:true,force:true,maxRetries:20,retryDelay:100});};
  return{base,home,root,db,hostId,credential,cable,session,work,rest,same,serve,halt,close,online:()=>hub.isOnline(hostId),get port(){return port;}};
}
type World=Awaited<ReturnType<typeof setup>>;
let world:World;
beforeEach(async()=>{world=await setup();});
afterEach(async()=>{await world.close();vi.unstubAllEnvs();},30_000);

describe("the answer of a session on a PC reaches the server whole",()=>{
  it("when the connection goes silent and drops while pieces are sent",async()=>{
    const talk=world.session("cut");talk.begin();world.work();await until(world.online);
    let rounds=0;const text=await talk.say(400,async()=>{rounds++;if(rounds===5)world.cable.silent=true;if(rounds===12){world.cable.cut();world.cable.silent=false;}await pause(60);});
    talk.finish(text);await world.same(talk);
    await until(()=>world.db.tasks.get(talk.id).status==="completed");
  },60_000);

  it("when the server restarts in the middle",async()=>{
    const talk=world.session("restart");talk.begin();world.work();await until(world.online);
    let rounds=0;const text=await talk.say(400,async()=>{rounds++;if(rounds===6)await world.halt();if(rounds===12)await world.serve();await pause(60);});
    talk.finish(text);await world.same(talk);
  },60_000);

  it("when the Worker restarts in the middle, and marks a session that died with it",async()=>{
    const alive=world.session("alive"),lost=world.session("lost");alive.begin();lost.begin();
    world.work();await until(world.online);world.cable.silent=true;
    const text=await alive.say(300,()=>pause(20));await lost.say(300,()=>pause(5));alive.finish(text);
    await world.rest();await lost.kill();world.cable.cut();world.cable.silent=false;world.work();
    await world.same(alive);await world.same(lost);
    await until(()=>world.db.tasks.get(lost.id).status==="stopped");
    expect(world.db.tasks.get(lost.id).metadata).toMatchObject({interruptionCause:"worker-host-restarted",recoveryState:"eligible"});
    expect(world.db.tasks.get(alive.id)).toMatchObject({status:"completed",result:text});
  },60_000);

  it("and a session whose process is killed is reported as interrupted, not as finished",async()=>{
    const talk=world.session("killed");talk.begin();world.work();await until(world.online);await talk.say(30);await pause(400);
    expect(world.db.tasks.get(talk.id).status).toBe("running");await talk.kill();
    await until(()=>world.db.tasks.get(talk.id).status==="stopped",15_000);
    expect(world.db.tasks.get(talk.id).metadata).toMatchObject({interruptionCause:"worker-process-lost",recoveryState:"eligible"});await world.same(talk);
  },30_000);

  it("when the server is very slow and several sessions talk at once",async()=>{
    const talks=["a","b","c"].map(name=>world.session(name));for(const talk of talks)talk.begin();
    const texts=await Promise.all(talks.map(talk=>talk.say(700)));
    world.db.delay=40;world.work();
    talks.forEach((talk,index)=>talk.finish(texts[index]!));
    for(const talk of talks)await world.same(talk);
  },90_000);

  it("when more was written during the break than one reading holds",async()=>{
    const talk=world.session("long");talk.begin();const first=await talk.say(3000),last=await talk.say(1500);expect(first).not.toBe(last);
    talk.finish(last);world.work();await world.same(talk);
  },60_000);
});

describe("a Worker that has not been updated",()=>{
  it("loses nothing it sent in one burst to a slow server",async()=>{
    const talk=world.session("old");world.db.delay=20;
    const socket=new WebSocket(`ws://127.0.0.1:${world.port}/worker/connect?hostId=${world.hostId}`);let generation="",closed="";
    socket.on("close",(_code,reason)=>{closed=reason.toString();});
    socket.on("message",raw=>{const message=JSON.parse(raw.toString());
      if(message.type==="auth.challenge")socket.send(JSON.stringify({type:"auth.response",hostId:world.hostId,challengeId:message.challengeId,response:crypto.createHmac("sha256",crypto.createHash("sha256").update(world.credential).digest()).update(message.challenge).digest("hex"),sequence:1,workerVersion:"1.0.9",packageSha256:null,updaterProtocolVersion:1}));
      if(message.type==="auth.accepted")generation=message.generation;});
    await until(()=>generation);const total=2500;
    for(let index=1;index<=total;index++)socket.send(JSON.stringify({type:"event",generation,sequence:index+1,eventId:`old:${index}`,taskId:talk.id,event:{type:"message_delta",content:`${index} `,itemId:"one"}}));
    await until(()=>talk.received().length>=total,20_000).catch(()=>{});
    expect(closed).toBe("");expect(talk.received()).toEqual(Array.from({length:total},(_value,index)=>`message_delta|one|${index+1} `));socket.close();
  },60_000);
});
