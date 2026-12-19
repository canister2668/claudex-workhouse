import { describe, expect, it } from "vitest";
import { organizeConversation } from "../../src/web/conversation.js";

const S="claude-session";
const user=(content:string,timestamp:string,transcriptUuid:string)=>({type:"message",content,timestamp,metadata:{role:"user",transcriptUuid}});
const answer=(content:string,timestamp:string,id:string)=>({type:"message_completed",content,itemId:`${id}:0`,threadId:S,timestamp,metadata:{itemId:`${id}:0`,threadId:S}});
const shape=(rows:any[])=>organizeConversation(rows as any,"",false,S).map(turn=>({request:turn.request.map(row=>row.content),result:turn.result.map(row=>row.content),process:turn.process.map(row=>row.content)}));

describe("a request repeated with the same words",()=>{
  it("keeps each transcript input as its own turn when the inputs are next to each other",()=>{
    expect(shape([user("계속","2026-12-18T00:00:00Z","u1"),answer("답1","2026-12-18T00:00:05Z","m1"),user("계속","2026-12-18T00:01:00Z","u2"),answer("답2","2026-12-18T00:01:05Z","m2")])).toEqual([
      {request:["계속"],result:["답1"],process:[]},
      {request:["계속"],result:["답2"],process:[]}
    ]);
  });
  it("keeps each transcript input as its own turn when another request sits between them",()=>{
    expect(shape([user("계속","2026-12-18T00:00:00Z","u1"),answer("답1","2026-12-18T00:00:05Z","m1"),user("다른 질문","2026-12-18T00:00:30Z","ux"),answer("답x","2026-12-18T00:00:35Z","mx"),user("계속","2026-12-18T00:01:00Z","u2"),answer("답2","2026-12-18T00:01:05Z","m2")])).toEqual([
      {request:["계속"],result:["답1"],process:[]},
      {request:["다른 질문"],result:["답x"],process:[]},
      {request:["계속"],result:["답2"],process:[]}
    ]);
  });
  it("still collapses one input that arrives twice with the same identity",()=>{
    expect(shape([user("계속","2026-12-18T00:00:00Z","u1"),user("계속","2026-12-18T00:00:00Z","u1"),answer("답1","2026-12-18T00:00:05Z","m1")])).toEqual([
      {request:["계속"],result:["답1"],process:[]}
    ]);
  });
});
