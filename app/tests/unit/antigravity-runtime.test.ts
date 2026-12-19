import {describe,expect,it} from "vitest";
import {antigravityConversationId,antigravityFinalResponse,antigravityTextValue,normalizeAntigravityOutputEvents,parseAntigravityModels,antigravityStepEvent,antigravityStepKind,createAntigravityJsonLineAssembler} from "../../src/server/antigravity-runtime";

describe("Antigravity runtime adapters",()=>{
  it("extracts conversation identity from structured init events",()=>{
    expect(antigravityConversationId({type:"init",conversation_id:"a1b2-c3"})).toBe("a1b2-c3");
    expect(antigravityConversationId({conversation:{id:"nested-id"}})).toBe("nested-id");
  });
  it("extracts text from result and nested message payloads",()=>{
    expect(antigravityTextValue({type:"result",result:{content:[{text:"done"}]}})).toBe("done");
    expect(antigravityTextValue({event:"result",result:{response:"안녕하세요"}})).toBe("안녕하세요");
  });
  it("extracts the final response from the real stream-json envelope",()=>{
    const output=[
      JSON.stringify({event:"init",conversation_id:"session-1",init:{model:"gemini"}}),
      JSON.stringify({event:"step_update",step_update:{step_type:"agent_response",text_delta:"중간 응답"}}),
      JSON.stringify({event:"result",result:{conversation_id:"session-1",status:"SUCCESS",response:"까꿍! 안녕하세요! 😊\n"}})
    ].join("\n");
    expect(antigravityFinalResponse(output)).toBe("까꿍! 안녕하세요! 😊");
    expect(normalizeAntigravityOutputEvents([{type:"message_completed",content:output}])).toEqual([{type:"message_completed",content:"까꿍! 안녕하세요! 😊"}]);
  });
  it("normalizes and deduplicates the CLI model catalog",()=>{
    expect(parseAntigravityModels("Available models\n- Gemini 3.5 Flash (High)\n• Gemini 3.5 Flash (High)\n- Claude Opus 4.6 (Thinking)\n")).toEqual([
      {id:"Gemini 3.5 Flash (High)",displayName:"Gemini 3.5 Flash (High)",source:"runtime"},
      {id:"Claude Opus 4.6 (Thinking)",displayName:"Claude Opus 4.6 (Thinking)",source:"runtime"}
    ]);
  });
  it("splits the tab-separated id and display name agy 1.4.4+ prints",()=>{
    expect(parseAntigravityModels("Fetching available models...\ngemini-4-neon-high\tGemini 4 Neon (High)\nclaude-opus-5-5-low\tClaude Opus 5.5 (Low)\ngemini-4-neon-high\tGemini 4 Neon (High)\n")).toEqual([
      {id:"gemini-4-neon-high",displayName:"Gemini 4 Neon (High)",source:"runtime"},
      {id:"claude-opus-5-5-low",displayName:"Claude Opus 5.5 (Low)",source:"runtime"}
    ]);
  });
  it("maps agy 1.5 tool steps to command and tool events",()=>{
    const step=(state:string,extra:any)=>({event:"step_update",step_update:{step_index:7,state,step_type:"tool",...extra}});
    expect(antigravityStepEvent(step("ACTIVE",{tool_name:"run_command",tool_info:{name:"run_command",parameters:{CommandLine:"ls -la"}}}))).toEqual({type:"command_started",content:"ls -la",toolName:"run_command",itemId:"agy-step-7"});
    expect(antigravityStepEvent(step("DONE",{tool_name:"read_file",tool_info:{name:"read_file",parameters:{Path:"/a.ts"},output:"76 lines"}}))).toEqual({type:"tool_completed",content:"76 lines",toolName:"read_file",itemId:"agy-step-7"});
    expect(antigravityStepEvent(step("ERROR",{tool_name:"manage_task",tool_info:{name:"manage_task",error:{message:"not running"}}}))).toMatchObject({type:"tool_completed",status:"failed",isError:true,content:"not running"});
    expect(antigravityStepEvent({event:"step_update",step_update:{step_type:"agent_response",state:"DONE"}})).toBeNull();
  });
  it("maps file-writing tools to file-change events with their path",()=>{
    const step=(state:string,name:string)=>({event:"step_update",step_update:{step_index:9,state,step_type:"tool",tool_name:name,tool_info:{name,parameters:{Path:"/w/a.ts"}}}});
    expect(antigravityStepEvent(step("ACTIVE","edit_file"))).toEqual({type:"file_change_started",content:"edit_file: /w/a.ts",toolName:"edit_file",itemId:"agy-step-9",path:"/w/a.ts"});
    expect(antigravityStepEvent(step("DONE","write_file"))).toEqual({type:"file_change_completed",content:"write_file: /w/a.ts",toolName:"write_file",itemId:"agy-step-9",path:"/w/a.ts"});
    // A failed write keeps the error, not a file change.
    expect(antigravityStepEvent({event:"step_update",step_update:{step_index:9,state:"ERROR",step_type:"tool",tool_name:"edit_file",tool_info:{name:"edit_file",parameters:{Path:"/w/a.ts"},error:{message:"target content not found"}}}})).toMatchObject({type:"tool_completed",status:"failed",content:"target content not found"});
  });
  it("maps subagent steps and classifies step kinds",()=>{
    const step=(state:string)=>({event:"step_update",step_update:{step_index:13,state,step_type:"subagent",tool_name:"invoke_subagent",subagent_info:{subagents:[{type_name:"image-generator",role:"Image Generator"}]}}});
    expect(antigravityStepEvent(step("ACTIVE"))).toEqual({type:"tool_started",content:"invoke_subagent: Image Generator",toolName:"invoke_subagent",itemId:"agy-step-13"});
    expect(antigravityStepEvent(step("DONE"))).toMatchObject({type:"tool_completed",content:"Image Generator completed."});
    expect(antigravityStepKind("agent_response")).toBe("response");
    expect(antigravityStepKind("system_message")).toBe("internal");
    expect(antigravityStepKind("checkpoint")).toBe("internal");
    expect(antigravityStepKind("error_message")).toBe("other");
    expect(antigravityStepKind("planner_response")).toBe("other");
  });
  it("parses each NDJSON line immediately and rejoins a record split across lines",()=>{
    const assembler=createAntigravityJsonLineAssembler();
    expect(assembler.push(JSON.stringify({event:"init",conversation_id:"c1"}))).toEqual([{value:{event:"init",conversation_id:"c1"},raw:'{"event":"init","conversation_id":"c1"}'}]);
    expect(assembler.push('{"event":"step_update","step_update":{"text_delta":"a')).toEqual([]);
    expect(assembler.push('b"}}')).toEqual([{value:{event:"step_update",step_update:{text_delta:"a\nb"}},raw:'{"event":"step_update","step_update":{"text_delta":"a\\nb"}}'}]);
    // A record broken between tokens rejoins as whitespace.
    expect(assembler.push('{"event":"step_update",')).toEqual([]);
    expect(assembler.push('"step_update":{"state":"DONE"}}')).toEqual([{value:{event:"step_update",step_update:{state:"DONE"}},raw:'{"event":"step_update",\n"step_update":{"state":"DONE"}}'}]);
    // An unterminated fragment followed by a valid line is reported, not lost.
    expect(assembler.push('{"event":"broken')).toEqual([]);
    expect(assembler.push('{"event":"result"}')).toEqual([{raw:'{"event":"broken',invalid:true},{value:{event:"result"},raw:'{"event":"result"}'}]);
    expect(assembler.push("root agent idle; waiting for 1 background task(s) to finish")).toEqual([{raw:"root agent idle; waiting for 1 background task(s) to finish",invalid:true}]);
    expect(assembler.push('{"event":"tail')).toEqual([]);
    expect(assembler.flush()).toEqual([{raw:'{"event":"tail',invalid:true}]);
    expect(assembler.flush()).toEqual([]);
  });
});
