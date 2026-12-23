import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {spawn} from "node:child_process";
import {afterEach,describe,expect,it} from "vitest";

// Runs the real Antigravity worker against a fake `agy` that prints the
// stream-json shapes measured from agy 1.5.32: per-segment text deltas, tool
// steps, a file write that stays ACTIVE while the file changes, a record torn
// across two lines, and a step type Workhouse does not model.
const appRoot=path.resolve(__dirname,"../..");
const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});

function fakeAgy(dir:string,target:string){
  const line=(value:unknown)=>JSON.stringify(value);
  const step=(index:number,state:string,extra:Record<string,unknown>)=>line({event:"step_update",step_update:{conversation_id:"conv-1",step_index:index,state,...extra}});
  const lines=[
    line({event:"init",conversation_id:"conv-1",init:{model:"fake"}}),
    step(0,"DONE",{step_type:"user_input"}),
    step(1,"ACTIVE",{step_type:"agent_response",text_delta:"I will edit "}),
    step(1,"DONE",{step_type:"agent_response",text_delta:"the file.\n"}),
    step(2,"ACTIVE",{step_type:"tool",tool_name:"edit_file",tool_info:{name:"edit_file",parameters:{Path:target}}}),
    "__EDIT__",
    step(2,"DONE",{step_type:"tool",tool_name:"edit_file",tool_info:{name:"edit_file",parameters:{Path:target}}}),
    step(3,"DONE",{step_type:"mystery_step"}),
    // A quick edit: the write lands before ACTIVE is printed.
    "__QUICK__",
    step(5,"ACTIVE",{step_type:"tool",tool_name:"edit_file",tool_info:{name:"edit_file",parameters:{Path:target}}}),
    step(5,"DONE",{step_type:"tool",tool_name:"edit_file",tool_info:{name:"edit_file",parameters:{Path:target}}}),
    // One record split by a stray newline inside a string.
    '{"event":"step_update","step_update":{"conversation_id":"conv-1","step_index":4,"state":"ACTIVE","step_type":"agent_response","text_delta":"Done',
    'now."}}',
    line({event:"result",result:{conversation_id:"conv-1",status:"SUCCESS",response:"I will edit the file.\nDone\nnow."}})
  ];
  const script=["#!/bin/sh",...lines.map(item=>item==="__EDIT__"?`sleep 1; printf 'alpha\\nbeta\\ngamma\\n' > '${target}'`:item==="__QUICK__"?`sleep 1; printf 'alpha\\nbeta\\ngamma\\ndelta\\n' > '${target}'; sleep 1`:`printf '%s\\n' '${item.replaceAll("'","'\\''")}'`)].join("\n");
  const file=path.join(dir,"agy");
  fs.writeFileSync(file,`${script}\n`,{mode:0o755});
  return file;
}

// A fake `agy` built from step records and shell lines (prefixed with "$ ").
function scriptedAgy(dir:string,items:(Record<string,unknown>|string)[]){
  const script=["#!/bin/sh",...items.map(item=>typeof item==="string"?item.slice(2):`printf '%s\\n' '${JSON.stringify(item).replaceAll("'","'\\''")}'`)].join("\n");
  const file=path.join(dir,"agy");
  fs.writeFileSync(file,`${script}\n`,{mode:0o755});
  return file;
}
const agyStep=(index:number,state:string,tool:string,target:string)=>({event:"step_update",step_update:{conversation_id:"conv-1",step_index:index,state,step_type:"tool",tool_name:tool,tool_info:{name:tool,parameters:{Path:target}}}});

async function runWorker(root:string,binary:string,cwd:string){
  const statePath=path.join(root,"state.json"),taskId=`antigravity:${crypto.randomUUID()}`;
  const child=spawn(process.execPath,["--import","tsx",path.join(appRoot,"src/server/antigravity-worker.ts"),statePath,taskId,binary,"new",cwd,"marker",":danger-full-access","fake","default","consumer","default","","edit it"],{cwd:appRoot,env:{...process.env,CLAUDEX_WORKHOUSE_DATA_ROOT:root},stdio:"ignore"});
  await new Promise<void>((resolve,reject)=>{child.once("exit",()=>resolve());child.once("error",reject);});
  const hash=crypto.createHash("sha256").update(taskId).digest("hex");
  const events=fs.readFileSync(path.join(root,"data","stream-events",`${hash}.ndjson`),"utf8").trim().split("\n").map(row=>JSON.parse(row));
  return{state:JSON.parse(fs.readFileSync(statePath,"utf8")),events};
}

