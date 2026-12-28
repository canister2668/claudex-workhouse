import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { taskEvents } from "../../src/server/events.js";
import { recordRemoteTurn, remoteTurnEvents, settleRemoteOutput, staleRemoteReport, withLatestRemoteTurn } from "../../src/server/remote-turns.js";
import { mergeStreamAgentLifecycle, readStreamConversation, readStreamEvents, StreamSpool } from "../../src/server/stream-events.js";
import { projectTaskListItem } from "../../src/server/task-list-projection.js";
import { organizeConversation } from "../../src/web/conversation.js";
import { mergeTerminalSnapshot } from "../../src/web/live-events.js";
import { conversationBusy, olderTurn, turnAdvanced, turnBreak, turnCursor, turnOutputComplete, turnStartedAt, withoutReplacedPieces } from "../../src/web/remote-turn.js";
import { activeTurnStartedAt } from "../../src/web/task-progress.js";

const FIRST="2026-12-22T10:23:00.000Z",SECOND="2026-12-23T00:10:00.000Z",THIRD="2026-12-23T00:18:00.000Z";
const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
let ids=0;
const makeTask=(overrides:Record<string,unknown>={})=>({id:`claude:remote:${++ids}`,provider:"claude",nativeId:"n",threadId:"thread",projectId:"p",title:"t",prompt:"첫 요청",status:"completed",createdAt:FIRST,updatedAt:FIRST,result:null,error:null,log:"",owned:true,executionHostId:"pc",metadata:{},...overrides}) as any;
function session(task:any){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"workhouse-remote-turns-"));roots.push(root);
  const append=(value:any)=>new StreamSpool(root,task.id,"claude").append({threadId:"thread",...value});
  return{
    append,
    latest:()=>readStreamEvents(root,task.id,0,1).latestSequence,
    start:()=>append({type:"task_started",content:"started"}),
    answer:(call:string,text:string,input:number)=>append({type:"message_completed",content:text,itemId:`${call}:0`,metadata:{nativeType:"assistant",outputCallId:call,outputUsage:{inputTokens:input,outputTokens:10,totalTokens:input+10}}}),
    finish:(text:string)=>append({type:"task_completed",content:text,terminal:true}),
    events:(row:any)=>remoteTurnEvents(row,mergeStreamAgentLifecycle(readStreamEvents(root,task.id).events,readStreamConversation(root,task.id)))
  };
}
const follow=(task:any,prompt:string,startedAt:string,afterSequence:number)=>recordRemoteTurn(task,{prompt,startedAt,afterSequence,previousUpdatedAt:task.updatedAt});
const turnsOf=(events:any,task:any,busy:boolean)=>organizeConversation(events,task.prompt,busy,null,turnStartedAt(task));

