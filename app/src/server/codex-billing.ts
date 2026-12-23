import fs from "node:fs";
import path from "node:path";
import {z} from "zod";
import {claudeCreditCycleStart} from "./claude-billing.js";

// Codex tasks normally run on the signed-in ChatGPT plan. In "api" mode the
// worker's app-server gets a custom model provider pointing at the OpenAI API
// with an organization API key, so usage is billed to that Platform
// organization (where the monthly API credits are spent). The shared
// CODEX_HOME login is never touched.
export type CodexBillingMode="subscription"|"api";

/** USD per million tokens, used only for the local estimate. */
export type CodexCreditRates={inputUsd:number;cachedInputUsd:number;outputUsd:number};

// Provider id used through `codex -c`: it must stay a bare [a-z0-9_] segment.
export const CODEX_API_PROVIDER_ID="openai_api";
export const CODEX_API_KEY_ENV="CLAUDEX_WORKHOUSE_CODEX_API_KEY";
export const CODEX_CREDIT_LEDGER_ENV="CLAUDEX_WORKHOUSE_CODEX_CREDIT_LEDGER";
export const CODEX_CREDIT_RATES_ENV="CLAUDEX_WORKHOUSE_CODEX_CREDIT_RATES";

type StoredCodexBilling={version:1;mode:CodexBillingMode;apiKey:string|null;adminKey:string|null;monthlyCreditUsd:number;cycleResetDay:number;rates:CodexCreditRates};
const DEFAULT_RATES:CodexCreditRates={inputUsd:2.5,cachedInputUsd:0.25,outputUsd:20};
const DEFAULTS:StoredCodexBilling={version:1,mode:"subscription",apiKey:null,adminKey:null,monthlyCreditUsd:100,cycleResetDay:1,rates:DEFAULT_RATES};

const rate=z.number().min(0).max(10000);
export const codexBillingUpdateSchema=z.object({
  mode:z.enum(["subscription","api"]),
  apiKey:z.string().trim().max(4096).optional(),
  clearApiKey:z.boolean().optional(),
  adminKey:z.string().trim().max(4096).optional(),
  clearAdminKey:z.boolean().optional(),
  monthlyCreditUsd:z.number().min(0).max(100000).optional(),
  cycleResetDay:z.number().int().min(1).max(31).optional(),
  rates:z.object({inputUsd:rate,cachedInputUsd:rate,outputUsd:rate}).strict().optional()
}).strict();

function settingsFile(dataRoot:string){return path.join(dataRoot,"config","codex-billing.json");}
export function codexCreditLedgerFile(dataRoot:string){return path.join(dataRoot,"state","codex-api-credit-ledger.jsonl");}

function nonNegative(value:unknown,fallback:number){const number=Number(value);return Number.isFinite(number)&&number>=0?number:fallback;}

function readStored(dataRoot:string):StoredCodexBilling{
  try{
    const file=settingsFile(dataRoot),stat=fs.lstatSync(file);
    if(!stat.isFile()||stat.isSymbolicLink())throw new Error("Codex billing settings path is unsafe.");
    const value=JSON.parse(fs.readFileSync(file,"utf8"));
    const day=Number(value?.cycleResetDay);
    return{
      version:1,
      mode:value?.mode==="api"?"api":"subscription",
      apiKey:typeof value?.apiKey==="string"&&value.apiKey?value.apiKey:null,
      adminKey:typeof value?.adminKey==="string"&&value.adminKey?value.adminKey:null,
      monthlyCreditUsd:nonNegative(value?.monthlyCreditUsd,DEFAULTS.monthlyCreditUsd),
      cycleResetDay:Number.isInteger(day)&&day>=1&&day<=31?day:DEFAULTS.cycleResetDay,
      rates:{inputUsd:nonNegative(value?.rates?.inputUsd,DEFAULT_RATES.inputUsd),cachedInputUsd:nonNegative(value?.rates?.cachedInputUsd,DEFAULT_RATES.cachedInputUsd),outputUsd:nonNegative(value?.rates?.outputUsd,DEFAULT_RATES.outputUsd)}
    };
  }catch(error){if((error as NodeJS.ErrnoException).code!=="ENOENT")throw error;return{...DEFAULTS,rates:{...DEFAULT_RATES}};}
}

/** The key is only returned when API mode is active and a key is stored. */
export function codexApiKeyForLaunch(dataRoot:string):string|null{
  try{const stored=readStored(dataRoot);return stored.mode==="api"&&stored.apiKey?stored.apiKey:null;}catch{return null;}
}

export function codexUsesApiCredits(dataRoot:string){return codexApiKeyForLaunch(dataRoot)!==null;}

/**
 * Worker environment for one Codex launch. Every variable is always set so a
 * value inherited by the server process cannot switch a subscription run to
 * the API or count it against the credit.
 */