describe("Antigravity worker live stream",()=>{
  it("streams segments, file changes and unknown steps as separate live events",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"agy-worker-"));roots.push(root);
    const cwd=path.join(root,"ws");fs.mkdirSync(cwd);
    const target=path.join(cwd,"notes.txt");fs.writeFileSync(target,"alpha\nbeta\n");
    const {state,events}=await runWorker(root,fakeAgy(root,target),cwd);

    expect(state.status).toBe("completed");
    // Each agent_response step is its own stream item.
    const deltas=events.filter(event=>event.type==="message_delta");
    expect(deltas.map(event=>[event.itemId,event.content])).toEqual([["agy-step-1","I will edit "],["agy-step-1","the file.\n"],["agy-step-4","Done\nnow."]]);
    // The file write is reported with its real diff.
    const started=events.find(event=>event.type==="file_change_started"),completed=events.find(event=>event.type==="file_change_completed");
    // The start names the target without counting it as changed yet.
    expect(started).toMatchObject({itemId:"agy-step-2",metadata:{targetPath:"notes.txt",pathBase:"task-cwd"}});
    expect(started.metadata.path).toBeUndefined();
    expect(completed).toMatchObject({itemId:"agy-step-2",metadata:{path:"notes.txt",additions:1,deletions:0}});
    expect(completed.content).toContain("+ gamma");
    // The quick edit falls back to the content seen at the previous write.
    const quick=events.find(event=>event.type==="file_change_completed"&&event.itemId==="agy-step-5");
    expect(quick).toMatchObject({metadata:{path:"notes.txt",additions:1,deletions:0}});
    expect(quick.content).toContain("+ delta");
    // An unmodelled step type is kept as folded "other activity".
    expect(events.find(event=>event.metadata?.otherActivity)).toMatchObject({type:"unknown",metadata:{nativeType:"mystery_step"}});
    expect(state.log).toContain("[workhouse] unrecognized Gemini event type: mystery_step");
    // The final card is the closing segment; the task result keeps the whole response.
    expect(events.find(event=>event.type==="message_completed")).toMatchObject({itemId:"agy-step-4",content:"Done\nnow."});
    expect(state.result).toBe("I will edit the file.\nDone\nnow.");
    expect(events.at(-1)).toMatchObject({type:"task_completed",terminal:true});
  },30_000);

  it("uses text seen through a read as the before side of a quick edit",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"agy-worker-"));roots.push(root);
    const cwd=path.join(root,"ws");fs.mkdirSync(cwd);
    const target=path.join(cwd,"notes.txt");fs.writeFileSync(target,"alpha\n");
    const binary=scriptedAgy(root,[
      {event:"init",conversation_id:"conv-1",init:{model:"fake"}},
      agyStep(1,"ACTIVE","view_file",target),agyStep(1,"DONE","view_file",target),
      `$ sleep 1; printf 'alpha\\nbeta\\n' > '${target}'`,
      agyStep(2,"ACTIVE","edit_file",target),agyStep(2,"DONE","edit_file",target),
      {event:"result",result:{conversation_id:"conv-1",status:"SUCCESS",response:"ok"}}
    ]);
    const {events}=await runWorker(root,binary,cwd);
    const quick=events.find(event=>event.type==="file_change_completed");
    expect(quick).toMatchObject({itemId:"agy-step-2",metadata:{path:"notes.txt",additions:1,deletions:0}});
    expect(quick.content).toContain("+ beta");
  },30_000);
  it("forgets remembered text once the file stops being readable as text",async()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),"agy-worker-"));roots.push(root);
    const cwd=path.join(root,"ws");fs.mkdirSync(cwd);
    const target=path.join(cwd,"notes.txt");fs.writeFileSync(target,"one\n");
    const binary=scriptedAgy(root,[
      {event:"init",conversation_id:"conv-1",init:{model:"fake"}},
      agyStep(1,"ACTIVE","view_file",target),agyStep(1,"DONE","view_file",target),
      // The file becomes binary, so no text "before" is known any more.
      agyStep(2,"ACTIVE","edit_file",target),`$ sleep 1; printf 'bin\\000ary' > '${target}'`,`$ sleep 1`,agyStep(2,"DONE","edit_file",target),
      // A quick edit back to text must not be diffed against the stale "one".
      `$ sleep 1; printf 'two\\n' > '${target}'; sleep 1`,
      agyStep(3,"ACTIVE","edit_file",target),agyStep(3,"DONE","edit_file",target),
      {event:"result",result:{conversation_id:"conv-1",status:"SUCCESS",response:"ok"}}
    ]);
    const {events}=await runWorker(root,binary,cwd);
    const quick=events.find(event=>event.type==="file_change_completed"&&event.itemId==="agy-step-3");
    expect(quick).toMatchObject({metadata:{path:"notes.txt",additions:0,deletions:0}});
    expect(quick.content).not.toContain("- one");
  },30_000);
});
