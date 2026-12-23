import fs from "node:fs";
import path from "node:path";
import type { CodexQuotaPool, ProviderQuota, QuotaWindow } from "./quota.js";

/**
 * Account limits for the consumer Antigravity backend.
 *
 * The CLI talks to `daily-cloudcode-pa.googleapis.com` (`v1internal`), where:
 *
 * - `v1internal:retrieveUserQuota` reports live per-model 5-hour remaining
 *   fractions and reset times, including Gemini 4 consumption.
 * - `v1internal:retrieveUserQuotaSummary` groups third-party models (Claude,
 *   GPT-OSS) under one shared 5-hour and one weekly bucket (and maps any
 *   Gemini summary group if the backend publishes one).
 *
 * `aicode.googleapis.com/v1alpha:fetchQuotaStatus` is queried alongside it so
 * accounts whose Gemini metering moves to `aicode` (which publishes both
 * 5-hour and weekly Gemini buckets) are also reflected. While `agy` routes
 * Gemini work through `daily-cloudcode-pa`, `aicode` leaves its Gemini group
 * at 100% remaining with rolling reset timestamps, so merging picks the active
 * bucket and omits an untouched `aicode` weekly bar when `daily-cloudcode-pa`
 * is the live Gemini source.
 *
 * `cloudcode-pa.googleapis.com/v1internal` remains as a last-resort fallback.
 * Requests must carry a CLI-versioned `User-Agent: antigravity/cli/<version>`
 * (>= 1.5.0); without an `antigravity` user agent the service rejects them
 * with a misleading 403 "valid license" error, and with bare `antigravity` (or
 * `< 1.5.0`) `daily-cloudcode-pa` omits the Gemini 4 models and the "Gemini
 * Models" 5-hour + weekly summary group.
 */

export const ANTIGRAVITY_DAILY_CODE_ASSIST_URL="https://daily-cloudcode-pa.googleapis.com/v1internal";
export const ANTIGRAVITY_CODE_ASSIST_URL="https://cloudcode-pa.googleapis.com/v1internal";
export const ANTIGRAVITY_AICODE_QUOTA_URL="https://aicode.googleapis.com/v1alpha:fetchQuotaStatus";
export const ANTIGRAVITY_DEFAULT_CLI_VERSION="1.5.21";
const FIVE_HOURS=300,WEEK=10080;

export function antigravityUserAgent(cliVersion?:string|null){
  const trimmed=typeof cliVersion==="string"?cliVersion.trim():"";
  const version=/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(trimmed)?trimmed:ANTIGRAVITY_DEFAULT_CLI_VERSION;
  return`antigravity/cli/${version}`;
}

type Bucket={bucketId?:unknown;window?:unknown;refreshWindowLabel?:unknown;remainingFraction?:unknown;resetTime?:unknown};
type ModelBucket={modelId?:unknown;remainingFraction?:unknown;resetTime?:unknown};
type StatusBucket={model?:{modelId?:unknown};remainingFraction?:unknown;resetTime?:unknown};

export type AntigravityCredentials={accessToken:string;expiresAt:number|null;projectId:string|null};

/** Reads the CLI's stored OAuth token. The token value never leaves this process. */
export function readAntigravityCredentials(home:string):AntigravityCredentials|null{
  const directory=path.join(home,".gemini","antigravity-cli");
  try{
    const value=JSON.parse(fs.readFileSync(path.join(directory,"antigravity-oauth-token"),"utf8"));
    const accessToken=typeof value?.token?.access_token==="string"?value.token.access_token:"";
    if(!accessToken)return null;
    const expiry=Date.parse(String(value?.token?.expiry??""));
    let projectId:string|null=null;
    try{projectId=fs.readFileSync(path.join(directory,"cache","default_project_id.txt"),"utf8").trim()||null;}catch{/* the service resolves the default project itself */}
    return{accessToken,expiresAt:Number.isFinite(expiry)?expiry:null,projectId:projectId&&/^[a-z0-9-]{1,64}$/i.test(projectId)?projectId:null};
  }catch{return null;}
}

export function antigravityCredentialsFresh(credentials:AntigravityCredentials|null,now=Date.now()){
  return Boolean(credentials&&(credentials.expiresAt===null||credentials.expiresAt-now>60_000));
}

