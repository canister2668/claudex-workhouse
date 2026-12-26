import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import type {AddressInfo} from "node:net";
import Fastify from "fastify";
import {afterEach,describe,expect,it,vi} from "vitest";
import {openStream} from "../../src/server/stream-client.js";
import {followStream,readStreamEvents,streamFile} from "../../src/server/stream-events.js";

const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const roots:string[]=[];
afterEach(()=>{vi.restoreAllMocks();for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});

describe("event stream cleanup",()=>{
  it("takes no slot for a screen that left while the request waited",async()=>{
    let entered=0,release=()=>{},open=0,refused=0;const gate=new Promise<void>(resolve=>{release=resolve;});
    const app=Fastify();
    app.get("/stream",async(request,reply)=>{
      entered++;await gate;
      let opened=false;
      openStream(request,reply,(response,onClose)=>{opened=true;open++;onClose(()=>{open--;});response.writeHead(200);response.write("retry: 3000\n\n");});
      if(!opened)refused++;
    });
    await app.listen({port:0,host:"127.0.0.1"});
    try{
      const url=`http://127.0.0.1:${(app.server.address() as AddressInfo).port}/stream`;
      const left=http.get(url);left.on("error",()=>{});
      let answer:http.IncomingMessage|undefined;const stays=http.get(url,response=>{answer=response;response.resume();});stays.on("error",()=>{});
      await vi.waitFor(()=>expect(entered).toBe(2));
      left.destroy();await wait(50);release();
      await vi.waitFor(()=>expect(answer?.statusCode).toBe(200));
      expect({open,refused}).toEqual({open:1,refused:1});
      stays.destroy();await vi.waitFor(()=>expect(open).toBe(0));
    }finally{await app.close();}
  });

  it("gives everything back once when opening a stream fails halfway",async()=>{
    let open=0,undone=0;const app=Fastify();
    app.get("/stream",async(request,reply)=>{
      openStream(request,reply,(response,onClose)=>{open++;onClose(()=>{open--;undone++;});response.writeHead(200);response.write("retry: 3000\n\n");throw new Error("subscription failed");});
    });
    await app.listen({port:0,host:"127.0.0.1"});
    try{
      const ended=new Promise<void>(resolve=>{const request=http.get(`http://127.0.0.1:${(app.server.address() as AddressInfo).port}/stream`,response=>{response.resume();response.on("error",()=>{});response.once("close",()=>resolve());});request.on("error",()=>resolve());});
      await ended;await wait(20);expect({open,undone}).toEqual({open:0,undone:1});
    }finally{await app.close();}
  });

  it("does not read followed files again when together they exceed the cache limit",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"stream-cache-"));roots.push(root);
    const ids=Array.from({length:10},(_,index)=>`claude:cache-${index}`),content="x".repeat(7_400_000);
    fs.mkdirSync(path.dirname(streamFile(root,ids[0]!)),{recursive:true});
    for(const taskId of ids)fs.writeFileSync(streamFile(root,taskId),`${JSON.stringify({taskId,sequence:1,type:"tool_completed",content})}\n`);
    const opened=vi.spyOn(fs,"openSync"),ticks=new Map<string,number>();
    const stops=ids.map(taskId=>followStream(root,taskId,read=>{expect(read(0).latestSequence).toBe(1);ticks.set(taskId,(ticks.get(taskId)??0)+1);}));
    try{await vi.waitFor(()=>expect(ids.every(id=>(ticks.get(id)??0)>=4)).toBe(true),{timeout:20_000});}
    finally{for(const stop of stops)stop();}
    expect(opened.mock.calls.filter(([file])=>String(file).startsWith(root))).toHaveLength(ids.length);
  },30_000);

  const files=(root:string,name:string,count:number,content:string)=>Array.from({length:count},(_,index)=>{
    const id=`claude:${name}-${index}`,file=streamFile(root,id);fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,`${JSON.stringify({taskId:id,sequence:1,type:"tool_completed",content})}\n`);return id;
  });

  it("reads followed files once however many they are, also while others are read",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"stream-cache-"));roots.push(root);
    // 64 files is the normal limit and 256 the hard one.
    const ids=files(root,"followed",270,"x"),others=files(root,"other",80,"x");
    const opened=vi.spyOn(fs,"openSync"),ticks=new Map<string,number>(),latest=new Map<string,number>();
    const opens=(id:string)=>opened.mock.calls.filter(([file])=>String(file)===streamFile(root,id)).length;
    const stops=ids.map(id=>followStream(root,id,read=>{latest.set(id,read(0).latestSequence);ticks.set(id,(ticks.get(id)??0)+1);}));
    const ticked=async(count:number)=>{const from=new Map(ticks);await vi.waitFor(()=>expect(ids.every(id=>(ticks.get(id)??0)-(from.get(id)??0)>=count)).toBe(true),{timeout:30_000});};
    try{
      await ticked(2);
      for(const id of others)expect(readStreamEvents(root,id).latestSequence).toBe(1);
      await ticked(3);
      expect(ids.map(opens)).toEqual(ids.map(()=>1));
      fs.appendFileSync(streamFile(root,ids[0]!),`${JSON.stringify({taskId:ids[0],sequence:2,type:"tool_completed",content:"more"})}\n`);
      await vi.waitFor(()=>expect(latest.get(ids[0]!)).toBe(2),{timeout:10_000});
      expect(opens(ids[1]!)).toBe(1);
    }finally{for(const stop of stops)stop();}
    // Nobody follows them any more, so the next read may drop them again.
    const now=Date.now();vi.spyOn(Date,"now").mockReturnValue(now+11_000);
    readStreamEvents(root,files(root,"new",1,"x")[0]!);opened.mockClear();
    for(const id of ids)readStreamEvents(root,id);
    expect(ids.filter(id=>opens(id)>0).length).toBeGreaterThan(200);
  },90_000);
});
