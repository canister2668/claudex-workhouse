import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach,describe,expect,it } from "vitest";
import { appendCodexCreditLedger,CODEX_API_KEY_ENV,codexApiKeyForLaunch,codexApiProviderArgs,codexBillingEnvironment,codexBillingPublicSettings,codexCreditLedgerFile,codexCreditStatus,codexRunCostUsd,codexUsesApiCredits,fetchOpenAiOrganizationCostUsd,parseCodexCreditRates,saveCodexBillingSettings } from "../../src/server/codex-billing.js";
import { codexAppServerArgs } from "../../src/server/codex/app-server.js";

const roots:string[]=[];
function dataRoot(){const root=fs.mkdtempSync(path.join(os.tmpdir(),"codex-billing-"));roots.push(root);return root;}
afterEach(()=>{for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});

describe("Codex billing settings",()=>{
  it("defaults to the ChatGPT plan and launches without a key",async()=>{
    const root=dataRoot();
    expect(await codexBillingPublicSettings(root)).toMatchObject({mode:"subscription",apiKeyConfigured:false,monthlyCreditUsd:100,cycleResetDay:1});
    expect(codexApiKeyForLaunch(root)).toBeNull();
    // Always set, so an inherited server value cannot switch the run to the API.
    expect(codexBillingEnvironment(root)).toEqual({[CODEX_API_KEY_ENV]:"",CLAUDEX_WORKHOUSE_CODEX_CREDIT_LEDGER:"",CLAUDEX_WORKHOUSE_CODEX_CREDIT_RATES:""});
  });

  it("refuses API mode without a key",async()=>{
    await expect(saveCodexBillingSettings(dataRoot(),{mode:"api"})).rejects.toThrow(/API key/);
  });

  it("switches to API mode, hides the key, and keeps it across toggles",async()=>{
    const root=dataRoot();
    const saved=await saveCodexBillingSettings(root,{mode:"api",apiKey:"sk-proj-secretABCD",rates:{inputUsd:1,cachedInputUsd:0.1,outputUsd:8}});
    expect(saved).toMatchObject({mode:"api",apiKeyConfigured:true,apiKeyHint:"…ABCD",rates:{inputUsd:1,cachedInputUsd:0.1,outputUsd:8}});
    expect(JSON.stringify(saved)).not.toContain("secret");
    expect(fs.statSync(path.join(root,"config","codex-billing.json")).mode&0o777).toBe(0o600);
    const environment=codexBillingEnvironment(root);
    expect(environment[CODEX_API_KEY_ENV]).toBe("sk-proj-secretABCD");
    expect(environment.CLAUDEX_WORKHOUSE_CODEX_CREDIT_LEDGER).toBe(codexCreditLedgerFile(root));
    expect(parseCodexCreditRates(environment.CLAUDEX_WORKHOUSE_CODEX_CREDIT_RATES)).toEqual({inputUsd:1,cachedInputUsd:0.1,outputUsd:8});
    await saveCodexBillingSettings(root,{mode:"subscription"});
    expect(codexUsesApiCredits(root)).toBe(false);
    await saveCodexBillingSettings(root,{mode:"api"});
    expect(codexApiKeyForLaunch(root)).toBe("sk-proj-secretABCD");
    await saveCodexBillingSettings(root,{mode:"subscription",clearApiKey:true});
    expect((await codexBillingPublicSettings(root)).apiKeyConfigured).toBe(false);
  });

  it("routes the app-server to the OpenAI API only when the key is present",()=>{
    const base={CLAUDEX_WORKHOUSE_RUNTIME_PROFILE:"conversation"};
    expect(codexAppServerArgs({...base,[CODEX_API_KEY_ENV]:""}).join(" ")).not.toContain("model_provider");
    const args=codexAppServerArgs({...base,[CODEX_API_KEY_ENV]:"sk-proj-x"});
    expect(args).toContain('model_provider="openai_api"');
    const provider=args.find(arg=>arg.startsWith("model_providers.openai_api="));
    expect(provider).toContain('base_url="https://api.openai.com/v1"');
    expect(provider).toContain(`env_key="${CODEX_API_KEY_ENV}"`);
    expect(args.join(" ")).not.toContain("sk-proj-x");
    expect(args.slice(-2)).toEqual(["app-server","--stdio"]);
  });

  it("prices cached input separately and doubles priority runs",()=>{
    const rates={inputUsd:2,cachedInputUsd:0.2,outputUsd:10};
    expect(codexRunCostUsd({inputTokens:1_000_000,cachedInputTokens:500_000,outputTokens:100_000},rates)).toBeCloseTo(2.1);
    expect(codexRunCostUsd({inputTokens:1_000_000,cachedInputTokens:500_000,outputTokens:100_000},rates,"priority")).toBeCloseTo(4.2);
    expect(codexRunCostUsd({inputTokens:null,cachedInputTokens:null,outputTokens:0},rates)).toBe(0);
  });

  it("sums only the current cycle's API ledger entries",async()=>{
    const root=dataRoot(),file=codexCreditLedgerFile(root);
    await saveCodexBillingSettings(root,{mode:"api",apiKey:"sk-proj-x",monthlyCreditUsd:100,cycleResetDay:5});
    appendCodexCreditLedger(file,{at:new Date(2026,9,4,23).toISOString(),taskId:"old",costUsd:40,billing:"api"});
    appendCodexCreditLedger(file,{at:new Date(2026,9,6).toISOString(),taskId:"untagged",costUsd:9});
    appendCodexCreditLedger(file,{at:new Date(2026,9,5,1).toISOString(),taskId:"a",costUsd:1.25,billing:"api"});
    appendCodexCreditLedger(file,{at:new Date(2026,9,7).toISOString(),taskId:"b",costUsd:2.5,billing:"api"});
    fs.appendFileSync(file,"not json\n");
    const view=await codexBillingPublicSettings(root,new Date(2026,9,8));
    expect(view.credit).toMatchObject({source:"local",spentUsd:3.75,remainingUsd:96.25,runs:2,error:null});
  });

  it("reads organization spend from the paginated costs endpoint in dollars",async()=>{
    const calls:string[]=[];
    const pages=[{data:[{results:[{amount:{value:12.345,currency:"usd"}}]},{results:[]}],has_more:true,next_page:"p2"},{data:[{results:[{amount:{value:0.655,currency:"usd"}},{amount:{value:10,currency:"eur"}}]}],has_more:false,next_page:null}];
    const fetcher=async(url:string,init:{headers:Record<string,string>})=>{calls.push(url);expect(init.headers.authorization).toBe("Bearer sk-admin-k");return{ok:true,status:200,json:async()=>pages[calls.length-1]};};
    expect(await fetchOpenAiOrganizationCostUsd("sk-admin-k",new Date("2026-09-30T15:00:00Z"),fetcher)).toBe(13);
    expect(calls[0]).toContain(`start_time=${Date.UTC(2026,8,30)/1000}`);
    expect(calls[1]).toContain("page=p2");
  });

  it("prefers organization spend and falls back to the ledger when the admin key fails",async()=>{
    const root=dataRoot();
    await saveCodexBillingSettings(root,{mode:"api",apiKey:"sk-proj-x",adminKey:"sk-admin-good"});
    appendCodexCreditLedger(codexCreditLedgerFile(root),{at:new Date(2026,9,7).toISOString(),taskId:"a",costUsd:2,billing:"api"});
    const ok=async()=>({ok:true,status:200,json:async()=>({data:[{results:[{amount:{value:40,currency:"usd"}}]}],has_more:false})});
    expect(await codexCreditStatus(root,new Date(2026,9,8),ok)).toMatchObject({source:"organization",spentUsd:40,remainingUsd:60,runs:null});
    await saveCodexBillingSettings(root,{mode:"api",adminKey:"sk-admin-bad"});
    const rejected=async()=>({ok:false,status:401,json:async()=>({})});
    expect(await codexCreditStatus(root,new Date(2026,9,8),rejected)).toMatchObject({source:"local",spentUsd:2,error:"admin_key_rejected"});
    expect(JSON.stringify(await codexBillingPublicSettings(root,new Date(2026,9,8),rejected))).not.toContain("admin-bad");
  });
});
