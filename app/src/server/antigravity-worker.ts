import fs from "node:fs";
import path from "node:path";
import {spawn} from "node:child_process";
import readline from "node:readline";
import {StreamSpool} from "./stream-events.js";
import {sanitizeSensitiveText,sanitizeSensitiveValue} from "./sensitive-data.js";
import {beginWorkerEmotion,updateWorkerEmotion} from "./worker-emotion.js";
import {antigravityConversationId,antigravityStepEvent,antigravityStepKind,antigravityTextValue,antigravityToolPath,createAntigravityJsonLineAssembler} from "./antigravity-runtime.js";
import {relativePathInfo,unifiedLineDiff} from "./diff.js";
import {addAntigravityUsage,antigravityContextUsage,antigravityOutputUsage,antigravityStepUsage,antigravityUsageTotals,type AntigravityUsageTotals} from "./antigravity-usage.js";
import {automationLevel} from "./automation-level.js";
import {ANTIGRAVITY_MCP_DIRECTORY_ENV,antigravityManagedArguments} from "./antigravity-managed-access.js";
import {antigravityTurnPrompt} from "./antigravity-prompt.js";
import {delegationDeveloperInstructions,normalizeDelegationSettings} from "./delegation-settings.js";

const [,,statePath,taskId,binary,mode,cwd,marker,permissionProfile=":read-only",model="",effort="default",executionBackend="consumer",runtimeProfile="default",sessionId="",...promptParts]=process.argv;
const prompt=promptParts.join(" ");
let effectiveCwd=cwd;
const startedAt=new Date().toISOString();
const root=String(process.env.CLAUDEX_WORKHOUSE_DATA_ROOT??"");
const spool=new StreamSpool(root,taskId,"antigravity");
const procStart=(pid:number)=>{try{return fs.readFileSync(`/proc/${pid}/stat`,"utf8").split(" ")[21]??null;}catch{return null;}};
const state:any={marker,pid:process.pid,pgid:process.pid,processStart:procStart(process.pid),sessionId:sessionId||null,status:"running",startedAt,updatedAt:startedAt,result:null,error:null,log:"",model:model||null,modelBackend:executionBackend==="vertex"?"antigravity-vertex":"antigravity-cli",activity:"starting"};
const atomicWrite=()=>{const temp=`${statePath}.${process.pid}.tmp`;fs.writeFileSync(temp,`${JSON.stringify(sanitizeSensitiveValue(state,{preserveSourceIdentifiers:true}))}\n`,{encoding:"utf8",mode:0o600});fs.renameSync(temp,statePath);};
const appendLog=(value:string)=>{const clean=sanitizeSensitiveText(value.replace(/[\u001B\u009B][[\]()#;?]*(?:(?:(?:[a-zA-Z\d]*(?:;[-a-zA-Z\d\/#&.:=?%@~_]+)*)?\u0007)|(?:(?:\d{1,4}(?:[;:]\d{0,4})*)?[\dA-PR-TZcf-nq-uy=><~]))/g,"")).trim();if(clean)state.log=`${state.log}${state.log?"\n":""}${clean}`.slice(-262144);};

atomicWrite();let emotionStarted=Boolean(state.sessionId);if(emotionStarted)beginWorkerEmotion(root,"antigravity",prompt,state.sessionId);spool.append({type:"task_started",content:"Gemini Antigravity worker started.",threadId:state.sessionId});
let emotionMode="mcp";try{emotionMode=fs.readFileSync(`${root}/data/emotion/emotion-mode`,"utf8").trim();}catch{}
let delegationSettings:unknown;try{delegationSettings=JSON.parse(String(process.env.CLAUDEX_WORKHOUSE_DELEGATION_SETTINGS??"null"));}catch{delegationSettings=null;}
const basePrompt=antigravityTurnPrompt(prompt,effectiveCwd,automationLevel(undefined,permissionProfile),runtimeProfile==="conversation"?"conversation":"default",runtimeProfile==="conversation"&&emotionMode!=="catch");
let providerPrompt=runtimeProfile==="conversation"?basePrompt:`${delegationDeveloperInstructions(normalizeDelegationSettings(delegationSettings),"antigravity")}\n\n${basePrompt}`;
const args=["--print",providerPrompt,"--output-format","stream-json"];
// agy's own print timeout ends a long agent turn with exit 3 (DEADLINE_EXCEEDED)
// and kills its background tasks; a 30m cap cut real work mid-turn. Workhouse
// stop controls and managed-task deadlines bound a run instead, as they do for
// every other provider.
let printTimeout="0";
args.push("--print-timeout",printTimeout,"--log-file",process.platform==="win32"?"NUL":"/dev/null");
// "default" is Workhouse's word for no choice, not a model agy knows.
if(model&&model!=="default")args.push("--model",model);
if(effort&&effort!=="default")args.push("--effort",effort);
// On a worker device the managed-session tools come from a folder made for this task.
let mcpDirectory=runtimeProfile==="default"?String(process.env[ANTIGRAVITY_MCP_DIRECTORY_ENV]??""):"";
if(mode==="resume"||mode==="fork")args.push("--conversation",sessionId);
if(mode==="fork")args[1]=`/fork\n${providerPrompt}`;
let allowDangerous=permissionProfile===":danger-full-access";
args.push(...antigravityManagedArguments({directory:mcpDirectory,binary,home:String((process.platform==="win32"?process.env.USERPROFILE:process.env.HOME)??""),fullAccess:allowDangerous}));
if(allowDangerous)args.push("--dangerously-skip-permissions");
else args.push("--sandbox");

const childEnvironment:NodeJS.ProcessEnv={...process.env,AGY_CLI_DISABLE_AUTO_UPDATE:"true",NO_COLOR:"1"};
const child=spawn(binary,args,{cwd:effectiveCwd,shell:false,windowsHide:true,stdio:["ignore","pipe","pipe"],env:childEnvironment});
let finalText="",runtimeError="";
// Gemini only reports cumulative conversation totals in `result`, so this turn's
// usage has to be accumulated from the per-request step counters instead.
let turnTotals:AntigravityUsageTotals|null=null,turnRequests=0;
// Each agent_response step is one streamed text segment. Keying deltas by the
// step index keeps the narration before each tool call as its own card instead
// of merging every segment of the turn into one.
const responseSegments=new Map<string,string>();
let lastResponseItem:string|null=null,lastStepWasResponse=false;
// agy reports only the target path for file writes, so the pre-write content
// is captured when the step starts and diffed when it finishes.
const fileSnapshots=new Map<string,string|null>();
// Quick edits arrive as ACTIVE and DONE together after the write has landed,
// so the ACTIVE snapshot can already hold the new text. The content last seen
// through a read or a finished write is the fallback "before" in that case.
const knownContent=new Map<string,string>();
const FILE_READ_TOOLS=new Set(["read_file","view_file"]);
// null means the file can no longer be read as text (binary, over the snapshot
// limit, unreadable), so an earlier remembered text is stale and is dropped.
const rememberContent=(file:string,content:string|null)=>{
  const key=path.isAbsolute(file)?file:path.resolve(effectiveCwd,file);
  knownContent.delete(key);
  if(content===null)return;
  knownContent.set(key,content);
  if(knownContent.size>64)knownContent.delete(knownContent.keys().next().value!);
};
const knownBefore=(file:string)=>knownContent.get(path.isAbsolute(file)?file:path.resolve(effectiveCwd,file));
const reportedOtherTypes=new Set<string>(),reportedOtherSteps=new Set<string>();
const FILE_SNAPSHOT_LIMIT=1024*1024;
const readTextSnapshot=(file:string):string|null=>{
  try{
    const absolute=path.isAbsolute(file)?file:path.resolve(effectiveCwd,file),stat=fs.statSync(absolute);
    if(!stat.isFile()||stat.size>FILE_SNAPSHOT_LIMIT)return null;
    const buffer=fs.readFileSync(absolute);
    return buffer.subarray(0,8192).includes(0)?null:buffer.toString("utf8");
  }catch(error){return (error as NodeJS.ErrnoException).code==="ENOENT"?"":null;}
};
const reportOtherActivity=(kind:string,key:string,text:string)=>{
  const name=kind.replace(/[^\w.:-]/g,"").slice(0,80)||"unnamed";
  // Only the type name goes to the task log; the payload stays out of it.
  if(!reportedOtherTypes.has(name)){reportedOtherTypes.add(name);appendLog(`[workhouse] unrecognized Gemini event type: ${name}`);}
  if(reportedOtherSteps.has(key))return;
  reportedOtherSteps.add(key);
  spool.append({type:"unknown",content:text?`Other Gemini activity (${name}): ${text.slice(0,2000)}`:`Other Gemini activity: ${name}`,threadId:state.sessionId,metadata:{otherActivity:true,nativeType:name}});
};
const assembler=createAntigravityJsonLineAssembler();
const handle=(raw:string,value:any)=>{
  appendLog(raw);
  const nextId=antigravityConversationId(value);if(nextId){state.sessionId=nextId;if(!emotionStarted){emotionStarted=true;beginWorkerEmotion(root,"antigravity",prompt,state.sessionId);}}
  const type=String(value?.event??value?.type??"");const step=value?.step_update??value?.step??value;const stepType=String(step?.step_type??step?.type??"");const text=antigravityTextValue(type==="result"?value?.result??value:type==="step_update"?step:value);
  if(type==="init"){state.activity="thinking";updateWorkerEmotion(root,"antigravity","thinking",state.sessionId);spool.append({type:"turn_started",content:"Gemini turn started.",threadId:state.sessionId});}
  else if(type==="step_update"){
    const kind=antigravityStepKind(stepType),stepState=String(step?.state??"").toUpperCase();
    state.activity=/tool|command|file|subagent/i.test(stepType)?"tool":"thinking";
    updateWorkerEmotion(root,"antigravity",/command/i.test(stepType)?"building":/file.*(write|edit|create)/i.test(stepType)?"coding":/tool|subagent/i.test(stepType)?"searching":"thinking",state.sessionId);
    if(kind==="response"){
      if(text){
        const itemId=`agy-step-${step?.step_index??"?"}`;
        responseSegments.set(itemId,`${responseSegments.get(itemId)??""}${text}`);lastResponseItem=itemId;lastStepWasResponse=true;
        spool.append({type:"message_delta",content:text,threadId:state.sessionId,itemId,metadata:{stepType}});
      }
    }else if(kind==="tool"||kind==="subagent"){
      lastStepWasResponse=false;
      const toolEvent=antigravityStepEvent(value);
      if(toolEvent){
        let content=toolEvent.content,fileMetadata:Record<string,unknown>={};
        if(toolEvent.path){
          const resolved=relativePathInfo(toolEvent.path,effectiveCwd);
          if(toolEvent.type==="file_change_started"){fileSnapshots.set(toolEvent.itemId,readTextSnapshot(toolEvent.path));fileMetadata={targetPath:resolved.path,pathBase:resolved.pathBase,tool:toolEvent.toolName};}
          else if(toolEvent.type==="file_change_completed"){
            const snapshot=fileSnapshots.get(toolEvent.itemId),after=readTextSnapshot(toolEvent.path);fileSnapshots.delete(toolEvent.itemId);
            const before=snapshot!==null&&snapshot!==undefined&&snapshot!==after?snapshot:knownBefore(toolEvent.path);
            const diff=before!==undefined&&after!==null&&before!==after?unifiedLineDiff(before,after):null;
            if(diff)content=diff.text||content;
            fileMetadata={path:resolved.path,pathBase:resolved.pathBase,tool:toolEvent.toolName,additions:diff?.additions??0,deletions:diff?.deletions??0};
            rememberContent(toolEvent.path,after);
          }
        }
        if(toolEvent.type==="tool_completed"&&!toolEvent.isError&&FILE_READ_TOOLS.has(toolEvent.toolName)){const readPath=antigravityToolPath(step?.tool_info?.parameters);if(readPath)rememberContent(readPath,readTextSnapshot(readPath));}
        spool.append({type:toolEvent.type,content,threadId:state.sessionId,itemId:toolEvent.itemId,toolName:toolEvent.toolName,...(toolEvent.status?{status:toolEvent.status}:{}),metadata:{stepType,nativeTool:toolEvent.toolName,...fileMetadata,...(toolEvent.isError?{isError:true}:{})}});
      }else if(text)spool.append({type:"tool_progress",content:text,threadId:state.sessionId,metadata:{stepType}});
    }else if(kind==="other")reportOtherActivity(stepType||"step",`step:${step?.step_index??"?"}:${stepState}`,text);
    const stepUsage=antigravityStepUsage(value);
    if(stepUsage){
      turnTotals=addAntigravityUsage(turnTotals,stepUsage.totals);turnRequests++;
      const at=new Date().toISOString();
      state.outputUsage=antigravityOutputUsage(turnTotals,turnRequests,at);
      state.contextUsage=antigravityContextUsage(step?.usage,state.model??model,at);
      spool.append({type:"unknown",content:"Gemini usage updated.",threadId:state.sessionId,metadata:{nativeMethod:"claude/outputUsage/updated",outputCallId:`step-${stepUsage.stepIndex??turnRequests}`,outputUsage:antigravityOutputUsage(stepUsage.totals,1,at),contextUsage:state.contextUsage}});
    }
  }else if(type==="result"){
    finalText=text||finalText;
    const resultError=value?.result?.status==="ERROR"&&typeof value?.result?.error==="string"?value.result.error.trim():"";
    if(resultError)runtimeError=sanitizeSensitiveText(resultError).slice(0,600);
    const cumulative=antigravityUsageTotals(value?.result?.usage??value?.usage),at=new Date().toISOString();
    state.conversationUsage=antigravityOutputUsage(cumulative,Number(value?.result?.num_turns??value?.num_turns)||null,at);
    // A first turn's cumulative total is that turn's total, so it is a safe
    // fallback when the CLI emitted no per-step counters.
    if(!turnTotals&&cumulative&&Number(value?.result?.num_turns??value?.num_turns??1)<=1)state.outputUsage=antigravityOutputUsage(cumulative,1,at);
  }else reportOtherActivity(type||"event",`event:${type}`,"");
  state.updatedAt=new Date().toISOString();atomicWrite();
};
const consumeParsed=(items:ReturnType<typeof assembler.push>)=>{for(const item of items){if("invalid" in item){appendLog(item.raw);state.updatedAt=new Date().toISOString();atomicWrite();}else handle(item.raw,item.value);}};
const consume=(line:string)=>consumeParsed(assembler.push(line));
// The final message card is the last streamed segment when the turn ended on
// text, so earlier narration stays as commentary instead of being repeated
// inside one combined answer. The task result keeps the full response.
const finalResponseCard=()=>{const content=lastStepWasResponse&&lastResponseItem?(responseSegments.get(lastResponseItem)??"").trim():"";return content?{content,itemId:lastResponseItem}:null;};
let finalCard:{content:string;itemId:string|null}|null=null;
const stdoutLines=readline.createInterface({input:child.stdout});stdoutLines.on("line",consume);stdoutLines.once("close",()=>consumeParsed(assembler.flush()));
readline.createInterface({input:child.stderr}).on("line",line=>{appendLog(line);state.updatedAt=new Date().toISOString();atomicWrite();});
child.once("error",error=>{state.status="failed";state.error=error.message;state.updatedAt=new Date().toISOString();atomicWrite();spool.append({type:"task_failed",content:error.message,threadId:state.sessionId,terminal:true});updateWorkerEmotion(root,"antigravity","disappointed",state.sessionId);});
child.once("close",async(code,signal)=>{if(state.status==="failed")return;state.updatedAt=new Date().toISOString();if(code===0){
  try{
    const raw=finalText||state.log;
    state.result=raw,finalCard=finalResponseCard();
    state.status="completed";state.activity="completed";spool.append({type:"message_completed",content:finalCard?.content||state.result,threadId:state.sessionId,...(finalCard?.itemId?{itemId:finalCard.itemId}:{})});spool.append({type:"task_completed",content:"Gemini task completed.",threadId:state.sessionId,terminal:true});updateWorkerEmotion(root,"antigravity","done",state.sessionId);
  }catch(error){const message=sanitizeSensitiveText(error instanceof Error?error.message:String(error));state.status="failed";state.error=message;state.activity="failed";
    spool.append({type:"task_failed",content:message,threadId:state.sessionId,terminal:true});updateWorkerEmotion(root,"antigravity","disappointed",state.sessionId);}
}else{state.status=signal?"stopped":"failed";state.error=runtimeError&&!signal?`Gemini Antigravity runtime exited with ${code}: ${runtimeError}`:`Gemini Antigravity runtime exited with ${signal??code}.`;state.activity=state.status;spool.append({type:state.status==="stopped"?"task_stopped":"task_failed",content:state.error,threadId:state.sessionId,terminal:true});updateWorkerEmotion(root,"antigravity",state.status==="stopped"?"neutral":"disappointed",state.sessionId);}atomicWrite();});