describe("follow-ups of a session on another computer",()=>{
  it("places each request at its own time, above its own answer",()=>{
    const first=makeTask(),stream=session(first);
    stream.start();stream.answer("a","첫 답",100);stream.finish("첫 답");
    const second=follow(first,"계속",SECOND,stream.latest());
    stream.start();stream.answer("b","둘째 답",200);stream.finish("둘째 답");
    // The same words again are still a separate request.
    const third=follow(second,"계속",THIRD,stream.latest());
    stream.start();stream.answer("c","중간 설명",300);
    const turns=turnsOf(stream.events(third),third,true);
    expect(turns.map(turn=>turn.request.map(row=>[row.content,row.timestamp]))).toEqual([[["첫 요청",FIRST]],[["계속",SECOND]],[["계속",THIRD]]]);
    expect(turns.slice(0,2).map(turn=>turn.result.map(row=>row.content))).toEqual([["첫 답"],["둘째 답"]]);
  });

  it("measures the running time from the current turn",()=>{
    const row=follow(makeTask(),"후속",SECOND,0);
    expect(turnStartedAt(row)).toBe(SECOND);
    expect(turnStartedAt(projectTaskListItem(row) as any)).toBe(SECOND);
    expect(activeTurnStartedAt([],turnStartedAt(row),Date.parse(THIRD))).toBe(Date.parse(SECOND));
    expect(taskEvents(row)[0]).toMatchObject({content:"후속",timestamp:SECOND});
    expect(turnStartedAt(makeTask())).toBe(FIRST);
  });

  it("counts the usage of one turn only",()=>{
    const first=makeTask(),stream=session(first);
    stream.start();stream.answer("a","첫 답",281_000);stream.finish("첫 답");
    const next=follow(first,"후속",SECOND,stream.latest());
    stream.start();stream.answer("b","둘째 답",510_000);
    expect(turnsOf(stream.events(next),next,true).map(turn=>turn.outputUsage?.inputTokens)).toEqual([281_000,510_000]);
  });

  it("labels no answer of a running turn as final",()=>{
    const first=makeTask(),stream=session(first);
    stream.start();stream.answer("a","첫 답",1);stream.finish("첫 답");
    const next={...follow(first,"후속",SECOND,stream.latest()),status:"running"};
    stream.start();stream.answer("b","중간 설명",1);
    // This is the state a list refresh used to leave behind: running, no stream.
    expect(conversationBusy(next,"History")).toBe(true);
    const turn=turnsOf(stream.events(next),next,conversationBusy(next,"History")).at(-1)!;
    expect(turn.active).toBe(true);expect(turn.result).toEqual([]);
    expect(turnOutputComplete(stream.events(next) as any)).toBe(false);
    stream.answer("c","진짜 최종",1);stream.finish("진짜 최종");
    const done={...next,status:"completed"};
    expect(turnsOf(stream.events(done),done,false).at(-1)!.result.map(row=>row.content)).toEqual(["진짜 최종"]);
    expect(turnOutputComplete(stream.events(done) as any)).toBe(true);
  });

  it("leaves output that arrives late in the turn that produced it",()=>{
    const first=makeTask(),stream=session(first);
    stream.start();
    const next=follow(first,"후속",SECOND,stream.latest());
    stream.answer("a","늦은 첫 답",1);stream.finish("늦은 첫 답");stream.start();stream.answer("b","둘째 답",1);
    expect(turnsOf(stream.events(next),next,true)[0]!.result.map(row=>row.content)).toEqual(["늦은 첫 답"]);
  });

  it("keeps earlier turns when the running one fills the replay window",()=>{
    const first=makeTask(),stream=session(first);
    stream.start();stream.answer("a","첫 답",1);stream.finish("첫 답");
    const next=follow(first,"후속",SECOND,stream.latest());
    stream.start();for(let index=0;index<2100;index++)stream.append({type:"tool_progress",content:"x"});
    const turns=turnsOf(stream.events(next),next,true);
    expect(turns.map(turn=>turn.request[0]?.content)).toEqual(["첫 요청","후속"]);
    expect(turns[0]!.result.map(row=>row.content)).toEqual(["첫 답"]);
  });

  it("does not double the request already shown when the snapshot is read",()=>{
    const first=makeTask(),stream=session(first);
    stream.start();stream.finish("완료");
    const next=follow(follow(first,"계속",SECOND,stream.latest()),"계속",THIRD,stream.latest());
    stream.start();
    const shown=[{type:"message",content:"계속",timestamp:THIRD,taskId:next.id,metadata:{role:"user",section:"request",remoteTurn:THIRD}}];
    const merged=mergeTerminalSnapshot(stream.events(next) as any,shown as any);
    expect(merged.filter(event=>event.metadata?.role==="user").map(event=>event.timestamp)).toEqual([FIRST,SECOND,THIRD]);
  });
});

describe("state reported around a turn change",()=>{
  it("ignores the previous turn's final state until the new process reports",()=>{
    const row=follow(makeTask(),"후속",SECOND,0),now=Date.parse(SECOND)+1_000;
    expect(staleRemoteReport(row,{status:"completed",updatedAt:FIRST},now)).toBe(true);
    expect(staleRemoteReport(row,{status:"failed",updatedAt:SECOND},now)).toBe(false);
    expect(staleRemoteReport(row,{status:"completed",updatedAt:FIRST},now+60_000)).toBe(false);
    expect(staleRemoteReport(makeTask(),{status:"completed",updatedAt:FIRST},now)).toBe(false);
  });
  it("restores the newest request over a row read before it",()=>{
    const old=makeTask(),row=follow(old,"후속",SECOND,7);
    expect(withLatestRemoteTurn(old)).toMatchObject({prompt:"후속",metadata:{turnStartedAt:SECOND}});
    expect(turnCursor(withLatestRemoteTurn(old))).toBe(7);
    expect(withLatestRemoteTurn(row)).toBe(row);
  });
  it("restarts positions after the stream file expired",()=>{
    const row=follow(follow(makeTask(),"둘째",SECOND,900),"셋째",THIRD,0);
    expect(row.metadata.remoteTurns.map((turn:any)=>turn.afterSequence)).toEqual([0,0,0]);
  });
  it("notices a new turn on the same task, and only for remote sessions",()=>{
    const shown=makeTask(),running=follow({...shown,status:"running"},"후속",SECOND,0);
    expect(turnAdvanced(shown,running)).toBe(true);
    // A queued message can start before the page saw the first turn end.
    expect(turnAdvanced({...shown,status:"running"},running)).toBe(true);
    expect(turnAdvanced(running,running)).toBe(false);
    expect(olderTurn(shown,running)).toBe(true);
    const local=makeTask({executionHostId:"local"});
    expect(turnAdvanced(local,{...local,status:"running"})).toBe(false);
    expect(conversationBusy({...local,status:"running"},"History")).toBe(false);
    expect(remoteTurnEvents(local,taskEvents(local))).toBeNull();
  });
});