export function codexBillingEnvironment(dataRoot:string):Record<string,string>{
  const apiKey=codexApiKeyForLaunch(dataRoot);
  if(!apiKey)return{[CODEX_API_KEY_ENV]:"",[CODEX_CREDIT_LEDGER_ENV]:"",[CODEX_CREDIT_RATES_ENV]:""};
  let rates=DEFAULT_RATES;try{rates=readStored(dataRoot).rates;}catch{}
  return{[CODEX_API_KEY_ENV]:apiKey,[CODEX_CREDIT_LEDGER_ENV]:codexCreditLedgerFile(dataRoot),[CODEX_CREDIT_RATES_ENV]:JSON.stringify(rates)};
}

/** `codex -c` overrides that route an app-server to the OpenAI API with the key in env. */
export function codexApiProviderArgs(env:NodeJS.ProcessEnv=process.env):string[]{
  if(!env[CODEX_API_KEY_ENV]?.trim())return[];
  return[
    "-c",`model_provider=${JSON.stringify(CODEX_API_PROVIDER_ID)}`,
    "-c",`model_providers.${CODEX_API_PROVIDER_ID}={name="OpenAI API",base_url="https://api.openai.com/v1",env_key=${JSON.stringify(CODEX_API_KEY_ENV)},wire_api="responses"}`
  ];
}

export type CodexRunUsage={inputTokens:number|null;cachedInputTokens:number|null;outputTokens:number};

/** Estimated cost of one run. `inputTokens` includes the cached part, as the Responses API reports it. */
export function codexRunCostUsd(usage:CodexRunUsage,rates:CodexCreditRates,serviceTier:string|null=null){
  const input=Math.max(0,usage.inputTokens??0),cached=Math.min(input,Math.max(0,usage.cachedInputTokens??0)),output=Math.max(0,usage.outputTokens);
  // Priority processing is billed at roughly twice the standard rate.
  const tier=serviceTier==="priority"?2:1;
  return tier*((input-cached)*rates.inputUsd+cached*rates.cachedInputUsd+output*rates.outputUsd)/1_000_000;
}

export function parseCodexCreditRates(value:string|undefined):CodexCreditRates{
  try{const parsed=JSON.parse(value??"");return{inputUsd:nonNegative(parsed?.inputUsd,DEFAULT_RATES.inputUsd),cachedInputUsd:nonNegative(parsed?.cachedInputUsd,DEFAULT_RATES.cachedInputUsd),outputUsd:nonNegative(parsed?.outputUsd,DEFAULT_RATES.outputUsd)};}catch{return{...DEFAULT_RATES};}
}

type LedgerEntry={at:string;taskId:string|null;costUsd:number};

function readLedger(dataRoot:string):LedgerEntry[]{
  let raw="";
  try{raw=fs.readFileSync(codexCreditLedgerFile(dataRoot),"utf8");}catch{return[];}
  const entries:LedgerEntry[]=[];
  for(const line of raw.split("\n")){
    if(!line.trim())continue;
    try{const value=JSON.parse(line),cost=Number(value?.costUsd);if(value?.billing==="api"&&typeof value?.at==="string"&&Number.isFinite(cost)&&cost>=0)entries.push({at:value.at,taskId:typeof value.taskId==="string"?value.taskId:null,costUsd:cost});}catch{}
  }
  return entries;
}

/** Called by the Codex worker when an API-billed run ends. */
export function appendCodexCreditLedger(file:string,entry:LedgerEntry&{model?:string|null;inputTokens?:number|null;cachedInputTokens?:number|null;outputTokens?:number;billing?:"api"}){
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  fs.appendFileSync(file,`${JSON.stringify(entry)}\n`,{encoding:"utf8",mode:0o600});
}

export type CodexCreditStatus={
  /** "organization": Admin API costs for the whole Platform org; "local": runs Workhouse recorded. */
  source:"organization"|"local";
  cycleStart:string;
  spentUsd:number;
  remainingUsd:number;
  monthlyCreditUsd:number;
  runs:number|null;
  averageRunUsd:number|null;
  fetchedAt:string;
  error:string|null;
};

function localSpend(dataRoot:string,cycleStart:Date){
  const inCycle=readLedger(dataRoot).filter(entry=>{const at=Date.parse(entry.at);return Number.isFinite(at)&&at>=cycleStart.getTime();});
  return{spentUsd:Math.round(inCycle.reduce((sum,entry)=>sum+entry.costUsd,0)*10000)/10000,runs:inCycle.length};
}

type CostFetch=(url:string,init:{headers:Record<string,string>;signal:AbortSignal})=>Promise<{ok:boolean;status:number;json():Promise<any>}>;

/**
 * Organization spend since `since`, in USD, from the OpenAI Admin API costs
 * endpoint. Buckets are daily (UTC) and amounts are dollars. There is no
 * endpoint for the credit balance itself.
 */
