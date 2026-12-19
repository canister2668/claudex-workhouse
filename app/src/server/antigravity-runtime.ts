export function antigravityTextValue(value:unknown):string{
  if(typeof value==="string")return value;
  if(Array.isArray(value))return value.map(antigravityTextValue).filter(Boolean).join("\n");
  if(value&&typeof value==="object"){
    const item=value as Record<string,unknown>;
    return antigravityTextValue(item.response??item.text_delta??item.text??item.content??item.output_text??item.output??item.result??item.step_update??item.step??item.message);
  }
  return"";
}

export function antigravityConversationId(value:unknown){
  if(!value||typeof value!=="object")return"";
  const item=value as Record<string,any>;
  return String(item.conversation_id??item.conversationId??item.session_id??item.sessionId??item.conversation?.id??item.init?.conversation_id??item.result?.conversation_id??item.step_update?.conversation_id??"").trim();
}

export function antigravityFinalResponse(output:unknown):string{
  if(typeof output!=="string")return antigravityTextValue(output).trim();
  let final="",agent="";
  for(const line of output.split(/\r?\n/)){
    let value:any;try{value=JSON.parse(line);}catch{continue;}
    const event=String(value?.event??value?.type??"");
    if(event==="result"){const text=antigravityTextValue(value?.result??value);if(text)final=text;}
    else if(event==="step_update"&&String(value?.step_update?.step_type??value?.step_type??"")==="agent_response"){
      const text=antigravityTextValue(value?.step_update??value);if(text)agent=text;
    }
  }
  return(final||agent).trim();
}

export function normalizeAntigravityOutputEvents<T extends {type?:string;content?:string}>(events:T[]):T[]{
  return events.map(event=>{
    if((event.type!=="message_completed"&&event.type!=="message_delta")||typeof event.content!=="string"||!event.content.includes("\"event\""))return event;
    const content=antigravityFinalResponse(event.content);return content?{...event,content}:event;
  });
}

/**
 * `agy models` printed bare display names up to 1.4.x and prints
 * `<id>\t<display name>` from 1.4.4 on. The tab form must be split: a tab in a
 * stored id fails the global catalog schema, which then treats the whole saved
 * catalog as malformed and collapses every provider to one model.
 */
export function parseAntigravityModels(output:string){
  const seen=new Set<string>(),models:Array<{id:string;displayName:string;source:"runtime"}>=[];
  for(const raw of output.split(/\r?\n/)){
    const line=raw.replace(/^\s*[-*•>]\s*/,"").trim();
    if(!line||/^available models/i.test(line)||/^fetching\b/i.test(line))continue;
    const [first,...rest]=line.split("\t"),id=first.trim(),displayName=rest.join(" ").trim()||id;
    if(!id||seen.has(id))continue;
    seen.add(id);models.push({id,displayName:displayName.slice(0,80),source:"runtime"});
  }
  return models;
}

export type AntigravityStepEvent={type:"command_started"|"command_completed"|"tool_started"|"tool_completed"|"file_change_started"|"file_change_completed";content:string;toolName:string;itemId:string;status?:"failed";isError?:boolean;path?:string};

function briefParameters(parameters:unknown){
  if(!parameters||typeof parameters!=="object")return"";
  const item=parameters as Record<string,unknown>;
  const primary=item.CommandLine??item.AbsolutePath??item.Path??item.TargetFile??item.File??item.Query??item.Url??item.SearchPath??item.Pattern;
  if(typeof primary==="string"&&primary.trim())return primary.trim();
  try{return JSON.stringify(item);}catch{return"";}
}

/**
 * agy tools that write a file. Their steps carry only the target path (no
 * content or diff), so the worker snapshots the file at ACTIVE and diffs it at
 * DONE. Measured on 1.5.x: a write step stays ACTIVE for as long as the model
 * streams the new content (13-18 s for ordinary files), so ACTIVE arrives
 * before the file is touched.
 */
const FILE_WRITE_TOOLS=new Set(["write_file","edit_file","create_file","write_to_file","replace_file_content","multi_replace_file_content"]);
export function antigravityFileWriteTool(name:string){return FILE_WRITE_TOOLS.has(name);}
export function antigravityToolPath(parameters:unknown){
  if(!parameters||typeof parameters!=="object")return"";
  const item=parameters as Record<string,unknown>,value=item.Path??item.AbsolutePath??item.TargetFile??item.FilePath??item.File;
  return typeof value==="string"?value.trim():"";
}

/**
 * Step types agy 1.5.x emits that carry no user-facing content of their own:
 * the echoed request, injected system text, and checkpoints (whose token usage
 * is accounted separately). Anything outside this list and the mapped kinds is
 * reported as "other activity" instead of being dropped.
 */
const INTERNAL_STEP_TYPES=new Set(["user_input","system_message","checkpoint"]);
export type AntigravityStepKind="response"|"tool"|"subagent"|"internal"|"other";
export function antigravityStepKind(stepType:string):AntigravityStepKind{
  if(stepType==="agent_response")return"response";
  if(stepType==="tool")return"tool";
  if(stepType==="subagent")return"subagent";
  if(INTERNAL_STEP_TYPES.has(stepType))return"internal";
  return"other";
}

