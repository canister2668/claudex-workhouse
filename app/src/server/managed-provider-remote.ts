import type { JSONRPCMessage } from "@modelcontextprotocol/sdk/types.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { automationLevel, automationRank, permissionForAutomation, type AutomationLevel } from "./automation-level.js";
import type { DeckDatabase } from "./db/client.js";
import { workerHostProviders } from "./host-providers.js";
import type { DeckTask, ProviderId } from "./types.js";
import type { WorkerHub } from "./worker-hub.js";

const LIVE=new Set(["pending","queued","running","waiting","unknown"]);
const failure=(message:string,statusCode:number,code:string)=>Object.assign(new Error(message),{statusCode,code});

/**
 * The task a Worker asks for. The connection proves the computer, so only a
 * task that runs there now is accepted. A child can call before its start was
 * written down here, or before a follow-up replaced the finished turn.
 */
export async function remoteManagedSource(db:Pick<DeckDatabase,"getTask">,hostId:string,taskId:string,level:AutomationLevel,waitMs=10_000):Promise<DeckTask>{
  const deadline=Date.now()+waitMs;
  for(;;){
    const task=await db.getTask(taskId);
    if(task&&(task.executionHostId!==hostId||!task.owned||task.ownership!=="claudex-workhouse"||!task.workspaceId||(task.metadata?.runtimeProfile??"default")!=="default"))throw failure("Managed provider task identity is invalid.",403,"MANAGED_TASK_FORBIDDEN");
    if(task&&LIVE.has(task.status)){
      // The level the process was really started with is a second ceiling.
      const stored=automationLevel(task.metadata?.automationLevel,task.permissionProfile);
      return automationRank(level)>=automationRank(stored)?task:{...task,permissionProfile:permissionForAutomation(task.provider,level),metadata:{...task.metadata,automationLevel:level}};
    }
    if(Date.now()>=deadline)throw failure("This task is no longer running, so it cannot use managed sessions.",403,"MANAGED_TASK_ENDED");
    await new Promise(resolve=>setTimeout(resolve,100));
  }
}

/** Answers one JSON-RPC request with a server built for that request alone, like the stateless HTTP endpoint. */
export async function answerManagedRequest(server:McpServer,body:Record<string,unknown>):Promise<unknown>{
  let answer!:(message:unknown)=>void;const answered=new Promise<unknown>(resolve=>{answer=resolve;});
  const transport={onmessage:undefined as undefined|((message:JSONRPCMessage)=>void),start:async()=>{},close:async()=>{},send:async(message:JSONRPCMessage)=>{if("id" in message&&message.id===body.id&&!("method" in message))answer(message);}};
  await server.connect(transport);
  try{transport.onmessage!(body as unknown as JSONRPCMessage);return await answered;}finally{await server.close();}
}

const NAMES:Record<ProviderId,string>={codex:"Codex",claude:"Claude Code",deepseek:"DeepSeek",ollama:"Ollama",antigravity:"Gemini Antigravity",grok:"Grok"};
/** Says why a provider cannot start on a PC before anything is created. Nothing else is tried in its place. */
export async function assertRemoteProviderReady(input:{db:Pick<DeckDatabase,"getHost">;hub:Pick<WorkerHub,"request"|"isOnline">;hostId:string;provider:ProviderId;assertRunsElsewhere(provider:string):Promise<void>}){
  const{hub,hostId,provider}=input,host=await input.db.getHost(hostId),place=host?.displayName||"this PC",name=NAMES[provider];
  if(!hub.isOnline(hostId))throw failure(`${place} is offline, so ${name} was not started.`,503,"HOST_OFFLINE");
  const answer=await hub.request(hostId,"provider.capabilities.read",{}) as any,capability=(answer?.capabilities??[]).find((item:any)=>item?.provider===provider);
  if(!["codex","claude","antigravity"].includes(provider)&&!workerHostProviders(host?.capabilities).includes(provider))throw failure(`${name} sessions run on the Workhouse server only, not on ${place}. No other provider was used.`,409,"REMOTE_PROVIDER_UNAVAILABLE");
  await input.assertRunsElsewhere(provider);
  if(!capability?.runnable)throw failure(`${name} cannot run on ${place}: ${capability?.reason||"it is not installed there."} No other provider was used.`,409,capability?.missingRuntime?"PROVIDER_RUNTIME_NOT_FOUND":"PROVIDER_CAPABILITY_UNAVAILABLE");
  // Null means the CLI could not say; the session itself then reports what is wrong.
  const signedIn=(await hub.request(hostId,"provider.signin.read",{provider},undefined,20_000).catch(()=>null) as any)?.signedIn;
  if(signedIn===false)throw failure(`${name} is installed on ${place} but not signed in. Sign in with its CLI on that computer. No other provider was used.`,409,"PROVIDER_AUTH_REQUIRED");
}