export async function fetchOpenAiOrganizationCostUsd(adminKey:string,since:Date,fetcher:CostFetch=fetch as unknown as CostFetch){
  const day=Date.UTC(since.getUTCFullYear(),since.getUTCMonth(),since.getUTCDate())/1000;
  let dollars=0,page:string|null=null;
  for(let i=0;i<6;i++){
    const url=new URL("https://api.openai.com/v1/organization/costs");
    url.searchParams.set("start_time",String(day));url.searchParams.set("bucket_width","1d");url.searchParams.set("limit","31");
    if(page)url.searchParams.set("page",page);
    const response=await fetcher(url.toString(),{headers:{authorization:`Bearer ${adminKey}`,"user-agent":"ClaudexWorkhouse"},signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error(response.status===401||response.status===403?"admin_key_rejected":`costs_${response.status}`);
    const body=await response.json();
    for(const bucket of Array.isArray(body?.data)?body.data:[])for(const item of Array.isArray(bucket?.results)?bucket.results:[]){const amount=Number(item?.amount?.value);if(Number.isFinite(amount)&&String(item?.amount?.currency??"usd").toLowerCase()==="usd")dollars+=amount;}
    if(!body?.has_more||typeof body?.next_page!=="string")break;
    page=body.next_page;
  }
  return Math.round(dollars*100)/100;
}

const organizationCache=new Map<string,{at:number;spentUsd:number}>();
const ORGANIZATION_CACHE_MS=60_000;

export async function codexCreditStatus(dataRoot:string,now=new Date(),fetcher?:CostFetch):Promise<CodexCreditStatus>{
  const stored=readStored(dataRoot),cycleStart=claudeCreditCycleStart(now,stored.cycleResetDay),local=localSpend(dataRoot,cycleStart);
  const result=(source:CodexCreditStatus["source"],spentUsd:number,runs:number|null,error:string|null):CodexCreditStatus=>({source,cycleStart:cycleStart.toISOString(),spentUsd,remainingUsd:Math.max(0,Math.round((stored.monthlyCreditUsd-spentUsd)*100)/100),monthlyCreditUsd:stored.monthlyCreditUsd,runs,fetchedAt:now.toISOString(),averageRunUsd:local.runs?Math.round(local.spentUsd/local.runs*100)/100:null,error});
  if(!stored.adminKey)return result("local",local.spentUsd,local.runs,null);
  const cacheKey=`${stored.adminKey.slice(-8)}:${cycleStart.toISOString()}`,cached=organizationCache.get(cacheKey);
  if(cached&&now.getTime()-cached.at<ORGANIZATION_CACHE_MS)return result("organization",cached.spentUsd,null,null);
  try{
    const spentUsd=await fetchOpenAiOrganizationCostUsd(stored.adminKey,cycleStart,fetcher);
    organizationCache.set(cacheKey,{at:now.getTime(),spentUsd});
    return result("organization",spentUsd,null,null);
  }catch(error){
    return result("local",local.spentUsd,local.runs,error instanceof Error?error.message:"costs_failed");
  }
}

export async function codexBillingPublicSettings(dataRoot:string,now=new Date(),fetcher?:CostFetch){
  const stored=readStored(dataRoot);
  return{
    mode:stored.mode,
    apiKeyConfigured:Boolean(stored.apiKey),
    apiKeyHint:stored.apiKey?`…${stored.apiKey.slice(-4)}`:null,
    adminKeyConfigured:Boolean(stored.adminKey),
    adminKeyHint:stored.adminKey?`…${stored.adminKey.slice(-4)}`:null,
    monthlyCreditUsd:stored.monthlyCreditUsd,
    cycleResetDay:stored.cycleResetDay,
    rates:stored.rates,
    credit:await codexCreditStatus(dataRoot,now,fetcher)
  };
}

export async function saveCodexBillingSettings(dataRoot:string,input:z.infer<typeof codexBillingUpdateSchema>){
  const stored=readStored(dataRoot),apiKey=input.apiKey?.trim(),adminKey=input.adminKey?.trim();
  if([apiKey,adminKey].some(key=>key&&/[\u0000-\u001f\u007f\s]/.test(key)))throw Object.assign(new Error("The API key is invalid."),{statusCode:400});
  const next:StoredCodexBilling={
    version:1,
    mode:input.mode,
    apiKey:input.clearApiKey?null:apiKey||stored.apiKey,
    adminKey:input.clearAdminKey?null:adminKey||stored.adminKey,
    monthlyCreditUsd:input.monthlyCreditUsd??stored.monthlyCreditUsd,
    cycleResetDay:input.cycleResetDay??stored.cycleResetDay,
    rates:input.rates??stored.rates
  };
  if(next.mode==="api"&&!next.apiKey)throw Object.assign(new Error("Enter an OpenAI API key before switching to API credits."),{statusCode:400,code:"CODEX_API_KEY_REQUIRED"});
  const file=settingsFile(dataRoot),temporary=`${file}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  fs.writeFileSync(temporary,`${JSON.stringify(next,null,2)}\n`,{encoding:"utf8",mode:0o600,flag:"wx"});
  try{fs.chmodSync(temporary,0o600);fs.renameSync(temporary,file);fs.chmodSync(file,0o600);}catch(error){try{fs.unlinkSync(temporary);}catch{}throw error;}
  return codexBillingPublicSettings(dataRoot);
}