/**
 * agy 1.5.x reports tool steps with the call under `tool_info` and no text at
 * the step level, so the generic text extraction found nothing and a running
 * task showed only usage updates. Map each tool step to a started/completed
 * event keyed by its step index. File-writing tools become file-change events
 * and subagent invocations become tool events.
 */
export function antigravityStepEvent(value:unknown):AntigravityStepEvent|null{
  if(!value||typeof value!=="object")return null;
  const outer=value as Record<string,any>,step=outer.step_update??outer.step??null;
  const stepType=String(step?.step_type??"");
  if(!step||(stepType!=="tool"&&stepType!=="subagent"))return null;
  const state=String(step.state??"").toUpperCase(),itemId=`agy-step-${step.step_index??"?"}`;
  if(stepType==="subagent"){
    const name=String(step.tool_name??"invoke_subagent"),agents:any[]=Array.isArray(step.subagent_info?.subagents)?step.subagent_info.subagents:[];
    const detail=agents.map(agent=>String(agent?.role??agent?.type_name??"").trim()).filter(Boolean).join(", ").slice(0,2000);
    if(state==="ACTIVE")return{type:"tool_started",content:detail?`${name}: ${detail}`:name,toolName:name,itemId};
    if(state==="ERROR"){const message=typeof step.error?.message==="string"?step.error.message:`${name} failed.`;return{type:"tool_completed",content:message.slice(0,4000),toolName:name,itemId,status:"failed",isError:true};}
    if(state==="DONE")return{type:"tool_completed",content:detail?`${detail} completed.`:`${name} completed.`,toolName:name,itemId};
    return null;
  }
  const info=step.tool_info??{},name=String(step.tool_name??info.name??"tool"),command=name==="run_command";
  const detail=briefParameters(info.parameters).slice(0,2000);
  const filePath=antigravityFileWriteTool(name)?antigravityToolPath(info.parameters):"";
  if(state==="ACTIVE"){
    if(filePath)return{type:"file_change_started",content:`${name}: ${filePath}`,toolName:name,itemId,path:filePath};
    return{type:command?"command_started":"tool_started",content:command?detail:detail?`${name}: ${detail}`:name,toolName:name,itemId};
  }
  if(state==="ERROR"){const message=typeof info.error?.message==="string"?info.error.message:`${name} failed.`;return{type:command?"command_completed":"tool_completed",content:message.slice(0,4000),toolName:name,itemId,status:"failed",isError:true};}
  if(state==="DONE"){
    if(filePath)return{type:"file_change_completed",content:`${name}: ${filePath}`,toolName:name,itemId,path:filePath};
    const output=typeof info.output==="string"&&info.output.trim()?info.output:`${name} completed.`;return{type:command?"command_completed":"tool_completed",content:output.slice(0,4000),toolName:name,itemId};
  }
  return null;
}

export type AntigravityJsonLine={value:unknown;raw:string}|{value?:undefined;raw:string;invalid:true};

/**
 * Line assembler for agy's NDJSON stdout. Each complete line is parsed and
 * returned immediately. A line that starts a JSON object but does not parse is
 * held and joined with the following line(s), so a record split by a stray
 * newline is still delivered whole. Anything that never parses (or would grow
 * past `maxBytes`) is returned as invalid text rather than silently lost.
 */
export function createAntigravityJsonLineAssembler(maxBytes=1024*1024){
  let pending="";
  const parse=(text:string)=>{try{return{ok:true as const,value:JSON.parse(text) as unknown};}catch{return{ok:false as const};}};
  return{
    push(line:string):AntigravityJsonLine[]{
      const out:AntigravityJsonLine[]=[];
      if(pending){
        // A newline inside a string literal is only valid JSON escaped; one
        // between tokens is whitespace. Try both before giving up.
        const joined=`${pending}\n${line}`;
        for(const candidate of [`${pending}\\n${line}`,joined]){
          const parsed=parse(candidate);
          if(parsed.ok){pending="";out.push({value:parsed.value,raw:candidate});return out;}
        }
        const alone=parse(line);
        if(alone.ok){out.push({raw:pending,invalid:true});pending="";out.push({value:alone.value,raw:line});return out;}
        if(joined.length>maxBytes){out.push({raw:joined,invalid:true});pending="";return out;}
        pending=joined;return out;
      }
      const parsed=parse(line);
      if(parsed.ok){out.push({value:parsed.value,raw:line});return out;}
      if(line.trimStart().startsWith("{")&&line.length<=maxBytes){pending=line;return out;}
      out.push({raw:line,invalid:true});return out;
    },
    flush():AntigravityJsonLine[]{
      if(!pending)return[];
      const parsed=parse(pending),raw=pending;pending="";
      return[parsed.ok?{value:parsed.value,raw}:{raw,invalid:true}];
    }
  };
}
