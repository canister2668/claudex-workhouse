import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import type {AddressInfo} from "node:net";
import Fastify from "fastify";
import {afterEach,describe,expect,it,vi} from "vitest";
import {streamClientGone} from "../../src/server/stream-client.js";
import {followStream,streamFile} from "../../src/server/stream-events.js";

const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const roots:string[]=[];
afterEach(()=>{vi.restoreAllMocks();for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});

describe("event stream cleanup",()=>{
  it("takes no slot for a screen that left while the request waited",async()=>{
    let entered=0,release=()=>{},open=0,refused=0;const gate=new Promise<void>(resolve=>{release=resolve;});
    const app=Fastify();
    app.get("/stream",async(request,reply)=>{
      entered++;await gate;
      if(streamClientGone(request,reply)){refused++;return;}
      open++;reply.hijack();reply.raw.once("close",()=>{open--;});reply.raw.writeHead(200);reply.raw.write("retry: 3000\n\n");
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
});