function fraction(value:unknown){const number=Number(value);return value!==null&&value!==undefined&&Number.isFinite(number)?Math.max(0,Math.min(1,number)):null;}
function timestamp(value:unknown){const text=typeof value==="string"?value:"";return text&&Number.isFinite(Date.parse(text))?new Date(text).toISOString():null;}
function usedPct(remaining:number){return Math.round((1-remaining)*1000)/10;}

function pickQuotaWindow(a:QuotaWindow|null,b:QuotaWindow|null):QuotaWindow|null{
  if(!a)return b;
  if(!b)return a;
  const aPct=a.pct??-1,bPct=b.pct??-1;
  if(aPct!==bPct)return aPct>bPct?a:b;
  if(a.resetsAt&&b.resetsAt)return a.resetsAt<=b.resetsAt?a:b;
  return a.resetsAt?a:b;
}

function bucketWindow(bucket:Bucket):{kind:"fiveHour"|"sevenDay";window:QuotaWindow}|null{
  const remaining=fraction(bucket.remainingFraction);if(remaining===null)return null;
  const label=`${bucket.window??""} ${bucket.refreshWindowLabel??""} ${bucket.bucketId??""}`.toLowerCase();
  const kind=/week/.test(label)?"sevenDay":/5h|five/.test(label)?"fiveHour":null;
  if(!kind)return null;
  return{kind,window:{pct:usedPct(remaining),resetsAt:timestamp(bucket.resetTime),durationMins:kind==="fiveHour"?FIVE_HOURS:WEEK}};
}

function groupWindows(group:any){
  let fiveHour:QuotaWindow|null=null,sevenDay:QuotaWindow|null=null;
  for(const bucket of Array.isArray(group?.buckets)?group.buckets:[]){const mapped=bucketWindow(bucket);if(mapped?.kind==="fiveHour")fiveHour=mapped.window;else if(mapped)sevenDay=mapped.window;}
  return{fiveHour,sevenDay};
}

/**
 * Per-model buckets carry no window label. Once the weekly Gemini limit is the
 * binding one, `retrieveUserQuota` reports every Gemini model at the weekly
 * remaining fraction with the weekly reset time, so a bucket resetting further
 * out than one 5-hour window is not a 5-hour reading and is skipped.
 */
const FIVE_HOUR_RESET_HORIZON_MS=(FIVE_HOURS+10)*60_000;
function geminiFiveHourFromBuckets(buckets:Array<{modelId:unknown;remainingFraction:unknown;resetTime:unknown}>,now:number):QuotaWindow|null{
  let gemini:QuotaWindow|null=null;
  for(const bucket of buckets){
    const id=String(bucket.modelId??"").toLowerCase(),remaining=fraction(bucket.remainingFraction),resetsAt=timestamp(bucket.resetTime);
    if(!id.startsWith("gemini-")||remaining===null||!resetsAt)continue;
    if(Date.parse(resetsAt)-now>FIVE_HOUR_RESET_HORIZON_MS)continue;
    gemini=pickQuotaWindow(gemini,{pct:usedPct(remaining),resetsAt,durationMins:FIVE_HOURS});
  }
  return gemini;
}

/**
 * Maps a Code Assist `retrieveUserQuotaSummary` + `retrieveUserQuota` pair.
 * Models without a reset time (internal tab and chat completions) are not chat
 * agents and are ignored.
 */
export function mapAntigravityAccountQuota(summary:any,perModel:any,now=Date.now()):ProviderQuota|null{
  const models:ModelBucket[]=Array.isArray(perModel?.buckets)?perModel.buckets:[];
  let fiveHour=geminiFiveHourFromBuckets(models.map(bucket=>({modelId:bucket.modelId,remainingFraction:bucket.remainingFraction,resetTime:bucket.resetTime})),now);
  let sevenDay:QuotaWindow|null=null;
  const groups=Array.isArray(summary?.groups)?summary.groups:[];
  const modelPools:CodexQuotaPool[]=[];
  for(let index=0;index<groups.length;index++){
    const group=groups[index],label=typeof group?.displayName==="string"?group.displayName.trim().slice(0,40):"",windows=groupWindows(group);
    if(!label||(!windows.fiveHour&&!windows.sevenDay))continue;
    if(/gemini/i.test(label)){
      fiveHour=pickQuotaWindow(fiveHour,windows.fiveHour);
      sevenDay=pickQuotaWindow(sevenDay,windows.sevenDay);
      continue;
    }
    const full=[windows.fiveHour?.pct,windows.sevenDay?.pct].some(pct=>typeof pct==="number"&&pct>=100);
    modelPools.push({limitId:`antigravity-group-${index}-${label.toLowerCase().replace(/[^a-z0-9]+/g,"-")}`,label,modelIds:[],...windows,exhausted:full,status:windows.fiveHour&&windows.sevenDay?"ok":"partial"});
  }
  if(!fiveHour&&!sevenDay&&!modelPools.length)return null;
  const exhausted=[fiveHour?.pct,sevenDay?.pct].some(pct=>typeof pct==="number"&&pct>=100);
  return{fiveHour,sevenDay,exhausted,status:fiveHour?"ok":"partial",...(modelPools.length?{modelPools}:{})};
}

