import {expect,it,vi} from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {followStream,StreamSpool,readStreamEvents} from "../../src/server/stream-events.js";
import {createTurnCache,organizeConversation} from "../../src/web/conversation.js";
import type {AgentEvent} from "../../src/web/events.js";

it("shares one file poll across independent cursors and releases it on last close",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"stream-test-"));
  vi.useFakeTimers();
  const spool=new StreamSpool(root,"id","codex");
  spool.append({type:"message_delta",content:"가"});
  spool.append({type:"message_delta",content:"나"});
  const first:number[]=[],second:number[]=[];
  const stop=followStream(root,"id",read=>first.push(...read(0).events.map(e=>e.sequence)));
  const close=followStream(root,"id",read=>second.push(...read(1).events.map(e=>e.sequence)));
  try{
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(250);
    expect(first).toEqual([1,2]);
    expect(second).toEqual([2]);
    stop();
    expect(vi.getTimerCount()).toBe(1);
    expect(readStreamEvents(root,"id",2).events).toEqual([]);
    close();
    expect(vi.getTimerCount()).toBe(0);
  }finally{stop();close();vi.useRealTimers();fs.rmSync(root,{recursive:true,force:true});}
});

it("reuses completed turns and invalidates replaced history without changing output",()=>{
  const cache=createTurnCache();
  const raw:AgentEvent[]=[
    {type:"message",turnId:"a",metadata:{role:"user"},content:"first"},
    {type:"message_completed",turnId:"a",metadata:{role:"agent",phase:"final_answer"},content:"done"},
    {type:"message",turnId:"b",metadata:{role:"user"},content:"second"}
  ];
  const render=()=>organizeConversation(raw,"",true,null,null,cache);
  const prior=render();
  raw.push({type:"message_delta",turnId:"b",content:"next"});
  expect(render()[0]).toBe(prior[0]);
  raw[1]={...raw[1]!,content:"changed"};
  const next=render();
  expect(next[0]).not.toBe(prior[0]);
  expect(next).toEqual(organizeConversation(raw,"",true));
});

it("recovers the cursor after a torn append, even with a large previous record",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"stream-tail-"));
  try{
    const spool=new StreamSpool(root,"id","codex");
    spool.append({type:"message_delta",content:"a".repeat(16000)});
    fs.appendFileSync(spool.file,'{"sequence":2,"content":"torn');
    const resumed=new StreamSpool(root,"id","codex");
    resumed.append({type:"task_completed",terminal:true});
    expect(readStreamEvents(root,"id",1).events).toMatchObject([{sequence:2,terminal:true}]);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
