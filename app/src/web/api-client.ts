import { get } from "svelte/store";
import { en } from "./i18n/en";
import { ja } from "./i18n/ja";
import { ko } from "./i18n/ko";
import { locale } from "./i18n/locale-store";
import { pausePolling } from "./polling";
import { uuid } from "./uuid";
import { isNetworkError, onceReconnected, rememberReadFailure, reportConnectionLost, reportConnectionOk, verifyingSends } from "./connection";

export type ApiRequestCategory="quick"|"database"|"provider"|"execution";
export type ApiRequestOptions={category?:ApiRequestCategory;caller?:string;timeoutMs?:number;requestId?:string;retry?:boolean};

export const API_REQUEST_TIMEOUTS:Record<ApiRequestCategory,number>={
  quick:15_000,
  database:60_000,
  provider:120_000,
  execution:60_000
};

export function apiRequestCategory(path:string,method="GET"):ApiRequestCategory{
  const verb=method.toUpperCase(),url=new URL(path,"http://claudex.local"),pathname=url.pathname;
  if(verb!=="GET"&&verb!=="HEAD")return "execution";
  if(pathname==="/api/health"||pathname==="/api/health/live"||pathname.startsWith("/api/system-settings/")||pathname==="/api/setup"||pathname==="/api/runtime-updates/settings"||pathname==="/api/application-updates"||pathname==="/api/push/vapid-public-key")return "quick";
  if(url.searchParams.get("refresh")==="true"||pathname.startsWith("/api/provider-connections")||pathname.startsWith("/api/providers/")&&/(permissions|models|sessions|sync)/.test(pathname))return "provider";
  return "database";
}