describe("a turn whose output did not arrive whole",()=>{
  const answer="첫 문장입니다. 가운데 문장이 여기 있습니다. 끝입니다.",at="2026-12-23T00:20:00.000Z",soon=Date.parse(at)+5_000;
  const delta=(sequence:number,content:string,itemId="b")=>({type:"message_delta",content,sequence,itemId,provider:"claude"} as any);
  const row=(overrides:Record<string,unknown>={})=>makeTask({status:"completed",result:answer,updatedAt:at,...overrides}) as any;
  const texts=(events:any[])=>events.filter(event=>event.type.startsWith("message")).map(event=>event.content);
  const earlier=[{type:"task_started",content:"",sequence:1},{type:"message_completed",content:"이전 답",itemId:"a",sequence:2},{type:"task_completed",content:"",sequence:3},{type:"task_started",content:"",sequence:4}] as any[];

  it("shows the reported answer instead of a single piece from its middle, and waits for the rest",()=>{
    const settled=settleRemoteOutput(row(),[...earlier,delta(5,"문장이 여기 ")],soon);
    expect(texts(settled.events)).toEqual(["이전 답",answer]);expect(settled.outputPending).toBe(true);
    const shown=organizeConversation(mergeTerminalSnapshot(settled.events as any,withoutReplacedPieces([delta(5,"문장이 여기 ")],settled.events as any)),"",false);
    expect(JSON.stringify(shown)).not.toContain('"문장이 여기 "');expect(JSON.stringify(shown)).toContain(answer);
    // Stored by an older Worker, whose lost pieces never come.
    expect(settleRemoteOutput(row(),[...earlier,delta(5,"문장이 여기 ")],soon+3_600_000).outputPending).toBe(false);
  });
  it("leaves a whole answer alone, streamed or complete",()=>{
    const end={type:"task_completed",content:"",sequence:9} as any;
    const streamed=[...earlier,delta(5,answer.slice(0,9)),delta(6,answer.slice(9)),end],complete=[...earlier,{type:"message_completed",content:`서두. ${answer}`,itemId:"b",sequence:5},end] as any[];
    expect(settleRemoteOutput(row(),streamed,soon)).toEqual({events:streamed,outputPending:false});
    expect(settleRemoteOutput(row(),complete,soon)).toEqual({events:complete,outputPending:false});
    const other=[...earlier,{type:"message_completed",content:"다른 말",itemId:"b",sequence:5},end] as any[];
    expect(settleRemoteOutput(row(),other,soon).events).toEqual(other);
  });
  it("puts the answer before the closing event when only that one came",()=>{
    const settled=settleRemoteOutput(row(),[...earlier,delta(5,"."),{type:"task_completed",content:"",sequence:9} as any],soon);
    expect(settled.events.map(event=>event.type).slice(-2)).toEqual(["message","task_completed"]);expect(settled.outputPending).toBe(false);
  });
  it("never calls a running, unreachable or interrupted turn finished",()=>{
    const events=[...earlier,delta(5,"말하던 중")];
    expect(settleRemoteOutput(row({status:"running",result:null}),events,soon)).toEqual({events,outputPending:false});
    const cause={metadata:{interruptionCause:"worker-host-restarted"}};
    expect(settleRemoteOutput(row({status:"stopped",result:null,...cause}),events,soon).outputPending).toBe(false);
    expect(turnBreak(row({status:"stopped",...cause}))).toBe("interrupted");
    expect(turnBreak(row({status:"unknown"}))).toBe("disconnected");
    expect(turnBreak(row(),true)).toBe("receiving");expect(turnBreak(row())).toBe("");
    expect(turnBreak(row({status:"stopped"}))).toBe("");
    expect(turnBreak({...row({status:"stopped",...cause}),executionHostId:"local"})).toBe("");
  });
});

describe("an edited request of a session on another computer",()=>{
  const FOURTH="2026-12-23T00:20:00.000Z",FIFTH="2026-12-23T00:30:00.000Z";
  const texts=(events:any)=>events.filter((event:any)=>event.type==="message"||event.type==="message_completed").map((event:any)=>event.content);
  it("takes the place of the old request, its answer and everything later",()=>{
    const first=makeTask(),stream=session(first);
    const turn=(name:string)=>{stream.start();stream.answer(name,`답 ${name}`,10);stream.finish(`답 ${name}`);};
    turn("1");const second=follow(first,"둘",SECOND,stream.latest());turn("2");const third=follow(second,"셋",THIRD,stream.latest());turn("3");
    const edited=recordRemoteTurn(third,{prompt:"둘 고침",startedAt:FOURTH,afterSequence:stream.latest()},SECOND);
    expect(texts(stream.events(edited))).toEqual(["첫 요청","답 1","둘 고침"]);
    turn("4");expect(texts(stream.events(edited))).toEqual(["첫 요청","답 1","둘 고침","답 4"]);
    expect(turnCursor(edited as any)).toBeGreaterThan(0);
    // Editing the edited request, or the opening one, hides all earlier attempts too.
    const twice=recordRemoteTurn(edited,{prompt:"둘 또 고침",startedAt:FIFTH,afterSequence:stream.latest()},FOURTH);turn("5");
    expect(texts(stream.events(twice))).toEqual(["첫 요청","답 1","둘 또 고침","답 5"]);
    const opening=recordRemoteTurn(third,{prompt:"처음 고침",startedAt:FIFTH,afterSequence:stream.latest()},FIRST);turn("6");
    expect(texts(stream.events(opening))).toEqual(["처음 고침","답 6"]);
  });
});