/**
 * Maps `aicode.googleapis.com/v1alpha:fetchQuotaStatus`: its "Gemini Models"
 * group feeds the top-level bars and every other group becomes a model pool.
 */
export function mapAntigravityQuotaStatus(body:any,now=Date.now()):ProviderQuota|null{
  const groups=Array.isArray(body?.quotaSummary?.groups)?body.quotaSummary.groups:[];
  const buckets:StatusBucket[]=Array.isArray(body?.buckets)?body.buckets:[];
  let fiveHour=geminiFiveHourFromBuckets(buckets.map(bucket=>({modelId:bucket?.model?.modelId,remainingFraction:bucket?.remainingFraction,resetTime:bucket?.resetTime})),now);
  let sevenDay:QuotaWindow|null=null;
  const modelPools:CodexQuotaPool[]=[];
  for(let index=0;index<groups.length;index++){
    const group=groups[index],label=typeof group?.displayName==="string"?group.displayName.trim().slice(0,40):"",windows=groupWindows(group);
    if(!label||(!windows.fiveHour&&!windows.sevenDay))continue;
    if(/gemini/i.test(label)){
      fiveHour=pickQuotaWindow(fiveHour,windows.fiveHour);
      sevenDay=pickQuotaWindow(sevenDay,windows.sevenDay);
      continue;
    }
    const full=[windows.fiveHour?.pct,windows.sevenDay?.pct].some(pct=>typeof pct==="number"&&pct>=100);
    modelPools.push({limitId:`antigravity-group-${index}-${label.toLowerCase().replace(/[^a-z0-9]+/g,"-")}`,label,modelIds:[],...windows,exhausted:full,status:windows.fiveHour&&windows.sevenDay?"ok":"partial"});
  }
  if(!fiveHour&&!sevenDay&&!modelPools.length)return null;
  const exhausted=[fiveHour?.pct,sevenDay?.pct].some(pct=>typeof pct==="number"&&pct>=100);
  return{fiveHour,sevenDay,exhausted,status:fiveHour&&sevenDay?"ok":"partial",...(modelPools.length?{modelPools}:{})};
}

/**
 * Combines `daily-cloudcode-pa` (live for `agy` Gemini 4 runs) with `aicode`
 * (`fetchQuotaStatus`). Keeps whichever bucket shows actual usage and avoids
 * surfacing an untouched 0% `aicode` weekly bar alongside live `daily` usage.
 */
export function mergeAntigravityQuotas(daily:ProviderQuota|null,aicode:ProviderQuota|null):ProviderQuota|null{
  if(!daily)return aicode;
  if(!aicode)return daily;
  const fiveHour=pickQuotaWindow(daily.fiveHour,aicode.fiveHour);
  const aicodeActive=(aicode.sevenDay?.pct??0)>0||((aicode.fiveHour?.pct??0)>0&&(aicode.fiveHour?.pct??0)>=(daily.fiveHour?.pct??0));
  const sevenDay=daily.sevenDay
    ?pickQuotaWindow(daily.sevenDay,aicode.sevenDay)
    :(!daily.fiveHour||aicodeActive)?aicode.sevenDay:null;
  const poolsByKey=new Map<string,CodexQuotaPool>();
  for(const pool of [...(daily.modelPools??[]),...(aicode.modelPools??[])]){
    const key=pool.label.trim().toLowerCase(),existing=poolsByKey.get(key);
    if(!existing){poolsByKey.set(key,pool);continue;}
    const mergedFiveHour=pickQuotaWindow(existing.fiveHour,pool.fiveHour),mergedSevenDay=pickQuotaWindow(existing.sevenDay,pool.sevenDay);
    const full=[mergedFiveHour?.pct,mergedSevenDay?.pct].some(pct=>typeof pct==="number"&&pct>=100);
    poolsByKey.set(key,{...existing,fiveHour:mergedFiveHour,sevenDay:mergedSevenDay,exhausted:full,status:mergedFiveHour&&mergedSevenDay?"ok":"partial"});
  }
  const modelPools=[...poolsByKey.values()];
  if(!fiveHour&&!sevenDay&&!modelPools.length)return null;
  const exhausted=[fiveHour?.pct,sevenDay?.pct].some(pct=>typeof pct==="number"&&pct>=100);
  return{fiveHour,sevenDay,exhausted,status:fiveHour?"ok":"partial",...(modelPools.length?{modelPools}:{})};
}