function requestId(){return globalThis.crypto?.randomUUID?.()??`web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;}
function screenName(){return typeof globalThis.location==="undefined"?"unknown-screen":`${globalThis.location.pathname}${globalThis.location.search}`;}
const WORKSPACE_FILES=/^\/api\/workspaces\/[^/]+\/files(?:[/?]|$)/;
const TRANSIENT_READ_STATUSES=new Set([502,504,520,521,522,523,524]);
// A supervised Workhouse restart can leave the HTTP port unavailable for tens
// of seconds while the server runtime boots. Keep idempotent reads pending
// across that ordinary window instead of letting every polling widget publish
// the same transient outage independently.
const RETRY_DELAYS_MS=[250,750,1_500,3_000,5_000,8_000,12_000,12_000];
export function isTransientApiError(error:unknown){const code=(error as {code?:unknown}|null)?.code;return code==="TRANSIENT_GATEWAY_ERROR"||code==="REQUEST_TIMEOUT";}
/** Refused because of too many requests; nothing was run. */
export function isRateLimited(error:unknown){return (error as {status?:unknown}|null)?.status===429;}
function translated(key:"error.REQUEST_TIMEOUT"|"error.TRANSIENT_GATEWAY"|"error.INVALID_API_RESPONSE"|"error.NETWORK_UNREACHABLE"|"error.REQUEST_NOT_DELIVERED"|"error.REQUEST_OUTCOME_UNKNOWN"|"error.REQUEST_DELIVERED"){
  return {en,ko,ja}[get(locale)][key];
}
// The server sends English text plus a stable code. When the dictionary knows the
// code, its translation wins; otherwise the server's own message is shown. Errors
// that name a specific value send it in errorParams for the {placeholder}.
function translatedFailure(code:unknown,fallback:string,params:unknown){
  if(typeof code!=="string")return fallback;
  const key=`error.${code}` as keyof typeof en;
  const template=(({en,ko,ja}[get(locale)] as Record<string,string>)[key])??(en as Record<string,string>)[key];
  if(!template)return fallback;
  if(!params||typeof params!=="object")return template;
  return template.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g,(match,name)=>{
    const value=(params as Record<string,unknown>)[name];
    return value===undefined||value===null?match:String(value);
  });
}
// One id per loaded page, kept in memory: a duplicated tab copies sessionStorage.
let screenId="";
const currentScreenId=()=>screenId||=uuid();
function retryAfterMs(response:Response,params:unknown){
  const seconds=(params as {seconds?:unknown}|null|undefined)?.seconds,header=response.headers.get("Retry-After");
  if(typeof seconds==="number"&&seconds>0)return seconds*1000;
  if(!header)return null;
  const value=/^\d+$/.test(header.trim())?Number(header)*1000:Date.parse(header)-Date.now();
  return Number.isFinite(value)&&value>=0?value:null;
}
/** Error of an answer that was not ok, in the words of the current language. */
export function responseFailure(response:Response,body:unknown){
  const details=body&&typeof body==="object"?body as Record<string,unknown>:{},limited=response.status===429;
  let code=details.code,params=details.errorParams;
  // A proxy in front of the server refuses without our code.
  if(limited&&(typeof code!=="string"||code==="RATE_LIMITED")){
    const waitMs=retryAfterMs(response,params);code=waitMs===null?"RATE_LIMITED_SOON":"RATE_LIMITED";
    if(waitMs!==null)params={...(params as object|undefined),seconds:Math.max(1,Math.ceil(waitMs/1000))};
  }
  const fallback=typeof details.error==="string"?details.error:`HTTP ${response.status}`;
  return Object.assign(new Error(translatedFailure(code,fallback,params)),{code:typeof code==="string"?code:"REQUEST_FAILED",status:response.status,details,...(limited?{retryAfterMs:retryAfterMs(response,params)}:{})});
}
const SHARED_READ_SCOPES=new Set<unknown>(["address","screen","account"]);
function noteRefusedRead(error:{status:number;details:Record<string,unknown>;retryAfterMs?:number|null}){
  if(error.status!==429)return;
  const scope=(error.details.errorParams as {scope?:unknown}|undefined)?.scope;
  if(SHARED_READ_SCOPES.has(scope)||typeof error.details.code!=="string")pausePolling(error.retryAfterMs??null);
}
function retryableNetworkError(error:unknown){
  return error instanceof TypeError||typeof DOMException!=="undefined"&&error instanceof DOMException&&error.name==="NetworkError";
}
function waitForRetry(delayMs:number,signal:AbortSignal){
  return new Promise<void>((resolve,reject)=>{
    if(signal.aborted){reject(signal.reason);return;}
    const timer=setTimeout(done,delayMs),forget=onceReconnected(done);
    function done(){clearTimeout(timer);forget();signal.removeEventListener("abort",aborted);resolve();}
    function aborted(){clearTimeout(timer);forget();signal.removeEventListener("abort",aborted);reject(signal.reason);}
    signal.addEventListener("abort",aborted,{once:true});
  });
}

async function sendRequest(path:string,init:RequestInit,options:ApiRequestOptions){
  const headers=new Headers(init.headers);headers.set("Accept","application/json");if(init.body)headers.set("Content-Type","application/json");
  const method=(init.method??"GET").toUpperCase(),id=options.requestId??requestId(),category=options.category??apiRequestCategory(path,method),caller=options.caller??screenName(),startedAt=Date.now(),timeoutMs=options.timeoutMs??API_REQUEST_TIMEOUTS[category];
  headers.set("X-Claudex-Request-Id",id);headers.set("X-Claudex-Request-Caller",caller.slice(0,200));headers.set("X-Claudex-Screen-Id",currentScreenId());if(method!=="GET")headers.set("X-Claudex-Workhouse-Request","1");
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(new DOMException("Request timed out","TimeoutError")),timeoutMs),abort=()=>controller.abort(init.signal?.reason);
  if(init.signal){if(init.signal.aborted)abort();else init.signal.addEventListener("abort",abort,{once:true});}
  const retryReads=options.retry!==false&&(method==="GET"||method==="HEAD");
  try{
    for(let attempt=0;;attempt++){
      headers.set("X-Claudex-Request-Attempt",String(attempt+1));
      try{
        const response=await fetch(path,{...init,headers,signal:controller.signal});
        // A JSON 502/504 is the server reporting a provider failure, not an outage.
        if(TRANSIENT_READ_STATUSES.has(response.status)&&!/json/i.test(response.headers.get("Content-Type")??""))reportConnectionLost();else reportConnectionOk();
        // A PC that does not answer about a file there is not a problem reaching Workhouse.
        // The server already waited for it; asking again would only end as our own timeout.
        const slowHost=response.status===504&&WORKSPACE_FILES.test(path)&&(await response.clone().json().catch(()=>null))?.code==="WORKER_TIMEOUT";
        if(retryReads&&!slowHost&&TRANSIENT_READ_STATUSES.has(response.status)&&attempt<RETRY_DELAYS_MS.length){
          try{await response.body?.cancel();}catch{}
          await waitForRetry(RETRY_DELAYS_MS[attempt],controller.signal);
          continue;
        }
        let body:any;
        try{body=await response.json();}
        catch{
          if(response.ok)throw Object.assign(new Error(translated("error.INVALID_API_RESPONSE")),{code:"INVALID_API_RESPONSE",status:response.status,method,url:path,requestId:id,caller});
          body={};
        }
        if(!response.ok){
          const details=body&&typeof body==="object"?body as Record<string,unknown>:{};
          if(TRANSIENT_READ_STATUSES.has(response.status)&&!slowHost)throw Object.assign(new Error(translated("error.TRANSIENT_GATEWAY")),{code:"TRANSIENT_GATEWAY_ERROR",status:response.status,details,method,url:path,requestId:id,caller});
          const failure=responseFailure(response,body);
          if(method==="GET"||method==="HEAD")noteRefusedRead(failure);
          throw Object.assign(failure,{method,url:path,requestId:id,caller});
        }
        return body;
      }catch(error){
        if(controller.signal.aborted)throw error;
        if(retryableNetworkError(error))reportConnectionLost();
        if(retryReads&&retryableNetworkError(error)&&attempt<RETRY_DELAYS_MS.length){
          await waitForRetry(RETRY_DELAYS_MS[attempt],controller.signal);
          continue;
        }
        if(retryReads&&retryableNetworkError(error))throw Object.assign(new Error(translated("error.TRANSIENT_GATEWAY")),{code:"TRANSIENT_GATEWAY_ERROR",status:0,method,url:path,requestId:id,caller,cause:error});
        if(isNetworkError(error))throw Object.assign(new Error(translated("error.NETWORK_UNREACHABLE")),{code:"NETWORK_UNREACHABLE",status:0,method,url:path,requestId:id,caller,cause:error});
        throw error;
      }
    }
  }
  catch(error){if(controller.signal.aborted&&!init.signal?.aborted){reportConnectionLost();const elapsedMs=Date.now()-startedAt,summary=translated("error.REQUEST_TIMEOUT").replace("{seconds}",String(Math.round(timeoutMs/1000))),message=`${summary} [${method} ${path} · ${(elapsedMs/1000).toFixed(1)}s · requestId=${id} · caller=${caller}]`;throw Object.assign(new Error(message),{code:"REQUEST_TIMEOUT",method,url:path,elapsedMs,requestId:id,caller,category,timeoutMs});}throw error;}
  finally{clearTimeout(timeout);init.signal?.removeEventListener("abort",abort);}
}

export type RequestOutcome={state:"missing"|"pending"|"unknown"}|{state:"completed";response?:any}|{state:"failed";statusCode:number;error:Record<string,unknown>};
const OUTCOME_POLL_MS=1_500,OUTCOME_PENDING_LIMIT_MS=3*60_000,OUTCOME_OFFLINE_LIMIT_MS=10*60_000;
const UNCERTAIN_CODES=new Set(["REQUEST_TIMEOUT","NETWORK_UNREACHABLE","TRANSIENT_GATEWAY_ERROR"]);
// Message sends and task starts, the paths the server keeps answers for. A
// background write such as presence just fails and repeats on its own schedule.
const VERIFIED_WRITES=/^\/api\/(?:tasks|codex\/threads|collaborations|quota-reservations)(?:[/?]|$)/;
const pause=(delayMs:number)=>waitForRetry(delayMs,new AbortController().signal);

/**
 * Asks whether a write reached the server. Read-only: it never repeats the
 * write. Waits through an outage and for a request that is still running.
 */
export async function requestOutcome(key:string,lostRequestId?:string):Promise<RequestOutcome>{
  const offlineUntil=Date.now()+OUTCOME_OFFLINE_LIMIT_MS;let pendingSince=0;
  for(;;){
    try{
      const outcome=await sendRequest(`/api/request-outcomes/${encodeURIComponent(key)}${lostRequestId?`?requestId=${encodeURIComponent(lostRequestId)}`:""}`,{},{category:"quick",caller:"requestOutcome",retry:false}) as RequestOutcome;
      if(outcome?.state!=="pending")return ["missing","unknown","completed","failed"].includes(outcome?.state)?outcome:{state:"unknown"};
      pendingSince||=Date.now();
      if(Date.now()-pendingSince>=OUTCOME_PENDING_LIMIT_MS)return{state:"pending"};
    }catch(error){
      if(!UNCERTAIN_CODES.has(String((error as {code?:unknown}|null)?.code??""))||Date.now()>=offlineUntil)return{state:"unknown"};
    }
    await pause(OUTCOME_POLL_MS);
  }
}

async function settleUncertainWrite(key:string,cause:unknown){
  verifyingSends.update(count=>count+1);
  let outcome:RequestOutcome;
  try{outcome=await requestOutcome(key,(cause as {requestId?:string}).requestId);}finally{verifyingSends.update(count=>count-1);}
  const source=cause as {method?:string;url?:string;requestId?:string;caller?:string},context={method:source.method,url:source.url,requestId:source.requestId,caller:source.caller,cause};
  if(outcome.state==="completed"){
    if(outcome.response!==undefined&&outcome.response!==null)return outcome.response;
    throw Object.assign(new Error(translated("error.REQUEST_DELIVERED")),{code:"REQUEST_DELIVERED",...context});
  }
  throw Object.assign(outcomeFailure(outcome),context);
}
/** The error of a write that is known, or has to be assumed, not to have worked. */
export function outcomeFailure(outcome:Exclude<RequestOutcome,{state:"completed"}>){
  if(outcome.state==="failed"){
    const details=outcome.error,fallback=typeof details.error==="string"?details.error:`HTTP ${outcome.statusCode}`;
    return Object.assign(new Error(translatedFailure(details.code,fallback,details.errorParams)),{code:typeof details.code==="string"?details.code:"REQUEST_FAILED",status:outcome.statusCode,details});
  }
  const code=outcome.state==="missing"?"REQUEST_NOT_DELIVERED":"REQUEST_OUTCOME_UNKNOWN";
  return Object.assign(new Error(translated(`error.${code}`)),{code,status:0});
}

const LIMIT_RETRIES=2,LIMIT_RETRY_MAX_MS=10_000;
// The limiter answers before the route runs, so nothing happened yet. Even so
// only a send with an Idempotency-Key repeats, with that same key, and only
// after a short wait; otherwise the user is told how long to wait.
async function sendPastLimit(path:string,init:RequestInit,options:ApiRequestOptions){
  const repeatable=Boolean(new Headers(init.headers).get("Idempotency-Key"))&&VERIFIED_WRITES.test(path);
  for(let attempt=0;;attempt++){
    try{return await sendRequest(path,init,options);}
    catch(error){
      const refusal=error as {details?:{code?:unknown};retryAfterMs?:number|null}|null,waitMs=refusal?.retryAfterMs;
      if(!repeatable||attempt>=LIMIT_RETRIES||!isRateLimited(error)||refusal?.details?.code!=="RATE_LIMITED"||typeof waitMs!=="number"||waitMs>LIMIT_RETRY_MAX_MS)throw error;
      await waitForRetry(waitMs+Math.random()*500,init.signal??new AbortController().signal);
    }
  }
}

/**
 * Reads retry by themselves. A write reaches its route once: when its connection
 * drops or times out, for a send or a start the server is asked by Idempotency-Key what became of it.
 * A write that did arrive then resolves normally, so callers clear their input.
 */
export async function requestJson(path:string,init:RequestInit={},options:ApiRequestOptions={}){
  try{return await(/^(?:GET|HEAD)$/i.test(init.method??"GET")?sendRequest:sendPastLimit)(path,init,options);}
  catch(error){
    const method=(init.method??"GET").toUpperCase(),code=String((error as {code?:unknown}|null)?.code??"");
    if(method==="GET"||method==="HEAD"){if(UNCERTAIN_CODES.has(code))rememberReadFailure((error as Error).message);throw error;}
    const key=new Headers(init.headers).get("Idempotency-Key");
    if(!key||!VERIFIED_WRITES.test(path)||init.signal?.aborted||!UNCERTAIN_CODES.has(code))throw error;
    return settleUncertainWrite(key,error);
  }
}
