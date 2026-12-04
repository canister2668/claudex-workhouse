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

export type AntigravityStepEvent={type:"command_started"|"command_completed"|"tool_started"|"tool_completed";content:string;toolName:string;itemId:string;status?:"failed";isError?:boolean};

function briefParameters(parameters:unknown){
  if(!parameters||typeof parameters!=="object")return"";
  const item=parameters as Record<string,unknown>;
  const primary=item.CommandLine??item.AbsolutePath??item.Path??item.TargetFile??item.File??item.Query??item.Url??item.SearchPath??item.Pattern;
  if(typeof primary==="string"&&primary.trim())return primary.trim();
  try{return JSON.stringify(item);}catch{return"";}
}

/**
 * agy 1.5.x reports tool steps with the call under `tool_info` and no text at
 * the step level, so the generic text extraction found nothing and a running
 * task showed only usage updates. Map each tool step to a started/completed
 * event keyed by its step index.
 */
export function antigravityStepEvent(value:unknown):AntigravityStepEvent|null{
  if(!value||typeof value!=="object")return null;
  const outer=value as Record<string,any>,step=outer.step_update??outer.step??null;
  if(!step||String(step.step_type??"")!=="tool")return null;
  const info=step.tool_info??{},name=String(step.tool_name??info.name??"tool"),state=String(step.state??"").toUpperCase(),command=name==="run_command";
  const itemId=`agy-step-${step.step_index??"?"}`,detail=briefParameters(info.parameters).slice(0,2000);
  if(state==="ACTIVE")return{type:command?"command_started":"tool_started",content:command?detail:detail?`${name}: ${detail}`:name,toolName:name,itemId};
  if(state==="ERROR"){const message=typeof info.error?.message==="string"?info.error.message:`${name} failed.`;return{type:command?"command_completed":"tool_completed",content:message.slice(0,4000),toolName:name,itemId,status:"failed",isError:true};}
  if(state==="DONE"){const output=typeof info.output==="string"&&info.output.trim()?info.output:`${name} completed.`;return{type:command?"command_completed":"tool_completed",content:output.slice(0,4000),toolName:name,itemId};}
  return null;
}