async function post(baseUrl:string,endpoint:string,credentials:AntigravityCredentials,fetchImpl:typeof fetch,userAgent:string){
  const response=await fetchImpl(`${baseUrl}:${endpoint}`,{
    method:"POST",
    headers:{Authorization:`Bearer ${credentials.accessToken}`,"Content-Type":"application/json","User-Agent":userAgent},
    body:JSON.stringify(credentials.projectId?{project:credentials.projectId}:{}),
    signal:AbortSignal.timeout(20_000),
  });
  if(!response.ok)throw Object.assign(new Error(`Antigravity quota request failed (${response.status}).`),{statusCode:response.status});
  return response.json();
}

async function fetchCodeAssistQuota(baseUrl:string,credentials:AntigravityCredentials,fetchImpl:typeof fetch,userAgent:string){
  const[summaryResult,perModelResult]=await Promise.allSettled([
    post(baseUrl,"retrieveUserQuotaSummary",credentials,fetchImpl,userAgent),
    post(baseUrl,"retrieveUserQuota",credentials,fetchImpl,userAgent)
  ]);
  const summary=summaryResult.status==="fulfilled"?summaryResult.value:null;
  const perModel=perModelResult.status==="fulfilled"?perModelResult.value:null;
  const mapped=mapAntigravityAccountQuota(summary,perModel);
  if(mapped)return mapped;
  if(perModelResult.status==="rejected")throw perModelResult.reason;
  if(summaryResult.status==="rejected")throw summaryResult.reason;
  return null;
}

async function fetchQuotaStatus(credentials:AntigravityCredentials,fetchImpl:typeof fetch,userAgent:string){
  const response=await fetchImpl(ANTIGRAVITY_AICODE_QUOTA_URL,{headers:{Authorization:`Bearer ${credentials.accessToken}`,"User-Agent":userAgent},signal:AbortSignal.timeout(20_000)});
  if(!response.ok)throw Object.assign(new Error(`Antigravity quota status failed (${response.status}).`),{statusCode:response.status});
  return mapAntigravityQuotaStatus(await response.json());
}

export async function fetchAntigravityAccountQuota(credentials:AntigravityCredentials,fetchImpl:typeof fetch=fetch,options?:{cliVersion?:string|null}){
  const userAgent=antigravityUserAgent(options?.cliVersion);
  const[dailyResult,aicodeResult]=await Promise.allSettled([
    fetchCodeAssistQuota(ANTIGRAVITY_DAILY_CODE_ASSIST_URL,credentials,fetchImpl,userAgent),
    fetchQuotaStatus(credentials,fetchImpl,userAgent)
  ]);
  const daily=dailyResult.status==="fulfilled"?dailyResult.value:null;
  const aicode=aicodeResult.status==="fulfilled"?aicodeResult.value:null;
  const merged=mergeAntigravityQuotas(daily,aicode);
  if(merged)return merged;
  const rejected=[dailyResult,aicodeResult].find(result=>result.status==="rejected");
  if(rejected?.status==="rejected"&&(rejected.reason as {statusCode?:number})?.statusCode===401)throw rejected.reason;
  const fallback=await fetchCodeAssistQuota(ANTIGRAVITY_CODE_ASSIST_URL,credentials,fetchImpl,userAgent);
  if(!fallback)throw new Error("Antigravity quota response had no usable buckets.");
  return fallback;
}
